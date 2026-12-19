const mongoose = require('mongoose')
const Event = require('../Models/Event')
const Festival = require('../Models/Festival')
const Invitation = require('../Models/Invitation')
const Notification = require('../Models/Notification')
const Team = require('../Models/Team')
const User = require('../Models/User')
const { normalizeEmail, validEmail } = require('../utils/festivalRules')
const { httpError } = require('../utils/httpError')
const {
  assertAcceptedTeamCapacity,
  assertCanLeaveTeam,
  assertCaptain,
  assertCaptainTransfer,
  assertCompetitionOpen,
  assertInvitationPending,
  assertInvitationRecipient,
  assertNotTeamMember,
  assertParticipant,
  assertTeamUnlocked,
  hasPendingInvitation,
} = require('../utils/teamInvitationRules')

async function lockParticipant(participantId, session) {
  const result = await User.updateOne(
    { _id: participantId, role: 'Participant' },
    { $inc: { registrationRevision: 1 } },
    { session }
  )
  if (result.matchedCount !== 1) throw httpError(404, 'Registered participant account not found.')
}

async function incrementTeamRevision(team, session, { captainId, requireUnlocked = true } = {}) {
  const filter = { _id: team._id }
  if (captainId) filter.captainId = captainId
  if (requireUnlocked) filter.lockedByRegistrationId = null
  const result = await Team.updateOne(filter, { $inc: { revision: 1 } }, { session })
  if (result.matchedCount !== 1) {
    throw httpError(409, requireUnlocked ? 'The team roster is locked or has changed.' : 'The team has changed; retry the action.')
  }
}

async function loadOpenCompetition(eventCode, session) {
  const festival = await Festival.findOne({ profileId: 'P20' }).session(session)
  if (!festival) throw httpError(404, 'Festival has not been configured yet.')
  const event = await Event.findOne({ code: String(eventCode).trim().toUpperCase() }).session(session)
  if (!event) throw httpError(404, 'Competition event not found.')
  assertCompetitionOpen(event, festival.clock)
  return { event, festival }
}

async function loadTeamContext(teamId, session) {
  const team = await Team.findById(teamId).session(session)
  if (!team) throw httpError(404, 'Team not found.')
  const { event, festival } = await loadOpenCompetition(team.eventCode, session)
  if (String(event._id) !== String(team.eventId)) throw httpError(409, 'The team competition reference is inconsistent.')
  return { team, event, festival }
}

function pakistanDateTimeToDate(value) {
  const date = new Date(`${value}:00+05:00`)
  if (Number.isNaN(date.getTime())) throw httpError(400, 'The competition has an invalid closing time.')
  return date
}

async function notify(records, session) {
  if (records.length) await Notification.create(records, { session })
}

async function expireOtherInvitations(eventId, participantId, excludedInvitationId, session) {
  const filter = {
    eventId,
    recipientId: participantId,
    status: 'Pending',
  }
  if (excludedInvitationId) filter._id = { $ne: excludedInvitationId }
  const pending = await Invitation.find(filter).session(session).lean()
  if (!pending.length) return 0

  const expiredAt = new Date()
  const invitationIds = pending.map((invitation) => invitation._id)
  const result = await Invitation.updateMany(
    { _id: { $in: invitationIds }, status: 'Pending' },
    { $set: { status: 'Expired', expiredAt, expirationReason: 'JoinedAnotherTeam' } },
    { session }
  )
  if (result.modifiedCount !== pending.length) {
    throw httpError(409, 'Pending invitations changed while the participant joined a team.')
  }

  const notifications = []
  for (const invitation of pending) {
    notifications.push({
      recipientId: invitation.recipientId,
      eventId: invitation.eventId,
      eventCode: invitation.eventCode,
      action: 'InvitationExpired',
      message: `Your invitation for ${invitation.eventCode} expired because you joined another team in this competition.`,
      actorId: participantId,
      teamId: invitation.teamId,
      invitationId: invitation._id,
    })
    if (String(invitation.senderId) !== String(participantId)) {
      notifications.push({
        recipientId: invitation.senderId,
        eventId: invitation.eventId,
        eventCode: invitation.eventCode,
        action: 'InvitationExpired',
        message: `An invitation for ${invitation.eventCode} expired because the participant joined another team.`,
        actorId: participantId,
        teamId: invitation.teamId,
        invitationId: invitation._id,
      })
    }
  }
  await notify(notifications, session)
  return pending.length
}

function mapInvitation(invitation) {
  const teamId = invitation.teamId?._id || invitation.teamId
  const senderId = invitation.senderId?._id || invitation.senderId
  return {
    id: String(invitation._id),
    status: invitation.status,
    senderId: String(senderId),
    senderName: invitation.senderId?.name || '',
    recipientEmail: invitation.recipientEmail,
    eventCode: invitation.eventCode,
    teamId: String(teamId),
    createdAt: invitation.createdAt,
    expiresAt: invitation.expiresAt,
    respondedAt: invitation.respondedAt,
    revokedAt: invitation.revokedAt,
    expiredAt: invitation.expiredAt,
    expirationReason: invitation.expirationReason,
  }
}

async function createTeam(req, res, next) {
  try { assertParticipant(req.user) }
  catch (error) { return next(error) }

  const session = await mongoose.startSession()
  let result
  try {
    await session.withTransaction(async () => {
      const { event } = await loadOpenCompetition(req.params.code, session)
      await lockParticipant(req.user.id, session)
      const existingTeam = await Team.findOne({ eventId: event._id, 'members.userId': req.user.id }).session(session)
      if (existingTeam) throw httpError(409, 'You already belong to a team for this competition.')

      const createdAt = new Date()
      const [team] = await Team.create([{
        eventId: event._id,
        eventCode: event.code,
        captainId: req.user.id,
        members: [{ userId: req.user.id, acceptedAt: createdAt }],
        lockedByRegistrationId: null,
        createdBy: req.user.id,
      }], { session })

      const expiredInvitations = await expireOtherInvitations(event._id, req.user.id, null, session)
      result = { team, expiredInvitations }
    })

    return res.status(201).json({
      message: `Team created for ${result.team.eventCode}.`,
      team: {
        id: String(result.team._id),
        eventId: String(result.team.eventId),
        eventCode: result.team.eventCode,
        captainId: String(result.team.captainId),
        members: result.team.members.map((member) => ({ userId: String(member.userId), acceptedAt: member.acceptedAt })),
        locked: Boolean(result.team.lockedByRegistrationId),
      },
      expiredInvitationCount: result.expiredInvitations,
    })
  } catch (error) {
    if (error.code === 11000) return next(httpError(409, 'You already belong to a team for this competition.'))
    return next(error)
  } finally {
    await session.endSession()
  }
}

async function listMyTeams(req, res, next) {
  try {
    const teams = await Team.find({ 'members.userId': req.user.id })
      .populate('members.userId', 'name email university division')
      .populate('captainId', 'name email')
      .populate('eventId', 'code title format opening closing published')
      .lean()
    return res.status(200).json({
      teams: teams.map((team) => ({
        id: String(team._id),
        event: team.eventId,
        eventCode: team.eventCode,
        captain: team.captainId,
        members: team.members,
        locked: Boolean(team.lockedByRegistrationId),
      })),
      count: teams.length,
    })
  } catch (error) {
    return next(error)
  }
}

async function listMyInvitations(req, res, next) {
  try {
    const invitations = await Invitation.find({ recipientId: req.user.id, status: 'Pending' })
      .populate('teamId', 'eventCode captainId members lockedByRegistrationId')
      .populate('eventId', 'code title format opening closing published')
      .populate('senderId', 'name email')
      .sort({ createdAt: 1, _id: 1 })
      .lean()
    return res.status(200).json({ invitations: invitations.map(mapInvitation), count: invitations.length })
  } catch (error) {
    return next(error)
  }
}

async function listTeamInvitations(req, res, next) {
  const session = await mongoose.startSession()
  try {
    const team = await Team.findById(req.params.teamId).session(session)
    if (!team) throw httpError(404, 'Team not found.')
    assertCaptain(team, req.user.id)
    const invitations = await Invitation.find({ teamId: team._id, status: 'Pending' })
      .sort({ createdAt: 1, _id: 1 })
      .session(session)
      .lean()
    return res.status(200).json({ invitations: invitations.map(mapInvitation), count: invitations.length })
  } catch (error) {
    return next(error)
  } finally {
    await session.endSession()
  }
}

async function sendInvitation(req, res, next) {
  const email = normalizeEmail(req.body.email)
  if (!validEmail(email)) return next(httpError(400, 'Enter a valid participant email address.'))

  const session = await mongoose.startSession()
  let result
  try {
    await session.withTransaction(async () => {
      const { team, event } = await loadTeamContext(req.params.teamId, session)
      assertCaptain(team, req.user.id)
      assertTeamUnlocked(team)
      assertAcceptedTeamCapacity(team)

      const recipient = await User.findOne({ email, role: 'Participant' }).session(session).lean()
      if (!recipient) throw httpError(404, 'No registered participant was found for that email address.')
      if (String(recipient._id) === req.user.id) throw httpError(400, 'You cannot invite yourself to your team.')

      await lockParticipant(recipient._id, session)
      await incrementTeamRevision(team, session, { captainId: req.user.id })

      const refreshedTeam = await Team.findById(team._id).session(session)
      assertTeamUnlocked(refreshedTeam)
      assertCaptain(refreshedTeam, req.user.id)
      assertAcceptedTeamCapacity(refreshedTeam)
      assertNotTeamMember(refreshedTeam, recipient._id)

      const existingMembership = await Team.findOne({
        eventId: event._id,
        'members.userId': recipient._id,
      }).session(session).lean()
      if (existingMembership) throw httpError(409, 'This participant already belongs to a team for this competition.')

      const invitationHistory = await Invitation.find({ teamId: team._id, recipientId: recipient._id })
        .select('recipientId status')
        .session(session)
        .lean()
      if (hasPendingInvitation(invitationHistory, recipient._id)) {
        throw httpError(409, 'An outstanding invitation already exists for this participant and team.')
      }

      const [invitation] = await Invitation.create([{
        teamId: team._id,
        eventId: event._id,
        eventCode: event.code,
        senderId: req.user.id,
        recipientId: recipient._id,
        recipientEmail: email,
        status: 'Pending',
        expiresAt: pakistanDateTimeToDate(event.closing),
      }], { session })
      await notify([{
        recipientId: recipient._id,
        eventId: event._id,
        eventCode: event.code,
        action: 'InvitationReceived',
        message: `You have been invited to join a team for ${event.code}.`,
        actorId: req.user.id,
        teamId: team._id,
        invitationId: invitation._id,
      }], session)
      result = invitation
    })

    return res.status(201).json({ message: `Invitation sent to ${result.recipientEmail}.`, invitation: mapInvitation(result) })
  } catch (error) {
    if (error.code === 11000) return next(httpError(409, 'An outstanding invitation already exists for this participant and team.'))
    return next(error)
  } finally {
    await session.endSession()
  }
}

async function acceptInvitation(req, res, next) {
  const session = await mongoose.startSession()
  let result
  try {
    await session.withTransaction(async () => {
      const invitation = await Invitation.findById(req.params.invitationId).session(session)
      assertInvitationRecipient(invitation, req.user.id)
      assertInvitationPending(invitation)

      await lockParticipant(req.user.id, session)
      const { team, event } = await loadTeamContext(invitation.teamId, session)
      if (String(team.eventId) !== String(invitation.eventId)) throw httpError(409, 'The invitation competition reference is inconsistent.')
      assertTeamUnlocked(team)
      assertNotTeamMember(team, req.user.id)
      assertAcceptedTeamCapacity(team)

      const existingMembership = await Team.findOne({
        eventId: event._id,
        'members.userId': req.user.id,
      }).session(session).lean()
      if (existingMembership) throw httpError(409, 'You already belong to another team for this competition.')

      const acceptedAt = new Date()
      const updatedTeam = await Team.findOneAndUpdate(
        {
          _id: team._id,
          lockedByRegistrationId: null,
          'members.userId': { $ne: req.user.id },
          memberIds: { $ne: req.user.id },
          $expr: { $lt: [{ $size: '$members' }, 5] },
        },
        {
          $push: {
            members: { userId: req.user.id, acceptedAt },
            memberIds: req.user.id,
          },
          $inc: { revision: 1 },
        },
        { new: true, session, runValidators: true }
      )
      if (!updatedTeam) throw httpError(409, 'The team is locked, full, or has changed.')

      const acceptedInvitation = await Invitation.findOneAndUpdate(
        { _id: invitation._id, recipientId: req.user.id, status: 'Pending' },
        { $set: { status: 'Accepted', respondedAt: acceptedAt } },
        { new: true, runValidators: true, session }
      )
      if (!acceptedInvitation) throw httpError(409, 'This invitation is no longer outstanding.')

      const expiredCount = await expireOtherInvitations(event._id, req.user.id, invitation._id, session)
      await notify([{
        recipientId: updatedTeam.captainId,
        eventId: event._id,
        eventCode: event.code,
        action: 'InvitationAccepted',
        message: `A participant accepted your invitation for ${event.code}.`,
        actorId: req.user.id,
        teamId: updatedTeam._id,
        invitationId: invitation._id,
      }], session)
      result = { team: updatedTeam, eventCode: event.code, expiredCount }
    })

    return res.status(200).json({
      message: `Invitation accepted for ${result.eventCode}.`,
      teamId: String(result.team._id),
      expiredInvitationCount: result.expiredCount,
    })
  } catch (error) {
    if (error.code === 11000) return next(httpError(409, 'You already belong to a team for this competition.'))
    return next(error)
  } finally {
    await session.endSession()
  }
}

async function declineInvitation(req, res, next) {
  const session = await mongoose.startSession()
  let result
  try {
    await session.withTransaction(async () => {
      const invitation = await Invitation.findById(req.params.invitationId).session(session)
      assertInvitationRecipient(invitation, req.user.id)
      assertInvitationPending(invitation)
      const { team, event } = await loadTeamContext(invitation.teamId, session)
      assertTeamUnlocked(team)
      await incrementTeamRevision(team, session)

      const respondedAt = new Date()
      const declined = await Invitation.findOneAndUpdate(
        { _id: invitation._id, recipientId: req.user.id, status: 'Pending' },
        { $set: { status: 'Declined', respondedAt } },
        { new: true, runValidators: true, session }
      )
      if (!declined) throw httpError(409, 'This invitation is no longer outstanding.')

      await notify([{
        recipientId: team.captainId,
        eventId: event._id,
        eventCode: event.code,
        action: 'InvitationDeclined',
        message: `A participant declined your invitation for ${event.code}.`,
        actorId: req.user.id,
        teamId: team._id,
        invitationId: invitation._id,
      }], session)
      result = { eventCode: event.code }
    })

    return res.status(200).json({ message: `Invitation declined for ${result.eventCode}.` })
  } catch (error) {
    return next(error)
  } finally {
    await session.endSession()
  }
}

async function revokeInvitation(req, res, next) {
  const session = await mongoose.startSession()
  let result
  try {
    await session.withTransaction(async () => {
      const { team, event } = await loadTeamContext(req.params.teamId, session)
      assertCaptain(team, req.user.id)
      assertTeamUnlocked(team)
      await incrementTeamRevision(team, session, { captainId: req.user.id })

      const invitation = await Invitation.findOne({
        _id: req.params.invitationId,
        teamId: team._id,
        status: 'Pending',
      }).session(session)
      assertInvitationPending(invitation)

      const revokedAt = new Date()
      const revoked = await Invitation.findOneAndUpdate(
        { _id: invitation._id, teamId: team._id, status: 'Pending' },
        { $set: { status: 'Revoked', revokedAt } },
        { new: true, runValidators: true, session }
      )
      if (!revoked) throw httpError(409, 'This invitation is no longer outstanding.')

      await notify([{
        recipientId: revoked.recipientId,
        eventId: event._id,
        eventCode: event.code,
        action: 'InvitationRevoked',
        message: `Your invitation for ${event.code} was revoked by the team captain.`,
        actorId: req.user.id,
        teamId: team._id,
        invitationId: revoked._id,
      }], session)
      result = { eventCode: event.code }
    })

    return res.status(200).json({ message: `Invitation revoked for ${result.eventCode}.` })
  } catch (error) {
    return next(error)
  } finally {
    await session.endSession()
  }
}

async function leaveTeam(req, res, next) {
  const session = await mongoose.startSession()
  let result
  try {
    await session.withTransaction(async () => {
      const { team, event } = await loadTeamContext(req.params.teamId, session)
      assertTeamUnlocked(team)
      assertCanLeaveTeam(team, req.user.id)
      await lockParticipant(req.user.id, session)

      const update = await Team.updateOne(
        {
          _id: team._id,
          lockedByRegistrationId: null,
          captainId: { $ne: req.user.id },
          'members.userId': req.user.id,
          memberIds: req.user.id,
        },
        {
          $pull: {
            members: { userId: req.user.id },
            memberIds: req.user.id,
          },
          $inc: { revision: 1 },
        },
        { session }
      )
      if (update.matchedCount !== 1) throw httpError(409, 'The team changed before membership could be updated.')
      result = { eventCode: event.code }
    })

    return res.status(200).json({ message: `You left the team for ${result.eventCode}.` })
  } catch (error) {
    return next(error)
  } finally {
    await session.endSession()
  }
}

async function transferCaptaincy(req, res, next) {
  const session = await mongoose.startSession()
  let result
  try {
    await session.withTransaction(async () => {
      const { team, event } = await loadTeamContext(req.params.teamId, session)
      assertTeamUnlocked(team)
      const newCaptainId = String(req.body.memberId || '')
      assertCaptainTransfer(team, req.user.id, newCaptainId)

      const updated = await Team.findOneAndUpdate(
        {
          _id: team._id,
          captainId: req.user.id,
          lockedByRegistrationId: null,
          'members.userId': newCaptainId,
        },
        { $set: { captainId: newCaptainId }, $inc: { revision: 1 } },
        { new: true, session, runValidators: true }
      )
      if (!updated) throw httpError(409, 'The team changed before captaincy could be transferred.')
      result = { eventCode: event.code, captainId: String(updated.captainId) }
    })

    return res.status(200).json({
      message: `Captaincy transferred for ${result.eventCode}.`,
      captainId: result.captainId,
    })
  } catch (error) {
    return next(error)
  } finally {
    await session.endSession()
  }
}

module.exports = {
  createTeam,
  listMyTeams,
  listMyInvitations,
  listTeamInvitations,
  sendInvitation,
  acceptInvitation,
  declineInvitation,
  revokeInvitation,
  leaveTeam,
  transferCaptaincy,
}

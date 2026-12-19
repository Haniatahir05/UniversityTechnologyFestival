const mongoose = require('mongoose')
const Event = require('../Models/Event')
const Festival = require('../Models/Festival')

const Registration = require('../Models/Registration')
const Team = require('../Models/Team')
const User = require('../Models/User')

const { DIVISIONS, eventState } = require('../utils/festivalRules')
const { httpError } = require('../utils/httpError')
const {
  entryParticipantIds,
  incrementConfirmedCounters,
  isWithinConfirmedEntryLimit,
  registrationNotificationRecords,
  insertNotifications,
  settleOpenEvents,
  synchronizeParticipantCounters,
} = require('../utils/registrationSettlement')

function isOrganizerEventOwner(user, event) {
  return user?.role === 'Organizer' && Boolean(user.id) && Boolean(event?.ownerId) && String(event.ownerId) === String(user.id)
}

function organizerWithdrawalReason(user, event, body) {
  if (!isOrganizerEventOwner(user, event)) return ''
  const reason = typeof body?.reason === 'string' ? body.reason.trim() : ''
  if (!reason) throw httpError(400, 'Event owners must provide a withdrawal reason.')
  return reason
}

function activeEntryFilter(eventId, participantIds) {
  return {
    eventId,
    $and: [
      { $or: [{ participantIds: { $in: participantIds } }, { userId: { $in: participantIds } }] },
      { $or: [{ status: { $in: ['Confirmed', 'Waiting'] } }, { status: { $exists: false } }] },
    ],
  }
}

async function loadOpenEvent(code, format, session) {
  const festival = await Festival.findOne({ profileId: 'P20' }).session(session)
  if (!festival) throw httpError(404, 'Festival has not been configured yet.')

  const event = await Event.findOne({ code: String(code).trim().toUpperCase(), published: true }).session(session)
  if (!event) throw httpError(404, 'Published event not found.')
  if (event.format !== format) {
    throw httpError(409, format === 'Workshop'
      ? 'Individual registration is available only for workshops.'
      : 'Team registration is available only for competitions.')
  }
  if (eventState(event, festival.clock) !== 'Open') {
    throw httpError(409, 'Registration is available only while the event is open.')
  }

  return { event, festival }
}

async function loadParticipantSnapshots(participantIds, session) {
  const users = await User.find({ _id: { $in: participantIds }, role: 'Participant' }).session(session).lean()
  if (users.length !== participantIds.length) {
    throw httpError(400, 'Every registration member must have a registered participant account.')
  }
  if (users.some((user) => !DIVISIONS.includes(user.division))) {
    throw httpError(400, 'Every registration member must have a valid academic division.')
  }
  const byId = new Map(users.map((user) => [String(user._id), user]))
  return participantIds.map((id) => byId.get(String(id)))
}

async function assertNoActiveEntry(eventId, participantIds, session) {
  const existing = await Registration.findOne(activeEntryFilter(eventId, participantIds)).session(session).lean()
  if (existing) throw httpError(409, 'A participant already has an active entry for this event.')
}

async function createEntry({ event, festival, participantUsers, team = null, session }) {
  const participantIds = participantUsers.map((participant) => String(participant._id))

  // Settle earlier claims before allowing a later request to consume a vacancy.
  await settleOpenEvents(session, festival.clock)

  const counts = await synchronizeParticipantCounters(participantIds, session)
  const withinLimit = isWithinConfirmedEntryLimit(counts, participantIds)
  let status = 'Waiting'
  let confirmedAt = null
  let eventCode = event.code

  if (withinLimit) {
    const reserved = await Event.findOneAndUpdate(
      { _id: event._id, published: true, registeredCount: { $lt: event.capacity } },
      { $inc: { registeredCount: 1 } },
      { new: true, session }
    )
    if (reserved) {
      status = 'Confirmed'
      confirmedAt = new Date()
      eventCode = reserved.code
      await incrementConfirmedCounters(participantIds, session)
    }
  }

  const submittedAt = new Date()
  const captain = team ? participantUsers.find((participant) => String(participant._id) === String(team.captainId)) : null
  if (team && !captain) throw httpError(409, 'The current team captain is not in the accepted roster.')

  const [registration] = await Registration.create([{
    userId: team ? team.captainId : participantUsers[0]._id,
    eventId: event._id,
    eventCode,
    entryType: team ? 'CompetitionTeam' : 'WorkshopIndividual',
    teamId: team?._id || null,
    participantIds: participantUsers.map((participant) => participant._id),
    originalRoster: participantUsers.map((participant) => ({
      userId: participant._id,
      name: participant.name,
      email: participant.email,
      division: participant.division || null,
    })),
    originalCaptain: captain ? {
      userId: captain._id,
      name: captain.name,
      email: captain.email,
      division: captain.division || null,
    } : null,
    divisionAtSubmission: captain ? captain.division : participantUsers[0].division,
    submittedAt,
    status,
    active: true,
    confirmedAt,
  }], { session })

  if (team) {
    await Team.lockRosterAndExpireInvitations(team._id, registration._id, session)
  }

  const action = status === 'Confirmed' ? 'RegistrationConfirmed' : 'Waitlisted'
  const message = status === 'Confirmed'
    ? `Your registration for ${eventCode} is confirmed.`
    : `Your registration for ${eventCode} has been added to the waiting list.`
  await insertNotifications(registrationNotificationRecords(registration, event, action, message, submittedAt), session)

  return { registration, eventCode }
}

async function registerForEvent(req, res, next) {
  if (req.user?.role !== 'Participant') return next(httpError(403, 'Participant access is required.'))

  const session = await mongoose.startSession()
  let result
  try {
    await session.withTransaction(async () => {
      const { event, festival } = await loadOpenEvent(req.params.code, 'Workshop', session)
      const participantUsers = await loadParticipantSnapshots([req.user.id], session)
      await assertNoActiveEntry(event._id, [req.user.id], session)
      result = await createEntry({ event, festival, participantUsers, session })
    })

    const registration = result.registration
    return res.status(201).json({
      message: registration.status === 'Confirmed'
        ? `Registration confirmed for ${result.eventCode}.`
        : `You have been added to the waiting list for ${result.eventCode}.`,
      registration: {
        id: String(registration._id),
        eventCode: result.eventCode,
        entryType: registration.entryType,
        status: registration.status,
        submittedAt: registration.submittedAt,
        confirmedAt: registration.confirmedAt,
      },
    })
  } catch (error) {
    if (error.code === 11000) return next(httpError(409, 'A participant already has an active entry for this event.'))
    return next(error)
  } finally {
    await session.endSession()
  }
}

async function registerTeamForCompetition(req, res, next) {
  if (req.user?.role !== 'Participant') return next(httpError(403, 'Participant access is required.'))

  const session = await mongoose.startSession()
  let result
  try {
    await session.withTransaction(async () => {
      const { event, festival } = await loadOpenEvent(req.params.code, 'Competition', session)
      const team = await Team.findOne({ _id: req.params.teamId, eventId: event._id }).session(session)
      if (!team) throw httpError(404, 'Competition team not found.')
      if (String(team.captainId) !== req.user.id) throw httpError(403, 'Only the current team captain can submit this registration.')
      if (team.lockedByRegistrationId) throw httpError(409, 'This team roster is already locked.')

      const memberIds = team.members.map((member) => String(member.userId))
      if (memberIds.length < 3 || memberIds.length > 5 || !memberIds.includes(req.user.id)) {
        throw httpError(400, 'A competition team must have 3–5 accepted members, including its captain.')
      }

      const participantUsers = await loadParticipantSnapshots(memberIds, session)
      await assertNoActiveEntry(event._id, memberIds, session)
      const otherTeam = await Team.findOne({
        eventId: event._id,
        _id: { $ne: team._id },
        'members.userId': { $in: memberIds },
      }).session(session).lean()
      if (otherTeam) throw httpError(409, 'A team member already belongs to another team in this competition.')

      result = await createEntry({ event, festival, participantUsers, team, session })
    })

    const registration = result.registration
    return res.status(201).json({
      message: registration.status === 'Confirmed'
        ? `Team registration confirmed for ${result.eventCode}.`
        : `The team has been added to the waiting list for ${result.eventCode}.`,
      registration: {
        id: String(registration._id),
        eventCode: result.eventCode,
        teamId: String(registration.teamId),
        entryType: registration.entryType,
        status: registration.status,
        submittedAt: registration.submittedAt,
        confirmedAt: registration.confirmedAt,
      },
    })
  } catch (error) {
    if (error.code === 11000) return next(httpError(409, 'A participant or team already has an active entry for this event.'))
    return next(error)
  } finally {
    await session.endSession()
  }
}

async function withdrawRegistration(req, res, next) {
  const session = await mongoose.startSession()
  let result
  try {
    await session.withTransaction(async () => {
      const registration = await Registration.findById(req.params.registrationId).session(session)
      if (!registration) throw httpError(404, 'Registration entry not found.')
      const festival = await Festival.findOne({ profileId: 'P20' }).session(session)
      if (!festival) throw httpError(404, 'Festival has not been configured yet.')
      const event = await Event.findById(registration.eventId).session(session)
      if (!event) throw httpError(404, 'Registration event not found.')
      if (!event.published || festival.clock >= event.closing) {
        throw httpError(409, 'An entry can only be withdrawn before its event closes.')
      }

      const status = registration.status || 'Confirmed'
      const active = registration.active !== false && ['Confirmed', 'Waiting'].includes(status)
      if (!active) throw httpError(409, 'This registration entry is no longer active.')

      const participantIds = entryParticipantIds(registration)
      const isOrganizerOwner = isOrganizerEventOwner(req.user, event)
      const isParticipantOwner = req.user?.role === 'Participant' && participantIds.includes(req.user.id)
      let team = null

      if (registration.entryType === 'CompetitionTeam' || registration.teamId) {
        team = await Team.findById(registration.teamId).session(session)
        if (!team) throw httpError(409, 'The registration team record is unavailable.')
        if (req.user?.role === 'Participant' && String(team.captainId) !== req.user.id) {
          throw httpError(403, 'Only the team captain can withdraw this team registration.')
        }
      }

      if (!isOrganizerOwner && !isParticipantOwner) {
        throw httpError(403, 'Only an eligible participant, team captain, or event owner can withdraw this entry.')
      }

      const reason = organizerWithdrawalReason(req.user, event, req.body)

      if (status === 'Confirmed') await synchronizeParticipantCounters(participantIds, session)

      const withdrawnAt = new Date()
      const statusFilter = registration.status
        ? { status: registration.status, active: true }
        : { status: { $exists: false } }
      const withdrawn = await Registration.findOneAndUpdate(
        { _id: registration._id, ...statusFilter },
        {
          $set: {
            status: 'Withdrawn',
            active: false,
            withdrawnAt,
            withdrawnBy: req.user.id,
            withdrawalReason: reason,
          },
        },
        { new: true, runValidators: true, session }
      )
      if (!withdrawn) throw httpError(409, 'This registration entry changed before the withdrawal could be completed.')

      if (status === 'Confirmed') {
        const released = await Event.findOneAndUpdate(
          { _id: event._id, registeredCount: { $gt: 0 } },
          { $inc: { registeredCount: -1 } },
          { new: true, session }
        )
        if (!released) throw httpError(409, 'The event capacity counter is inconsistent; withdrawal was not completed.')

        for (const participantId of [...new Set(participantIds)].sort()) {
          const updated = await User.updateOne(
            { _id: participantId, role: 'Participant', confirmedEntryCount: { $gt: 0 } },
            { $inc: { confirmedEntryCount: -1, registrationRevision: 1 } },
            { session }
          )
          if (updated.matchedCount !== 1) throw httpError(409, 'A participant allowance counter is inconsistent; withdrawal was not completed.')
        }
      }

      if (team) {
        const unlocked = await Team.updateOne(
          { _id: team._id, lockedByRegistrationId: registration._id },
          { $set: { lockedByRegistrationId: null } },
          { session }
        )
        if (unlocked.matchedCount !== 1) throw httpError(409, 'The team lock is inconsistent; withdrawal was not completed.')
      }

      const withdrawalMessage = reason
        ? `Your registration for ${event.code} was withdrawn by the event owner. Reason: ${reason}`
        : `Your registration for ${event.code} was withdrawn.`
      await insertNotifications(registrationNotificationRecords(
        withdrawn,
        event,
        'Withdrawn',
        withdrawalMessage,
        withdrawnAt
      ), session)

      const settlement = await settleOpenEvents(session, festival.clock)
      result = { eventCode: event.code, status: withdrawn.status, promotedCount: settlement.promotedCount }
    })

    return res.status(200).json({
      message: `Registration for ${result.eventCode} withdrawn.`,
      registration: { status: result.status, eventCode: result.eventCode },
      promotedCount: result.promotedCount,
    })
  } catch (error) {
    if (error.code === 11000) return next(httpError(409, 'The registration could not be withdrawn because an active entry conflicts with this change.'))
    return next(error)
  } finally {
    await session.endSession()
  }
}

async function getMyRegistrations(req, res, next) {
  try {
    const registrations = await Registration.find({
      $or: [{ participantIds: req.user.id }, { userId: req.user.id }],
    })
      .populate('eventId')
      .lean()
    const events = registrations.filter((item) => item.eventId).map((item) => ({
      id: String(item._id),
      eventId: String(item.eventId._id),
      code: item.eventCode || item.eventId.code,
      title: item.eventId.title,
      entryType: item.entryType || (item.eventId.format === 'Workshop' ? 'WorkshopIndividual' : 'LegacyIndividual'),
      status: item.status || 'Confirmed',
      teamId: item.teamId ? String(item.teamId) : null,
      participantIds: (item.participantIds || [item.userId]).map(String),
      originalRoster: item.originalRoster || [{ userId: item.userId }],
      originalCaptain: item.originalCaptain || null,
      submittedAt: item.submittedAt || item.createdAt,
      confirmedAt: item.confirmedAt || ((item.status || 'Confirmed') === 'Confirmed' ? item.createdAt : null),
      withdrawnAt: item.withdrawnAt || null,
      expiredAt: item.expiredAt || null,
      expirationReason: item.expirationReason || null,
      withdrawalReason: item.withdrawalReason || '',
      active: item.active !== false && ['Confirmed', 'Waiting'].includes(item.status || 'Confirmed'),
      registeredAt: item.createdAt,
      closing: item.eventId.closing,
      published: item.eventId.published,
    }))
    return res.status(200).json({ registrations: events, count: events.length })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  isOrganizerEventOwner,
  organizerWithdrawalReason,
  registerForEvent,
  registerTeamForCompetition,
  withdrawRegistration,
  getMyRegistrations,
}

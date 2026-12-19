const Event = require('../Models/Event')
const Invitation = require('../Models/Invitation')
const Notification = require('../Models/Notification')
const Registration = require('../Models/Registration')
const Team = require('../Models/Team')
const User = require('../Models/User')
const { eventState } = require('./festivalRules')
const { compareWaitingEntries } = require('./registrationPolicy')
const { httpError } = require('./httpError')

const MAX_CONFIRMED_ENTRIES = 4

function entryParticipantIds(entry) {
  if (Array.isArray(entry.participantIds) && entry.participantIds.length) {
    return [...new Set(entry.participantIds.map(String))]
  }
  if (Array.isArray(entry.originalRoster) && entry.originalRoster.length) {
    return [...new Set(entry.originalRoster.map((member) => String(member.userId)))]
  }
  return entry.userId ? [String(entry.userId)] : []
}

function isWithinConfirmedEntryLimit(counts, participantIds) {
  return participantIds.every((id) => Number(counts.get(String(id)) || 0) < MAX_CONFIRMED_ENTRIES)
}

function compareEventsForSettlement(first, second) {
  const feeDifference = Number(first.fee) - Number(second.fee)
  if (feeDifference !== 0) return feeDifference
  if (first.code < second.code) return -1
  if (first.code > second.code) return 1
  return 0
}

function compareClosingEvents(first, second) {
  if (first.closing < second.closing) return -1
  if (first.closing > second.closing) return 1
  if (first.code < second.code) return -1
  if (first.code > second.code) return 1
  return 0
}

function selectEventsClosingBetween(events, oldClock, newClock) {
  return events
    .filter((event) => event.published && event.closing > oldClock && event.closing <= newClock)
    .sort(compareClosingEvents)
}

function pakistanDateTimeToDate(value) {
  const date = new Date(`${value}:00+05:00`)
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid Pakistan festival time: ${value}`)
  return date
}

function notificationsForEntry(entry, event, { action, message, createdAt = new Date() }) {
  return entryParticipantIds(entry).map((recipientId) => ({
    recipientId,
    eventId: event._id,
    eventCode: entry.eventCode || event.code,
    action,
    message,
    actorId: null,
    registrationId: entry._id,
    teamId: entry.teamId || null,
    createdAt,
  }))
}

async function insertNotifications(records, session) {
  if (!session || !session.inTransaction()) {
    throw new Error('Registration notifications must be created inside a MongoDB transaction.')
  }
  if (records.length) await Notification.create(records, { session })
}

function registrationNotificationRecords(entry, event, action, message, createdAt = new Date()) {
  return notificationsForEntry(entry, event, { action, message, createdAt })
}

async function expireClosedEvents(session, oldClock, newClock) {
  if (!session || !session.inTransaction()) {
    throw new Error('Festival closing settlement requires an active MongoDB transaction.')
  }

  const candidates = await Event.find({ published: true, closing: { $gt: oldClock, $lte: newClock } })
    .session(session)
    .lean()
  const closingEvents = selectEventsClosingBetween(candidates, oldClock, newClock)
  const summary = { eventsProcessed: [], expiredRegistrations: 0, expiredInvitations: 0 }

  for (const event of closingEvents) {
    const closingAt = pakistanDateTimeToDate(event.closing)
    const notifications = []
    const waitingEntries = await Registration.find({ eventId: event._id, status: 'Waiting', active: true })
      .session(session)
      .lean()

    for (const entry of waitingEntries) {
      const expired = await Registration.findOneAndUpdate(
        { _id: entry._id, status: 'Waiting', active: true },
        { $set: { status: 'Expired', active: false, expiredAt: closingAt, expirationReason: 'EventClosed' } },
        { new: true, runValidators: true, session }
      )
      if (!expired) throw httpError(409, `Waiting entry ${entry._id} changed during closing settlement.`)

      notifications.push(...notificationsForEntry(expired, event, {
        action: 'Expired',
        message: `Your waiting entry for ${event.code} expired when registration closed.`,
        createdAt: closingAt,
      }))
      summary.expiredRegistrations += 1

      if (entry.teamId) {
        const team = await Team.findById(entry.teamId).session(session)
        if (!team) throw httpError(409, `Team for waiting entry ${entry._id} could not be found.`)
        const otherActive = await Registration.findOne({
          teamId: entry.teamId,
          _id: { $ne: entry._id },
          status: { $in: ['Confirmed', 'Waiting'] },
          active: true,
        }).session(session).lean()

        if (otherActive) {
          if (String(team.lockedByRegistrationId || '') !== String(otherActive._id)) {
            await Team.updateOne(
              { _id: team._id },
              { $set: { lockedByRegistrationId: otherActive._id }, $inc: { revision: 1 } },
              { session }
            )
          }
        } else if (team.lockedByRegistrationId) {
          await Team.updateOne(
            { _id: team._id },
            { $set: { lockedByRegistrationId: null }, $inc: { revision: 1 } },
            { session }
          )
        }
      }
    }

    const pendingInvitations = await Invitation.find({ eventId: event._id, status: 'Pending' }).session(session).lean()
    if (pendingInvitations.length) {
      const expiredAt = closingAt
      const invitationIds = pendingInvitations.map((invitation) => invitation._id)
      const update = await Invitation.updateMany(
        { _id: { $in: invitationIds }, status: 'Pending' },
        { $set: { status: 'Expired', expiredAt, expirationReason: 'EventClosed' } },
        { session }
      )
      if (update.modifiedCount !== pendingInvitations.length) {
        throw httpError(409, `Invitations for ${event.code} changed during closing settlement.`)
      }

      for (const invitation of pendingInvitations) {
        notifications.push({
          recipientId: invitation.recipientId,
          eventId: event._id,
          eventCode: event.code,
          action: 'InvitationExpired',
          message: `Your invitation for ${event.code} expired when registration closed.`,
          actorId: null,
          teamId: invitation.teamId,
          invitationId: invitation._id,
          createdAt: closingAt,
        })
        if (String(invitation.senderId) !== String(invitation.recipientId)) {
          notifications.push({
            recipientId: invitation.senderId,
            eventId: event._id,
            eventCode: event.code,
            action: 'InvitationExpired',
            message: `An invitation for ${event.code} expired when registration closed.`,
            actorId: null,
            teamId: invitation.teamId,
            invitationId: invitation._id,
            createdAt: closingAt,
          })
        }
      }
      summary.expiredInvitations += pendingInvitations.length
    }

    await insertNotifications(notifications, session)
    summary.eventsProcessed.push({ code: event.code, closing: event.closing })
  }

  return summary
}

async function synchronizeParticipantCounters(participantIds, session) {
  const ids = [...new Set(participantIds.map(String))].sort()
  const counts = new Map()

  for (const id of ids) {
    const participant = await User.updateOne(
      { _id: id, role: 'Participant' },
      { $inc: { registrationRevision: 1 } },
      { session }
    )
    if (participant.matchedCount !== 1) throw httpError(409, 'A registration participant account is no longer available.')

    const confirmedCount = await Registration.countDocuments({
      $and: [
        { $or: [{ participantIds: id }, { userId: id }] },
        { $or: [{ status: 'Confirmed' }, { status: { $exists: false } }] },
      ],
    }).session(session)

    await User.updateOne(
      { _id: id, role: 'Participant' },
      { $set: { confirmedEntryCount: confirmedCount } },
      { session }
    )
    counts.set(id, confirmedCount)
  }

  return counts
}

async function incrementConfirmedCounters(participantIds, session, amount = 1) {
  const ids = [...new Set(participantIds.map(String))]
  const result = await User.updateMany(
    { _id: { $in: ids }, role: 'Participant' },
    { $inc: { confirmedEntryCount: amount, registrationRevision: 1 } },
    { session }
  )
  if (result.matchedCount !== ids.length) throw httpError(409, 'A registration participant account is no longer available.')
}

async function settleOpenEvents(session, clock) {
  if (!session || !session.inTransaction()) {
    throw new Error('Waiting-list settlement requires an active MongoDB transaction.')
  }

  const events = await Event.find({ published: true }).session(session).lean()
  const openEventsWithVacancies = events
    .filter((event) => eventState(event, clock) === 'Open' && Number(event.registeredCount) < Number(event.capacity))
    .sort(compareEventsForSettlement)

  let promotedCount = 0
  for (const event of openEventsWithVacancies) {
    let capacity = Number(event.registeredCount)
    while (capacity < Number(event.capacity)) {
      const waitingEntries = await Registration.find({ eventId: event._id, status: 'Waiting', active: true })
        .session(session)
        .lean()
      waitingEntries.sort(compareWaitingEntries)

      let promoted = false
      let capacityExhausted = false
      for (const entry of waitingEntries) {
        const participantIds = entryParticipantIds(entry)
        if (!participantIds.length) continue

        const counts = await synchronizeParticipantCounters(participantIds, session)
        if (!isWithinConfirmedEntryLimit(counts, participantIds)) continue

        const reservedEvent = await Event.findOneAndUpdate(
          { _id: event._id, published: true, registeredCount: { $lt: event.capacity } },
          { $inc: { registeredCount: 1 } },
          { new: true, session }
        )
        if (!reservedEvent) {
          capacityExhausted = true
          break
        }

        const confirmedAt = new Date()
        const updatedEntry = await Registration.findOneAndUpdate(
          { _id: entry._id, status: 'Waiting', active: true },
          { $set: { status: 'Confirmed', active: true, confirmedAt } },
          { new: true, runValidators: true, session }
        )
        if (!updatedEntry) throw httpError(409, 'A waiting entry changed during settlement; retry the operation.')

        await incrementConfirmedCounters(participantIds, session)
        await insertNotifications(registrationNotificationRecords(
          updatedEntry,
          event,
          'Promoted',
          `Your waiting entry for ${event.code} has been promoted to confirmed.`,
          pakistanDateTimeToDate(clock)
        ), session)
        capacity = Number(reservedEvent.registeredCount)
        promotedCount += 1
        promoted = true
        break
      }

      if (capacityExhausted || !promoted) break
    }
  }

  return { promotedCount }
}

module.exports = {
  MAX_CONFIRMED_ENTRIES,
  entryParticipantIds,
  isWithinConfirmedEntryLimit,
  compareEventsForSettlement,
  compareClosingEvents,
  selectEventsClosingBetween,
  pakistanDateTimeToDate,
  registrationNotificationRecords,
  insertNotifications,
  expireClosedEvents,
  synchronizeParticipantCounters,
  incrementConfirmedCounters,
  settleOpenEvents,
}

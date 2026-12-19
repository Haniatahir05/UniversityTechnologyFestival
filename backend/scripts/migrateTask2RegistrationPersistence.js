require('dotenv').config()

const mongoose = require('mongoose')
mongoose.set('autoIndex', false)

const connectDB = require('../Connection')
const Event = require('../Models/Event')
const Invitation = require('../Models/Invitation')
const Notification = require('../Models/Notification')
const Registration = require('../Models/Registration')
const Team = require('../Models/Team')
const User = require('../Models/User')

function keyFor(eventId, userId) {
  return `${String(eventId)}:${String(userId)}`
}

function activeStatus(registration) {
  return registration.status === undefined || registration.status === 'Confirmed'
}

async function migrate() {
  await connectDB()

  const registrations = await Registration.collection.find({}).toArray()
  const userIds = [...new Set(registrations.map((item) => String(item.userId)).filter(Boolean))]
  const [events, users, teams] = await Promise.all([
    Event.find({}).select('code format registeredCount').lean(),
    User.find({ _id: { $in: userIds.map((id) => new mongoose.Types.ObjectId(id)) } }).select('name email division').lean(),
    Team.estimatedDocumentCount(),
  ])

  if (teams > 0 || registrations.some((item) => item.entryType === 'CompetitionTeam' || (item.status && item.status !== 'Confirmed'))) {
    throw new Error('This migration is for the Task 1 to Task 2 persistence cutover; it must not run after team or non-confirmed Task 2 entries exist.')
  }

  const eventById = new Map(events.map((event) => [String(event._id), event]))
  const userById = new Map(users.map((user) => [String(user._id), user]))
  const confirmedByEvent = new Map()
  const confirmedByUser = new Map()
  const seenEntries = new Set()
  const legacyUpdates = []

  for (const registration of registrations) {
    const event = eventById.get(String(registration.eventId))
    const user = userById.get(String(registration.userId))
    if (!event || !user) {
      throw new Error(`Registration ${registration._id} references a missing event or user; no migration writes were made.`)
    }
    if (!registration.createdAt || Number.isNaN(new Date(registration.createdAt).getTime())) {
      throw new Error(`Registration ${registration._id} has no valid creation timestamp; no migration writes were made.`)
    }

    const entryKey = keyFor(registration.eventId, registration.userId)
    if (seenEntries.has(entryKey)) {
      throw new Error(`Duplicate existing participant/event registration ${entryKey}; no migration writes were made.`)
    }
    seenEntries.add(entryKey)

    if (activeStatus(registration)) {
      confirmedByEvent.set(String(registration.eventId), (confirmedByEvent.get(String(registration.eventId)) || 0) + 1)
      confirmedByUser.set(String(registration.userId), (confirmedByUser.get(String(registration.userId)) || 0) + 1)
    }

    if (!registration.entryType) {
      const submittedAt = new Date(registration.createdAt)
      legacyUpdates.push({
        updateOne: {
          filter: { _id: registration._id, entryType: { $exists: false } },
          update: {
            $set: {
              eventCode: event.code,
              entryType: event.format === 'Workshop' ? 'WorkshopIndividual' : 'LegacyIndividual',
              participantIds: [registration.userId],
              // Task 1 stored no roster snapshot beyond userId; do not invent historical profile data.
              originalRoster: [{ userId: registration.userId }],
              originalCaptain: null,
              divisionAtSubmission: null,
              submittedAt,
              status: 'Confirmed',
              active: true,
              confirmedAt: submittedAt,
              withdrawnAt: null,
              withdrawnBy: null,
              withdrawalReason: '',
              expiredAt: null,
              expirationReason: null,
            },
          },
        },
      })
    }
  }

  const eventCounts = new Map(events.map((event) => [String(event._id), Number(event.registeredCount || 0)]))
  for (const [eventId, registeredCount] of eventCounts) {
    const actualConfirmed = confirmedByEvent.get(eventId) || 0
    if (registeredCount !== actualConfirmed) {
      throw new Error(`Event ${eventById.get(eventId).code} has registeredCount ${registeredCount} but ${actualConfirmed} confirmed records. Resolve the mismatch before migration; the script will not change capacity counters.`)
    }
  }

  if (legacyUpdates.length) await Registration.collection.bulkWrite(legacyUpdates, { ordered: true })

  const allUsers = await User.collection.find({}, { projection: { _id: 1 } }).toArray()
  if (allUsers.length) {
    await User.collection.bulkWrite(allUsers.map((user) => ({
      updateOne: {
        filter: { _id: user._id },
        update: { $set: { confirmedEntryCount: confirmedByUser.get(String(user._id)) || 0 } },
      },
    })), { ordered: true })
  }

  // Build the replacement indexes before dropping the existing unique index.
  await Promise.all([
    Registration.createIndexes(),
    Team.createIndexes(),
    Invitation.createIndexes(),
    Notification.createIndexes(),
  ])

  const indexes = await Registration.collection.listIndexes().toArray()
  const oldUniqueIndex = indexes.find((index) =>
    index.unique &&
    Object.keys(index.key).length === 2 &&
    index.key.userId === 1 &&
    index.key.eventId === 1
  )
  if (oldUniqueIndex) await Registration.collection.dropIndex(oldUniqueIndex.name)

  console.log(`Task 2 registration persistence migration completed for ${registrations.length} existing registrations.`)
  console.log('Existing Event.registeredCount values were verified and left unchanged.')
}

migrate()
  .catch((error) => {
    console.error('Task 2 registration persistence migration failed:', error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await mongoose.disconnect()
  })

const test = require('node:test')
const assert = require('node:assert/strict')
const Event = require('../Models/Event')
const Invitation = require('../Models/Invitation')
const Notification = require('../Models/Notification')
const Registration = require('../Models/Registration')
const { expireClosedEvents } = require('../utils/registrationSettlement')

function mockQuery(value) {
  return {
    session() { return this },
    lean() { return Promise.resolve(value) },
  }
}

test('closing settlement expires every crossed event once and notifies affected people', async () => {
  const originalMethods = {
    eventFind: Event.find,
    registrationFind: Registration.find,
    registrationFindOneAndUpdate: Registration.findOneAndUpdate,
    invitationFind: Invitation.find,
    invitationUpdateMany: Invitation.updateMany,
    notificationCreate: Notification.create,
  }
  const events = [
    { _id: 'event-later', code: 'LATER', closing: '2027-04-12T13:00', published: true },
    { _id: 'event-first', code: 'FIRST', closing: '2027-04-12T12:00', published: true },
  ]
  const registrations = [
    { _id: 'entry-first', eventId: 'event-first', eventCode: 'FIRST', participantIds: ['participant-a'], status: 'Waiting', active: true },
    { _id: 'entry-later', eventId: 'event-later', eventCode: 'LATER', participantIds: ['participant-b'], status: 'Waiting', active: true },
  ]
  const invitations = [
    { _id: 'invite-first', eventId: 'event-first', recipientId: 'participant-c', senderId: 'captain-a', teamId: 'team-a', status: 'Pending' },
  ]
  const createdNotifications = []

  Event.find = () => mockQuery(events)
  Registration.find = (filter) => mockQuery(registrations.filter((entry) =>
    String(entry.eventId) === String(filter.eventId) && entry.status === 'Waiting' && entry.active
  ))
  Registration.findOneAndUpdate = async (filter, update) => {
    const entry = registrations.find((candidate) => String(candidate._id) === String(filter._id))
    if (!entry || entry.status !== 'Waiting' || !entry.active) return null
    Object.assign(entry, update.$set)
    return { ...entry }
  }
  Invitation.find = (filter) => mockQuery(invitations.filter((invitation) =>
    String(invitation.eventId) === String(filter.eventId) && invitation.status === 'Pending'
  ))
  Invitation.updateMany = async (filter, update) => {
    const ids = new Set(filter._id.$in.map(String))
    let modifiedCount = 0
    for (const invitation of invitations) {
      if (ids.has(String(invitation._id)) && invitation.status === 'Pending') {
        Object.assign(invitation, update.$set)
        modifiedCount += 1
      }
    }
    return { modifiedCount }
  }
  Notification.create = async (records) => { createdNotifications.push(...records) }

  try {
    const session = { inTransaction: () => true }
    const firstAdvance = await expireClosedEvents(session, '2027-04-12T11:00', '2027-04-12T13:00')

    assert.deepEqual(firstAdvance.eventsProcessed.map((event) => event.code), ['FIRST', 'LATER'])
    assert.equal(firstAdvance.expiredRegistrations, 2)
    assert.equal(firstAdvance.expiredInvitations, 1)
    assert.deepEqual(registrations.map((entry) => entry.status), ['Expired', 'Expired'])
    assert.equal(invitations[0].status, 'Expired')
    assert.deepEqual(createdNotifications.map((notification) => String(notification.recipientId)), [
      'participant-a',
      'participant-c',
      'captain-a',
      'participant-b',
    ])
    assert.ok(createdNotifications.every((notification) => notification.createdAt instanceof Date))

    const repeatedAdvance = await expireClosedEvents(session, '2027-04-12T13:00', '2027-04-12T14:00')
    assert.deepEqual(repeatedAdvance.eventsProcessed, [])
    assert.equal(repeatedAdvance.expiredRegistrations, 0)
    assert.equal(repeatedAdvance.expiredInvitations, 0)
    assert.equal(createdNotifications.length, 4)
  } finally {
    Event.find = originalMethods.eventFind
    Registration.find = originalMethods.registrationFind
    Registration.findOneAndUpdate = originalMethods.registrationFindOneAndUpdate
    Invitation.find = originalMethods.invitationFind
    Invitation.updateMany = originalMethods.invitationUpdateMany
    Notification.create = originalMethods.notificationCreate
  }
})

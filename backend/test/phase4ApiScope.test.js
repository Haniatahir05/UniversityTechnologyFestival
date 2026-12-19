const test = require('node:test')
const assert = require('node:assert/strict')
const { notificationRecipientFilter } = require('../Controller/notificationController')
const { ownedEventFilter } = require('../Controller/eventController')

test('notification queries and read updates are scoped to the signed-in recipient', () => {
  assert.deepEqual(notificationRecipientFilter('participant-1'), { recipientId: 'participant-1' })
  assert.deepEqual(notificationRecipientFilter('participant-1', 'notification-9'), {
    recipientId: 'participant-1',
    _id: 'notification-9',
  })
  assert.notDeepEqual(notificationRecipientFilter('participant-1', 'notification-9'), {
    recipientId: 'participant-2',
    _id: 'notification-9',
  })
})

test('organizer registration inspection scopes event lookup to both code and owner', () => {
  assert.deepEqual(ownedEventFilter('WORK1', 'organizer-1'), {
    code: 'WORK1',
    ownerId: 'organizer-1',
  })
  assert.notDeepEqual(ownedEventFilter('WORK1', 'organizer-1'), {
    code: 'WORK1',
    ownerId: 'organizer-2',
  })
})

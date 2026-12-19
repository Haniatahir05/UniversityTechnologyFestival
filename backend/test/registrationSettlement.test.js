const test = require('node:test')
const assert = require('node:assert/strict')
const { compareWaitingEntries } = require('../utils/registrationPolicy')
const {
  compareEventsForSettlement,
  compareClosingEvents,
  selectEventsClosingBetween,
  pakistanDateTimeToDate,
  registrationNotificationRecords,
  entryParticipantIds,
  isWithinConfirmedEntryLimit,
} = require('../utils/registrationSettlement')

test('waiting entries prioritize division A, then C, then B', () => {
  const firstA = { divisionAtSubmission: 'A', submittedAt: '2027-04-12T12:00:00.000Z', _id: 'c' }
  const laterC = { divisionAtSubmission: 'C', submittedAt: '2027-04-12T11:00:00.000Z', _id: 'b' }
  const earlierB = { divisionAtSubmission: 'B', submittedAt: '2027-04-12T10:00:00.000Z', _id: 'a' }

  assert.ok(compareWaitingEntries(firstA, laterC) < 0)
  assert.ok(compareWaitingEntries(laterC, earlierB) < 0)
})

test('waiting entries use earlier submission time within the same division', () => {
  const earlier = { divisionAtSubmission: 'C', submittedAt: '2027-04-12T10:00:00.000Z', _id: 'z' }
  const later = { divisionAtSubmission: 'C', submittedAt: '2027-04-12T10:00:01.000Z', _id: 'a' }
  assert.ok(compareWaitingEntries(earlier, later) < 0)
})

test('MongoDB id is only a deterministic tie-break for equal division and timestamp', () => {
  const firstId = { divisionAtSubmission: 'B', submittedAt: '2027-04-12T10:00:00.000Z', _id: '000000000000000000000001' }
  const secondId = { divisionAtSubmission: 'B', submittedAt: '2027-04-12T10:00:00.000Z', _id: '000000000000000000000002' }
  assert.ok(compareWaitingEntries(firstId, secondId) < 0)
})

test('settlement orders eligible events by fee and then ascending code', () => {
  const events = [
    { fee: 1000, code: 'ZED10' },
    { fee: 500, code: 'WSHOP2' },
    { fee: 500, code: 'WSHOP1' },
  ]
  events.sort(compareEventsForSettlement)
  assert.deepEqual(events.map((event) => event.code), ['WSHOP1', 'WSHOP2', 'ZED10'])
})

test('confirmed-entry eligibility checks every team member', () => {
  assert.equal(isWithinConfirmedEntryLimit(new Map([['a', 3], ['b', 2]]), ['a', 'b']), true)
  assert.equal(isWithinConfirmedEntryLimit(new Map([['a', 3], ['b', 4]]), ['a', 'b']), false)
  assert.equal(isWithinConfirmedEntryLimit(new Map([['a', 5]]), ['a']), false)
})

test('clock advancement selects every crossed closing in chronological order', () => {
  const events = [
    { code: 'LATE', closing: '2027-04-12T14:00', published: true },
    { code: 'FIRST_B', closing: '2027-04-12T12:00', published: true },
    { code: 'FIRST_A', closing: '2027-04-12T12:00', published: true },
    { code: 'DRAFT', closing: '2027-04-12T13:00', published: false },
    { code: 'BEFORE', closing: '2027-04-12T10:00', published: true },
  ]

  assert.deepEqual(
    selectEventsClosingBetween(events, '2027-04-12T11:00', '2027-04-12T14:00').map((event) => event.code),
    ['FIRST_A', 'FIRST_B', 'LATE']
  )
})

test('repeated clock advancement does not select already-crossed closing instants', () => {
  const events = [{ code: 'CLOSE1', closing: '2027-04-12T12:00', published: true }]
  assert.equal(selectEventsClosingBetween(events, '2027-04-12T11:00', '2027-04-12T12:00').length, 1)
  assert.equal(selectEventsClosingBetween(events, '2027-04-12T12:00', '2027-04-12T13:00').length, 0)
})

test('Pakistan festival timestamps are converted using the fixed UTC+05:00 offset', () => {
  assert.equal(pakistanDateTimeToDate('2027-04-12T12:34').toISOString(), '2027-04-12T07:34:00.000Z')
})

test('registration notifications are created once per participant in the entry roster', () => {
  const entry = {
    _id: 'registration-1',
    eventCode: 'COMP1',
    teamId: 'team-1',
    participantIds: ['participant-1', 'participant-2', 'participant-1'],
  }
  const records = registrationNotificationRecords(entry, { _id: 'event-1', code: 'COMP1' }, 'Promoted', 'Promoted.', new Date('2027-04-12T07:34:00Z'))
  assert.deepEqual(records.map((record) => record.recipientId), ['participant-1', 'participant-2'])
  assert.ok(records.every((record) => record.action === 'Promoted' && record.registrationId === entry._id))
})

test('closing events sort by instant and then code', () => {
  const sameTime = [
    { code: 'C2', closing: '2027-04-12T12:00', published: true },
    { code: 'C1', closing: '2027-04-12T12:00', published: true },
  ]
  assert.deepEqual(sameTime.sort(compareClosingEvents).map((event) => event.code), ['C1', 'C2'])
})

test('registration participant lookup supports team snapshots and legacy records', () => {
  assert.deepEqual(entryParticipantIds({ participantIds: ['a', 'b', 'a'] }), ['a', 'b'])
  assert.deepEqual(entryParticipantIds({ originalRoster: [{ userId: 'c' }] }), ['c'])
  assert.deepEqual(entryParticipantIds({ userId: 'd' }), ['d'])
})

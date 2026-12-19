const test = require('node:test')
const assert = require('node:assert/strict')
const {
  isOrganizerEventOwner,
  organizerWithdrawalReason,
} = require('../Controller/registrationController')
const { registrationConfirmedAt } = require('../Controller/eventController')

const event = { ownerId: 'organizer-1' }

test('organizer withdrawal authorization is limited to the event owner', () => {
  assert.equal(isOrganizerEventOwner({ id: 'organizer-1', role: 'Organizer' }, event), true)
  assert.equal(isOrganizerEventOwner({ id: 'organizer-2', role: 'Organizer' }, event), false)
  assert.equal(isOrganizerEventOwner({ id: 'organizer-1', role: 'Participant' }, event), false)
  assert.equal(isOrganizerEventOwner({ role: 'Organizer' }, event), false)
})

test('organizer withdrawal requires a nonblank reason and trims it', () => {
  const owner = { id: 'organizer-1', role: 'Organizer' }
  assert.equal(organizerWithdrawalReason(owner, event, { reason: '  Schedule change  ' }), 'Schedule change')
  assert.throws(() => organizerWithdrawalReason(owner, event, {}), { status: 400 })
  assert.throws(() => organizerWithdrawalReason(owner, event, { reason: '   ' }), { status: 400 })
})

test('waiting registrations have no confirmation time unless one is recorded', () => {
  const createdAt = new Date('2027-04-12T10:00:00.000Z')
  const confirmedAt = new Date('2027-04-12T10:05:00.000Z')
  assert.equal(registrationConfirmedAt({ status: 'Waiting', createdAt }), null)
  assert.equal(registrationConfirmedAt({ status: 'Waiting', createdAt, confirmedAt }), confirmedAt)
})

test('confirmed and previously confirmed history retains its confirmation time', () => {
  const createdAt = new Date('2027-04-12T10:00:00.000Z')
  const confirmedAt = new Date('2027-04-12T10:05:00.000Z')
  assert.equal(registrationConfirmedAt({ status: 'Confirmed', createdAt, confirmedAt }), confirmedAt)
  assert.equal(registrationConfirmedAt({ status: 'Withdrawn', createdAt, confirmedAt }), confirmedAt)
  assert.equal(registrationConfirmedAt({ status: 'Confirmed', createdAt }), createdAt)
  assert.equal(registrationConfirmedAt({ status: 'Expired', createdAt }), null)
})

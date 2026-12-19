const test = require('node:test')
const assert = require('node:assert/strict')
const Invitation = require('../Models/Invitation')
const Team = require('../Models/Team')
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
  assertTeamSubmissionRoster,
  assertTeamUnlocked,
  hasPendingInvitation,
} = require('../utils/teamInvitationRules')

const openCompetition = {
  format: 'Competition',
  published: true,
  opening: '2027-04-12T08:00',
  closing: '2027-04-12T18:00',
}
const team = {
  captainId: 'captain',
  lockedByRegistrationId: null,
  members: [
    { userId: 'captain' },
    { userId: 'member-a' },
    { userId: 'member-b' },
  ],
}
const pendingInvitation = { _id: 'invite-1', status: 'Pending', recipientId: 'recipient' }

test('team creation requires a Participant and an open Competition', () => {
  assert.doesNotThrow(() => assertParticipant({ id: 'p1', role: 'Participant' }))
  assert.throws(() => assertParticipant({ id: 'o1', role: 'Organizer' }), { status: 403 })
  assert.doesNotThrow(() => assertCompetitionOpen(openCompetition, '2027-04-12T10:00'))
  assert.throws(() => assertCompetitionOpen({ ...openCompetition, format: 'Workshop' }, '2027-04-12T10:00'), { status: 409 })
  assert.throws(() => assertCompetitionOpen(openCompetition, '2027-04-12T18:00'), { status: 409 })
})

test('competition submission accepts only 3–5 accepted members including captain', () => {
  assert.doesNotThrow(() => assertTeamSubmissionRoster(team, 'captain'))
  assert.throws(() => assertTeamSubmissionRoster({ ...team, members: team.members.slice(0, 2) }, 'captain'), { status: 400 })
  assert.throws(() => assertTeamSubmissionRoster({ ...team, members: [...team.members, { userId: 'd' }, { userId: 'e' }, { userId: 'f' }] }, 'captain'), { status: 400 })
  assert.throws(() => assertTeamSubmissionRoster(team, 'not-a-member'), { status: 400 })
})

test('membership changes are rejected while the roster is locked', () => {
  assert.doesNotThrow(() => assertTeamUnlocked(team))
  assert.throws(() => assertTeamUnlocked({ ...team, lockedByRegistrationId: 'registration-1' }), { status: 409 })
})

test('members may leave only if accepted and not captain', () => {
  assert.doesNotThrow(() => assertCanLeaveTeam(team, 'member-a'))
  assert.throws(() => assertCanLeaveTeam(team, 'outside'), { status: 403 })
  assert.throws(() => assertCanLeaveTeam(team, 'captain'), { status: 409 })
})

test('only the current captain can transfer leadership to another accepted member', () => {
  assert.doesNotThrow(() => assertCaptainTransfer(team, 'captain', 'member-a'))
  assert.throws(() => assertCaptainTransfer(team, 'member-a', 'member-b'), { status: 403 })
  assert.throws(() => assertCaptainTransfer(team, 'captain', 'outside'), { status: 400 })
  assert.throws(() => assertCaptainTransfer(team, 'captain', 'captain'), { status: 400 })
})

test('invitation sending requires captain authority, roster room, and a non-member recipient', () => {
  assert.doesNotThrow(() => assertCaptain(team, 'captain'))
  assert.throws(() => assertCaptain(team, 'member-a'), { status: 403 })
  assert.doesNotThrow(() => assertAcceptedTeamCapacity(team))
  assert.throws(() => assertAcceptedTeamCapacity({ members: Array.from({ length: 5 }, (_, i) => ({ userId: String(i) })) }), { status: 409 })
  assert.doesNotThrow(() => assertNotTeamMember(team, 'recipient'))
  assert.throws(() => assertNotTeamMember(team, 'member-a'), { status: 409 })
})

test('only the invited participant can accept or decline a pending invitation', () => {
  assert.doesNotThrow(() => assertInvitationPending(pendingInvitation))
  assert.doesNotThrow(() => assertInvitationRecipient(pendingInvitation, 'recipient'))
  assert.throws(() => assertInvitationRecipient(pendingInvitation, 'captain'), { status: 403 })
  for (const status of ['Accepted', 'Declined', 'Revoked', 'Expired']) {
    assert.throws(() => assertInvitationPending({ ...pendingInvitation, status }), { status: 409 })
  }
})

test('only the captain can revoke a pending invitation', () => {
  assert.doesNotThrow(() => assertCaptain(team, 'captain'))
  assert.doesNotThrow(() => assertInvitationPending(pendingInvitation))
  assert.throws(() => assertCaptain(team, 'recipient'), { status: 403 })
  assert.throws(() => assertInvitationPending({ ...pendingInvitation, status: 'Revoked' }), { status: 409 })
})

test('pending-invitation and team membership indexes prevent duplicates', () => {
  assert.equal(hasPendingInvitation([pendingInvitation], 'recipient'), true)
  assert.equal(hasPendingInvitation([pendingInvitation], 'another-recipient'), false)

  const invitationIndex = Invitation.schema.indexes().find(([keys, options]) =>
    keys.teamId === 1 && keys.recipientId === 1 && options.unique
  )
  assert.ok(invitationIndex)
  assert.deepEqual(invitationIndex[1].partialFilterExpression, { status: 'Pending' })

  const membershipIndex = Team.schema.indexes().find(([keys, options]) =>
    keys.eventId === 1 && keys['members.userId'] === 1 && options.unique
  )
  assert.ok(membershipIndex)
})

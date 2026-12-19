const { eventState } = require('./festivalRules')
const { httpError } = require('./httpError')

const MAX_TEAM_MEMBERS = 5

function assertParticipant(user) {
  if (!user || user.role !== 'Participant') throw httpError(403, 'Participant access is required.')
}

function assertCompetitionOpen(event, clock) {
  if (!event || event.format !== 'Competition') {
    throw httpError(409, 'Team management is available only for competition events.')
  }
  if (eventState(event, clock) !== 'Open') {
    throw httpError(409, 'Team membership and invitations are available only while registration is open.')
  }
}

function assertTeamUnlocked(team) {
  if (!team || team.lockedByRegistrationId) throw httpError(409, 'The team roster is locked.')
}

function assertCaptain(team, userId) {
  if (!team || String(team.captainId) !== String(userId)) {
    throw httpError(403, 'Only the current team captain can perform this action.')
  }
}

function assertInvitationPending(invitation) {
  if (!invitation || invitation.status !== 'Pending') {
    throw httpError(409, 'This invitation is no longer outstanding.')
  }
}

function assertInvitationRecipient(invitation, userId) {
  if (!invitation || String(invitation.recipientId) !== String(userId)) {
    throw httpError(403, 'Only the invited participant can respond to this invitation.')
  }
}

function assertAcceptedTeamCapacity(team) {
  if (!team || team.members.length >= MAX_TEAM_MEMBERS) {
    throw httpError(409, 'The team already has the maximum of five accepted members.')
  }
}

function assertNotTeamMember(team, userId) {
  if (team?.members.some((member) => String(member.userId) === String(userId))) {
    throw httpError(409, 'This participant is already a member of the team.')
  }
}

function assertTeamSubmissionRoster(team, captainId = team?.captainId) {
  const memberIds = (team?.members || []).map((member) => String(member.userId))
  if (memberIds.length < 3 || memberIds.length > MAX_TEAM_MEMBERS || !memberIds.includes(String(captainId))) {
    throw httpError(400, 'A competition team must have 3–5 accepted members, including its captain.')
  }
}

function assertCanLeaveTeam(team, userId) {
  const isMember = team?.members.some((member) => String(member.userId) === String(userId))
  if (!isMember) throw httpError(403, 'Only an accepted team member can leave this team.')
  if (String(team.captainId) === String(userId)) {
    throw httpError(409, 'The captain must transfer leadership before leaving the team.')
  }
}

function assertCaptainTransfer(team, captainId, newCaptainId) {
  assertCaptain(team, captainId)
  if (String(captainId) === String(newCaptainId)) {
    throw httpError(400, 'Choose another accepted member for the captaincy transfer.')
  }
  if (!team.members.some((member) => String(member.userId) === String(newCaptainId))) {
    throw httpError(400, 'The new captain must be an existing accepted team member.')
  }
}

function hasPendingInvitation(invitations, recipientId) {
  return invitations.some((invitation) =>
    invitation.status === 'Pending' && String(invitation.recipientId) === String(recipientId)
  )
}

module.exports = {
  MAX_TEAM_MEMBERS,
  assertParticipant,
  assertCompetitionOpen,
  assertTeamUnlocked,
  assertCaptain,
  assertInvitationPending,
  assertInvitationRecipient,
  assertAcceptedTeamCapacity,
  assertNotTeamMember,
  assertTeamSubmissionRoster,
  assertCanLeaveTeam,
  assertCaptainTransfer,
  hasPendingInvitation,
}

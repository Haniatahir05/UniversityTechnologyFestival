const express = require('express')

const {
  createTeam,
  acceptInvitation,
  declineInvitation,
  leaveTeam,
  listMyInvitations,
  listMyTeams,
  listTeamInvitations,
  revokeInvitation,
  sendInvitation,
  transferCaptaincy,
} = require('../Controller/teamController')

const {
  formTeam,
  getMyTeams,
  inviteToTeam,
  leaveTeam: leaveTask3Team,
  transferCaptaincy: transferTask3Captaincy,
} = require('../Controller/task3TeamController')

const { enterTeam } = require('../Controller/entryController')
const { authenticate } = require('../Middleware/authMiddleware')
const authorizeRoles = require('../Middleware/roleMiddleware')
const { idempotency } = require('../Middleware/idempotencyMiddleware')

const router = express.Router()

const participantOnly = [authenticate, authorizeRoles('Participant')]

// ================= TASK 2 ROUTES =================

router.get('/mine', ...participantOnly, listMyTeams)
router.get('/invitations/mine', ...participantOnly, listMyInvitations)

router.post('/events/:code', ...participantOnly, createTeam)

router.post('/invitations/:invitationId/accept', ...participantOnly, acceptInvitation)
router.post('/invitations/:invitationId/decline', ...participantOnly, declineInvitation)

router.get('/:teamId/invitations', ...participantOnly, listTeamInvitations)
router.post('/:teamId/invitations', ...participantOnly, sendInvitation)

router.patch('/:teamId/invitations/:invitationId/revoke', ...participantOnly, revokeInvitation)

router.delete('/:teamId/members/me', ...participantOnly, leaveTeam)
router.patch('/:teamId/captain', ...participantOnly, transferCaptaincy)


// ================= TASK 3 ROUTES =================

router.post('/', ...participantOnly, idempotency, formTeam)

router.get('/task3/mine', ...participantOnly, getMyTeams)

router.post('/:teamId/task3/invitations', ...participantOnly, idempotency, inviteToTeam)

router.post('/:teamId/enter', ...participantOnly, idempotency, enterTeam)

router.post('/:teamId/leave', ...participantOnly, idempotency, leaveTask3Team)

router.post('/:teamId/transfer-captaincy', ...participantOnly, idempotency, transferTask3Captaincy)

module.exports = router

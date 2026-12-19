const express = require('express')
const {
  acceptInvitation,
  createTeam,
  declineInvitation,
  leaveTeam,
  listMyInvitations,
  listMyTeams,
  listTeamInvitations,
  revokeInvitation,
  sendInvitation,
  transferCaptaincy,
} = require('../Controller/teamController')
const { authenticate } = require('../Middleware/authMiddleware')
const authorizeRoles = require('../Middleware/roleMiddleware')

const router = express.Router()
const participantOnly = [authenticate, authorizeRoles('Participant')]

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

module.exports = router

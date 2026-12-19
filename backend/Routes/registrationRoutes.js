const express = require('express')
const {
  registerForEvent,
  registerTeamForCompetition,
  withdrawRegistration,
  getMyRegistrations,
} = require('../Controller/registrationController')
const { authenticate } = require('../Middleware/authMiddleware')
const authorizeRoles = require('../Middleware/roleMiddleware')

const router = express.Router()

router.get('/mine', authenticate, authorizeRoles('Participant'), getMyRegistrations)
router.post('/:code/team/:teamId', authenticate, authorizeRoles('Participant'), registerTeamForCompetition)
router.post('/:code', authenticate, authorizeRoles('Participant'), registerForEvent)
router.patch('/:registrationId/withdraw', authenticate, withdrawRegistration)

module.exports = router

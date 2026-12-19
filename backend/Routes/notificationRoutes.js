const express = require('express')
const {
  getMyNotifications,
  getUnreadNotificationCount,
  markNotificationRead,
} = require('../Controller/notificationController')
const { authenticate } = require('../Middleware/authMiddleware')
const authorizeRoles = require('../Middleware/roleMiddleware')

const router = express.Router()

router.use(authenticate, authorizeRoles('Participant'))
router.get('/unread-count', getUnreadNotificationCount)
router.get('/', getMyNotifications)
router.patch('/:notificationId/read', markNotificationRead)

module.exports = router

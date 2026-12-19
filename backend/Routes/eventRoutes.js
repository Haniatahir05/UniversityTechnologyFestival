const express = require('express')
const {
  getCatalog,
  getDeadlines,
  getEvent,
  getOwnedEvents,
  getAdminEvents,
  getOwnedEventStats,
  getOwnedEventRegistrations,
  createEvent,
  updateEvent,
  setPublication,
} = require('../Controller/eventController')
const { authenticate, optionalAuthenticate } = require('../Middleware/authMiddleware')
const authorizeRoles = require('../Middleware/roleMiddleware')

const router = express.Router()

router.get('/deadlines', optionalAuthenticate, getDeadlines)
router.get('/mine/stats', authenticate, authorizeRoles('Organizer'), getOwnedEventStats)
router.get('/mine/:code/registrations', authenticate, authorizeRoles('Organizer'), getOwnedEventRegistrations)
router.get('/admin', authenticate, authorizeRoles('Admin'), getAdminEvents)
router.get('/mine', authenticate, authorizeRoles('Organizer'), getOwnedEvents)
router.get('/', optionalAuthenticate, getCatalog)
router.get('/:code', optionalAuthenticate, getEvent)
router.post('/', authenticate, authorizeRoles('Organizer'), createEvent)
router.put('/:code', authenticate, authorizeRoles('Organizer'), updateEvent)
router.patch('/:code/publication', authenticate, authorizeRoles('Organizer'), setPublication)

module.exports = router

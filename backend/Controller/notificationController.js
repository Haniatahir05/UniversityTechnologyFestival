const mongoose = require('mongoose')
const Notification = require('../Models/Notification')
const { httpError } = require('../utils/httpError')

function notificationRecipientFilter(recipientId, notificationId = null) {
  return {
    recipientId,
    ...(notificationId ? { _id: notificationId } : {}),
  }
}

function publicNotification(notification) {
  return {
    id: String(notification._id),
    eventId: String(notification.eventId),
    eventCode: notification.eventCode,
    action: notification.action,
    message: notification.message,
    actorId: notification.actorId ? String(notification.actorId) : null,
    registrationId: notification.registrationId ? String(notification.registrationId) : null,
    teamId: notification.teamId ? String(notification.teamId) : null,
    invitationId: notification.invitationId ? String(notification.invitationId) : null,
    createdAt: notification.createdAt,
    readAt: notification.readAt,
  }
}

async function getMyNotifications(req, res, next) {
  try {
    const page = Number(req.query.page || 1)
    const pageSize = Number(req.query.pageSize || 20)
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
      throw httpError(400, 'Page and page size must be positive whole numbers; page size cannot exceed 100.')
    }

    const filter = notificationRecipientFilter(req.user.id)
    const [notifications, count, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ ...filter, readAt: null }),
    ])

    return res.status(200).json({
      notifications: notifications.map(publicNotification),
      count,
      unreadCount,
      page,
      pageSize,
      totalPages: Math.ceil(count / pageSize),
    })
  } catch (error) {
    return next(error)
  }
}

async function getUnreadNotificationCount(req, res, next) {
  try {
    const unreadCount = await Notification.countDocuments({ ...notificationRecipientFilter(req.user.id), readAt: null })
    return res.status(200).json({ unreadCount })
  } catch (error) {
    return next(error)
  }
}

async function markNotificationRead(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.notificationId)) throw httpError(400, 'Notification ID is invalid.')
    const notification = await Notification.findOneAndUpdate(
      { ...notificationRecipientFilter(req.user.id, req.params.notificationId), readAt: null },
      { $set: { readAt: new Date() } },
      { new: true }
    ).lean()

    if (notification) return res.status(200).json({ notification: publicNotification(notification) })

    const existing = await Notification.findOne(notificationRecipientFilter(req.user.id, req.params.notificationId)).lean()
    if (!existing) throw httpError(404, 'Notification not found.')
    return res.status(200).json({ notification: publicNotification(existing) })
  } catch (error) {
    return next(error)
  }
}

module.exports = { notificationRecipientFilter, getMyNotifications, getUnreadNotificationCount, markNotificationRead }

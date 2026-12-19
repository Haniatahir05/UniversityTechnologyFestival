const mongoose = require('mongoose')

const NOTIFICATION_ACTIONS = [
  'RegistrationConfirmed',
  'Waitlisted',
  'Promoted',
  'Withdrawn',
  'Expired',
  'InvitationReceived',
  'InvitationAccepted',
  'InvitationDeclined',
  'InvitationRevoked',
  'InvitationExpired',
  'TeamInvitationsExpired',
]

const notificationSchema = new mongoose.Schema({
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, immutable: true },
  eventCode: { type: String, required: true, trim: true, uppercase: true, immutable: true },
  action: { type: String, enum: NOTIFICATION_ACTIONS, required: true, immutable: true },
  message: { type: String, required: true, trim: true, maxlength: 2000, immutable: true },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, immutable: true },
  registrationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Registration', default: null, immutable: true },
  teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null, immutable: true },
  invitationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Invitation', default: null, immutable: true },
  readAt: { type: Date, default: null },
}, { timestamps: { createdAt: true, updatedAt: false } })

notificationSchema.index({ recipientId: 1, readAt: 1, createdAt: -1 }, { name: 'notification_inbox_unread' })

notificationSchema.statics.ACTIONS = NOTIFICATION_ACTIONS

module.exports = mongoose.model('Notification', notificationSchema)

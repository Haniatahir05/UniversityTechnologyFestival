const mongoose = require('mongoose')

const INVITATION_STATUSES = ['Pending', 'Accepted', 'Declined', 'Revoked', 'Expired']
const EXPIRATION_REASONS = ['TeamLocked', 'EventClosed', 'JoinedAnotherTeam']

const invitationSchema = new mongoose.Schema({
  teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, immutable: true },
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, immutable: true },
  eventCode: { type: String, required: true, trim: true, uppercase: true, immutable: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  recipientEmail: { type: String, required: true, trim: true, lowercase: true, immutable: true },
  status: { type: String, enum: INVITATION_STATUSES, required: true, default: 'Pending' },
  expiresAt: { type: Date, required: true, immutable: true },
  respondedAt: { type: Date, default: null },
  revokedAt: { type: Date, default: null },
  expiredAt: { type: Date, default: null },
  expirationReason: { type: String, enum: [...EXPIRATION_REASONS, null], default: null },
}, { timestamps: true })

invitationSchema.index(
  { teamId: 1, recipientId: 1 },
  { unique: true, partialFilterExpression: { status: 'Pending' }, name: 'uniq_pending_team_invitation_recipient' }
)
invitationSchema.index({ eventId: 1, status: 1 })
invitationSchema.index({ teamId: 1, status: 1 })
invitationSchema.index({ recipientId: 1, status: 1, createdAt: -1 })

invitationSchema.statics.STATUSES = INVITATION_STATUSES

module.exports = mongoose.model('Invitation', invitationSchema)

const mongoose = require('mongoose')

const TASK2_STATUSES = ['Pending', 'Accepted', 'Declined', 'Revoked', 'Expired']
const TASK3_STATUSES = ['pending', 'accepted', 'declined', 'revoked', 'expired']

const EXPIRATION_REASONS = [
  'TeamLocked',
  'EventClosed',
  'JoinedAnotherTeam',
]

const invitationSchema = new mongoose.Schema({
  teamId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Team',
    required: true,
    immutable: true,
  },
  eventId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Event',
    required: true,
    immutable: true,
  },
  eventCode: {
    type: String,
    required: true,
    trim: true,
    uppercase: true,
    immutable: true,
  },

  // Task 3 fields
  teamName: {
    type: String,
    default: '',
    trim: true,
    maxlength: 120,
  },
  senderName: {
    type: String,
    default: '',
    trim: true,
    maxlength: 120,
  },
  recipientName: {
    type: String,
    default: '',
    trim: true,
    maxlength: 120,
  },

  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    immutable: true,
  },
  recipientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    immutable: true,
  },
  recipientEmail: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    immutable: true,
  },

  status: {
    type: String,
    enum: [...TASK2_STATUSES, ...TASK3_STATUSES],
    required: true,
    default: 'Pending',
  },

  // Task 2 fields
  expiresAt: {
    type: Date,
    default: null,
    immutable: true,
  },
  respondedAt: {
    type: Date,
    default: null,
  },
  revokedAt: {
    type: Date,
    default: null,
  },
  expiredAt: {
    type: Date,
    default: null,
  },
  expirationReason: {
    type: String,
    enum: [...EXPIRATION_REASONS, null],
    default: null,
  },

  // Task 3 field
  resolvedAt: {
    type: Date,
    default: null,
  },
}, { timestamps: true })

// Task 2: preserve the original index name.
invitationSchema.index(
  { teamId: 1, recipientId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'Pending' },
    name: 'uniq_pending_team_invitation_recipient',
  }
)

// Task 3: separate index for lowercase pending status.
invitationSchema.index(
  { teamId: 1, recipientId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'pending' },
    name: 'uniq_task3_pending_team_invitation_recipient',
  }
)

invitationSchema.index({ eventId: 1, status: 1 })
invitationSchema.index({ teamId: 1, status: 1 })
invitationSchema.index({ recipientId: 1, status: 1, createdAt: -1 })
invitationSchema.index({ senderId: 1 })

invitationSchema.statics.STATUSES = TASK2_STATUSES
invitationSchema.statics.TASK3_STATUSES = TASK3_STATUSES
invitationSchema.statics.ALL_STATUSES = [
  ...TASK2_STATUSES,
  ...TASK3_STATUSES,
]

module.exports = mongoose.model('Invitation', invitationSchema)

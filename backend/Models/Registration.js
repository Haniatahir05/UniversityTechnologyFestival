const mongoose = require('mongoose')
const Event = require('./Event')
const User = require('./User')
const { DIVISIONS } = require('../utils/festivalRules')

const ENTRY_TYPES = ['WorkshopIndividual', 'CompetitionTeam', 'LegacyIndividual']
const REGISTRATION_STATUSES = ['Confirmed', 'Waiting', 'Withdrawn', 'Expired']

const rosterMemberSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, trim: true, maxlength: 120 },
  email: { type: String, trim: true, lowercase: true },
  division: { type: String, enum: [...DIVISIONS, null], default: null },
}, { _id: false })

const captainSnapshotSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, trim: true, maxlength: 120 },
  email: { type: String, trim: true, lowercase: true },
  division: { type: String, enum: [...DIVISIONS, null], default: null },
}, { _id: false })

const registrationSchema = new mongoose.Schema({
  // Kept for compatibility with Task 1's individual registration endpoint.
  // For team entries this identifies the captain; participantIds is canonical.
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  eventCode: { type: String, trim: true, uppercase: true, required: true, immutable: true },
  entryType: { type: String, enum: ENTRY_TYPES, required: true, immutable: true },
  teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null, immutable: true },
  participantIds: {
    type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    required: true,
    immutable: true,
    validate: {
      validator: (ids) => Array.isArray(ids) && ids.length > 0 && new Set(ids.map(String)).size === ids.length,
      message: 'A registration must contain a non-empty roster of distinct participants.',
    },
  },
  originalRoster: { type: [rosterMemberSchema], required: true, immutable: true },
  originalCaptain: { type: captainSnapshotSchema, default: null, immutable: true },
  divisionAtSubmission: { type: String, enum: [...DIVISIONS, null], default: null, immutable: true },
  submittedAt: { type: Date, required: true, immutable: true },
  status: { type: String, enum: REGISTRATION_STATUSES, required: true },
  active: { type: Boolean, required: true, default: true },
  confirmedAt: { type: Date, default: null },
  withdrawnAt: { type: Date, default: null },
  withdrawnBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  withdrawalReason: { type: String, trim: true, maxlength: 2000, default: '' },
  expiredAt: { type: Date, default: null },
  expirationReason: {
    type: String,
    enum: ['EventClosed', 'JoinedAnotherTeam', null],
    default: null,
  },
}, { timestamps: true })

registrationSchema.pre('validate', async function populateLegacyTask1Entry() {
  if (!this.isNew || this.entryType || !this.userId || !this.eventId) return

  const session = this.$session()
  const eventQuery = Event.findById(this.eventId)
  const userQuery = User.findById(this.userId)
  if (session) {
    eventQuery.session(session)
    userQuery.session(session)
  }
  const [event, user] = await Promise.all([eventQuery, userQuery])
  if (!event || !user) throw new Error('A Task 1 registration requires an existing event and participant.')

  const submittedAt = this.createdAt || new Date()
  const division = event.format === 'Workshop' ? (DIVISIONS.includes(user.division) ? user.division : null) : null
  this.$locals.task1CompatibilityEntry = true
  this.eventCode = event.code
  this.entryType = event.format === 'Workshop' ? 'WorkshopIndividual' : 'LegacyIndividual'
  this.participantIds = [user._id]
  this.originalRoster = [{ userId: user._id, name: user.name, email: user.email, division: user.division || null }]
  this.originalCaptain = null
  this.divisionAtSubmission = division
  this.submittedAt = submittedAt
  this.status = 'Confirmed'
  this.active = true
  this.confirmedAt = submittedAt
})

registrationSchema.pre('validate', function synchronizeActiveFlag() {
  if (this.status) this.active = this.status === 'Confirmed' || this.status === 'Waiting'
})

registrationSchema.pre('save', async function countLegacyTask1Confirmation() {
  if (!this.isNew || !this.$locals.task1CompatibilityEntry) return
  const session = this.$session()
  if (!session || !session.inTransaction()) {
    throw new Error('Legacy Task 1 registrations must be created inside a MongoDB transaction.')
  }
  await User.updateOne(
    { _id: this.userId },
    { $inc: { confirmedEntryCount: 1 } },
    { session }
  )
})

registrationSchema.index(
  { eventId: 1, participantIds: 1 },
  { unique: true, partialFilterExpression: { active: true }, name: 'uniq_active_event_participant' }
)
registrationSchema.index(
  { teamId: 1, eventId: 1 },
  { unique: true, partialFilterExpression: { active: true, teamId: { $type: 'objectId' } }, name: 'uniq_active_team_event' }
)
registrationSchema.index({ eventId: 1, status: 1, submittedAt: 1 })
registrationSchema.index({ participantIds: 1, status: 1 })

registrationSchema.statics.ENTRY_TYPES = ENTRY_TYPES
registrationSchema.statics.STATUSES = REGISTRATION_STATUSES

module.exports = mongoose.model('Registration', registrationSchema)

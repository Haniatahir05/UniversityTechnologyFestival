const mongoose = require('mongoose')
const Invitation = require('./Invitation')
const Notification = require('./Notification')

const memberSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  acceptedAt: {
    type: Date,
    required: true,
  },
}, { _id: false })

const teamSchema = new mongoose.Schema({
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
  name: {
    type: String,
    trim: true,
    maxlength: 120,
    default: '',
  },
  memberIds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  }],
  locked: {
    type: Boolean,
    default: false,
  },
  activeEntryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Entry',
    default: null,
  },

  // Task 2 fields
  captainId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  members: {
    type: [memberSchema],
    default: [],
    validate: {
      validator(members) {
        if (!Array.isArray(members) || members.length > 5) {
          return false
        }

        const ids = members.map((member) => String(member.userId))

        return new Set(ids).size === ids.length &&
          ids.includes(String(this.captainId))
      },
      message: 'A team must contain distinct accepted members and its captain.',
    },
  },
  lockedByRegistrationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Registration',
    default: null,
  },
  revision: {
    type: Number,
    default: 0,
    min: 0,
    validate: Number.isInteger,
    select: false,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
    immutable: true,
  },
}, { timestamps: true })

// Synchronize Task 2 and Task 3 membership fields on document saves.
teamSchema.pre('validate', function (next) {
  const memberIdsChanged = this.isModified('memberIds')
  const membersChanged = this.isModified('members')

  let source = null

  if (memberIdsChanged && !membersChanged) {
    source = 'task3'
  } else if (membersChanged && !memberIdsChanged) {
    source = 'task2'
  } else if (this.isNew) {
    source = this.memberIds.length > 0 ? 'task3' : 'task2'
  }

  if (source === 'task3') {
    const previousMembers = new Map(
      (this.members || []).map((member) => [
        String(member.userId),
        member.acceptedAt,
      ])
    )

    const uniqueIds = [
      ...new Map(
        this.memberIds.map((id) => [String(id), id])
      ).values(),
    ]

    this.memberIds = uniqueIds

    this.members = uniqueIds.map((userId) => ({
      userId,
      acceptedAt: previousMembers.get(String(userId)) || new Date(),
    }))
  } else if (source === 'task2') {
    const uniqueMembers = new Map()

    for (const member of this.members || []) {
      uniqueMembers.set(String(member.userId), member)
    }

    this.members = [...uniqueMembers.values()]
    this.memberIds = this.members.map((member) => member.userId)
  }

  if (this.isNew && !this.createdBy) {
    this.createdBy = this.captainId
  }

  if (!this.name) {
    this.name = `${this.eventCode} Team`
  }

  next()
})

teamSchema.index(
  { eventId: 1, 'members.userId': 1 },
  {
    unique: true,
    name: 'uniq_competition_team_member',
  }
)

teamSchema.index({ eventId: 1, captainId: 1 })
teamSchema.index({ memberIds: 1, eventId: 1 })

// Task 2 registration lock.
// Do not set Task 3's "locked" field here.
teamSchema.statics.lockRosterAndExpireInvitations =
  async function lockRosterAndExpireInvitations(teamId, registrationId, session) {
    if (!session || !session.inTransaction()) {
      throw new Error('Locking a team roster requires an active MongoDB transaction.')
    }

    const team = await this.findById(teamId).session(session)

    if (!team) {
      throw new Error('Team not found.')
    }

    if (
      (team.lockedByRegistrationId &&
        String(team.lockedByRegistrationId) !== String(registrationId))
    ) {
      throw new Error('The team roster is already locked.')
    }

    if (!team.lockedByRegistrationId) {
      const lockResult = await this.updateOne(
        {
          _id: team._id,
          $or: [
            { lockedByRegistrationId: null },
            { lockedByRegistrationId: { $exists: false } },
          ],
        },
        {
          $set: {
            lockedByRegistrationId: registrationId,
          },
          $inc: {
            revision: 1,
          },
        },
        { session }
      )

      if (lockResult.matchedCount !== 1) {
        throw new Error('The team roster could not be locked.')
      }
    }

    const pending = await Invitation.find({
      teamId: team._id,
      status: 'Pending',
    }).session(session).lean()

    if (!pending.length) {
      return { expiredCount: 0 }
    }

    const expiredAt = new Date()
    const invitationIds = pending.map((invitation) => invitation._id)

    const expiryResult = await Invitation.updateMany(
      {
        _id: { $in: invitationIds },
        status: 'Pending',
      },
      {
        $set: {
          status: 'Expired',
          expiredAt,
          expirationReason: 'TeamLocked',
        },
      },
      { session }
    )

    if (expiryResult.modifiedCount !== pending.length) {
      throw new Error('Outstanding invitations changed while the team was being locked.')
    }

    const notificationRecords = pending.map((invitation) => ({
      recipientId: invitation.recipientId,
      eventId: team.eventId,
      eventCode: team.eventCode,
      action: 'InvitationExpired',
      message: `Your invitation for ${team.eventCode} expired because the team roster was locked.`,
      actorId: team.captainId,
      teamId: team._id,
      invitationId: invitation._id,
    }))

    notificationRecords.push({
      recipientId: team.captainId,
      eventId: team.eventId,
      eventCode: team.eventCode,
      action: 'TeamInvitationsExpired',
      message: `Outstanding invitations for ${team.eventCode} expired because the team roster was locked.`,
      actorId: team.captainId,
      teamId: team._id,
      registrationId,
    })

    await Notification.create(notificationRecords, { session })

    return { expiredCount: pending.length }
  }

module.exports = mongoose.model('Team', teamSchema)

const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
  {
    credentialVersion: {type: Number, default: 0},
    authVersion: { type: Number, default: 2 },
    phase: { type: String, enum: ['pending','complete'], default: 'pending' },
    mfaVerifiedAt: Date,
    csrfHash: String,
    challenge: String,
    challengePurpose: String,
    challengeExpires: Date,
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    tokenHash: {
      type: String,
      required: true,
      index: true
    },
    userAgent: {
      type: String,
      trim: true,
      default: 'Unknown Device'
    },
    deviceId: {
      type: String,
      trim: true,
      maxlength: 64,
      index: true
    },
    status: {
      type: String,
      enum: ['active', 'revoked', 'expired'],
      default: 'active',
      index: true
    },
    lastSeenAt: {
      type: Date,
      default: Date.now
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true
    },
    revokedAt: {
      type: Date
    },
    revokedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  {
    timestamps: true
  }
);

sessionSchema.index({ createdAt: 1 }, {expireAfterSeconds:30*86400});
sessionSchema.index({ userId: 1, status: 1 });
sessionSchema.index({ userId: 1, deviceId: 1, status: 1 });

module.exports = mongoose.model('Session', sessionSchema);

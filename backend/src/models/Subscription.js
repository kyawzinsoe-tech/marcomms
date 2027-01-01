const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema(
  {
    product: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true
    },
    tool: {
      type: String,
      required: [true, 'Tool or service description is required'],
      trim: true
    },
    plan: {
      type: String,
      default: 'Monthly'
    },
    status: {
      type: String,
      enum: ['Active', 'Inactive'],
      default: 'Active'
    },
    start: {
      type: String,
      default: ''
    },
    expiry: {
      type: String,
      default: ''
    },
    cost: {
      type: String,
      default: ''
    },
    email: {
      type: String,
      trim: true,
      default: ''
    },
    reminderEmails: { type: [String], default: undefined, validate: value => !value || value.length <= 2 },
    autoReminderEnabled: { type: Boolean, default: true },
    autoReminderDay: { type: String, default: '' },
    lastAutoReminder: { day: String, status: String, attemptedAt: Date, acceptedAt: Date, recipients: [String], messageId: String, error: String },
    lastReminder: { acceptedAt: Date, recipients: [String], messageId: String, error: String, attemptedAt: Date },
    reminderEmail: {
      type: String,
      trim: true,
      default: ''
    },
    alertDays: {
      type: Number,
      default: 7
    },
    tokenUsageRevision: { type: Number, default: 0 },
    initialTokens: {
      type: String,
      default: ''
    },
    purchaseNote: {
      type: String,
      default: ''
    },
    invoiceDriveUrl: { type: String, trim: true, default: '', maxlength: 1000 },
    invoicePeriod: { type: String, enum: ['', 'Monthly', 'Yearly'], default: '' },
    invoiceMonth: { type: String, trim: true, default: '', maxlength: 7 },
    credentialCiphertext: { type: String, select: false, default: '' },
    invoice: {
      storageKey: { type: String, select: false, default: '' },
      originalName: { type: String, default: '' },
      mimeType: { type: String, enum: ['', 'application/pdf', 'image/png', 'image/jpeg'], default: '' },
      fileSize: { type: Number, default: 0 },
      uploadStatus: { type: String, enum: ['none', 'pending', 'ready'], default: 'none' },
      uploadedAt: Date,
      uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
    },
    archived: {
      type: Boolean,
      default: false
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Subscription', subscriptionSchema);

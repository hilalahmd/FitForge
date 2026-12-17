import mongoose from 'mongoose'

const paymentSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  trainer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Trainer',
    required: false // Optional for platform_subscription
  },
  planTier: {
    type: String,
    enum: ['free', 'wellness', 'personal_training', 'platform_subscription'],
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  currency: {
    type: String,
    default: 'INR'
  },
  razorpayOrderId: {
    type: String,
    required: true
  },
  razorpayPaymentId: {
    type: String
  },
  razorpaySignature: {
    type: String
  },
  status: {
    type: String,
    enum: ['pending', 'successful', 'failed'],
    default: 'pending'
  },
  // Settlement bookkeeping. status moves to 'successful' in one atomic update; each side
  // effect below is claimed by its own atomic flag, so retries (verify + webhook arriving
  // together, or a crash halfway) complete the work exactly once.
  settledAt: { type: Date },
  settledVia: { type: String, enum: ['verify', 'webhook'] },
  subscriptionApplied: { type: Boolean, default: false },
  earningsCredited: { type: Boolean, default: false },
  platformFee: { type: Number, default: 0 },
  trainerEarning: { type: Number, default: 0 },
  periodEnd: { type: Date }
}, { timestamps: true })

// Production Indexes
paymentSchema.index({ razorpayOrderId: 1 }, { unique: true })
paymentSchema.index({ user: 1, createdAt: -1 })
paymentSchema.index({ trainer: 1, status: 1, createdAt: -1 })
paymentSchema.index({ status: 1, createdAt: -1 })

export default mongoose.model('Payment', paymentSchema)

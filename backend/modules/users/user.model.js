import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  password: { type: String, required: true, select: false },
  // Bumped on password change/reset and "log out everywhere": every older session token stops working.
  tokenVersion: { type: Number, default: 0 },
  passwordChangedAt: { type: Date },
  // How the account was created. Google-only accounts have a random password until the owner sets one.
  authProvider: { type: String, enum: ['password', 'google'], default: 'password' },
  role: { 
    type: String, 
    enum: ['user', 'trainer', 'wellness_coach', 'manager', 'admin'],
    default: 'user'
  },
  adminRole: {
    type: String,
    enum: ['Super Admin', 'Support Manager', 'Finance Manager'],
    // Optional: only used when role is 'admin'
  },
  status: {
    type: String,
    enum: ['active', 'suspended'],
    default: 'active'
  },
  subscriptionTier: {
    type: String,
    enum: ['free', 'wellness', 'personal_training'],
    default: 'free'
  },
  // Paid tiers end here. Access checks treat an expired tier as 'free' (see shared/security/plans.js).
  subscriptionExpiresAt: { type: Date },
  timezone: { type: String, default: 'Asia/Kolkata', maxlength: 64 },
  notificationPrefs: {
    push: { type: Boolean, default: false },
    email: { type: Boolean, default: true },
    sessionReminders: { type: Boolean, default: true },
    messages: { type: Boolean, default: true }
  },
  avatar: { type: String, default: '', maxlength: 2048 },
  bio: { type: String, default: '', maxlength: 500 },
  preferredLanguage: { type: String, default: 'English' },
  languagesSpoken: [String],
  
  // ── BODY METRICS (from registration + diet form) ──
  bodyMetrics: {
    height: Number,
    weight: Number,
    goalWeight: Number,
    age: Number,
    gender: String,
    activityLevel: String,
    goal: String,
    calorieTarget: Number
  },

  weightHistory: [{
    date: { type: Date, default: Date.now },
    weight: { type: Number, required: true }
  }],

  // ── NEW: Country for regional diet plans ──
  country: { type: String, default: '' },

  // ── NEW: Optional body measurements for accurate body fat % ──
  measurements: {
    neck: { type: Number },        // cm
    waist: { type: Number },       // cm
    navel: { type: Number },       // cm
    arm: { type: Number },         // cm
    wrist: { type: Number },       // cm
    hip: { type: Number },         // cm
    thigh: { type: Number }        // cm
  },

  assignedTrainer: { type: mongoose.Schema.Types.ObjectId, ref: 'Trainer' },

  dietGenerationCount: { type: Number, default: 0 },
  dietGenerationResetDate: { type: Date, default: Date.now },
  lastActive: { type: Date, default: Date.now },
  isVerified: { type: Boolean, default: false },
  // One-time secrets are stored only as HMAC hashes (shared/security/session.js#hashSecret) and cleared on use.
  otp: { type: String, select: false },
  otpExpiry: { type: Date, select: false },
  otpAttempts: { type: Number, default: 0, select: false },
  otpLockUntil: { type: Date, select: false },
  otpSentAt: { type: Date, select: false },
  resetPasswordToken: { type: String, select: false },
  resetPasswordExpiry: { type: Date, select: false },
  // Per-account login throttling, on top of the per-IP limiter.
  loginAttempts: { type: Number, default: 0, select: false },
  loginLockUntil: { type: Date, select: false }
}, { timestamps: true })

// Index on assignedTrainer — queried on every trainer dashboard load to count/list clients.
// Without this, MongoDB scans all users to find which ones belong to a trainer.
userSchema.index({ assignedTrainer: 1 })

// Index on role — used in admin getAllUsers, countDocuments by role, etc.
userSchema.index({ role: 1 })
userSchema.index({ resetPasswordToken: 1 }, { sparse: true })

export default mongoose.model('User', userSchema)

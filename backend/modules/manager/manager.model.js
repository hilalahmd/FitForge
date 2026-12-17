import mongoose from 'mongoose'

const ManagerSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: 80
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    maxlength: 254,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please fill a valid email address']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    select: false
  },
  tokenVersion: { type: Number, default: 0 },
  passwordChangedAt: { type: Date },
  loginAttempts: { type: Number, default: 0, select: false },
  loginLockUntil: { type: Date, select: false },
  role: {
    type: String,
    enum: ['manager'],
    default: 'manager',
    immutable: true
  },
  status: {
    type: String,
    enum: ['active', 'suspended'],
    default: 'active'
  }
}, { timestamps: true })

export default mongoose.model('Manager', ManagerSchema)

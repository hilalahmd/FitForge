import mongoose from 'mongoose'

const planSchema = new mongoose.Schema({
  trainerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', // Ithu trainer-nte ID aayirikkum
    // A client's own self-directed plan (type 'custom') has no coach.
    required: function () { return this.type !== 'custom' }
  },
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', // Ithu client-nte ID
    required: true
  },
  title: {
    type: String,
    required: true, // Example: "30 Days Weight Loss Plan"
  },
  description: {
    type: String
  },
  type: {
    type: String,
    enum: ['workout', 'diet', 'hybrid', 'custom'], // custom = client's own self-directed plan
    default: 'workout'
  },
  nutritionTargets: {
    calories: { type: Number },
    protein: { type: Number },
    carbs: { type: Number },
    fat: { type: Number }
  },
  startDate: {
    type: Date,
    default: Date.now
  },
  endDate: {
    type: Date
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, { timestamps: true }) // createdAt and updatedAt automatic aayi varum

// BUG-BE-03 FIX: Add compound indexes for the most common query patterns
// to avoid full collection scans on client dashboard and trainer plan loads.
planSchema.index({ clientId: 1, isActive: 1 })      // Client dashboard: active plan lookup
planSchema.index({ trainerId: 1, type: 1 })           // Trainer: plan list by type

const Plan = mongoose.model('Plan', planSchema)
export default Plan

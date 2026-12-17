import mongoose from 'mongoose'

const mealLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  name: {
    type: String,
    required: true
  },
  calories: {
    type: Number,
    required: true
  },
  macros: {
    protein: { type: Number, default: 0 },
    carbs: { type: Number, default: 0 },
    fat: { type: Number, default: 0 }
  },
  // URL produced by the server's own upload (never client-supplied, never base64).
  imageUrl: {
    type: String,
    default: null,
    maxlength: 2048
  },
  loggedAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true })

// Production Compound Index
mealLogSchema.index({ userId: 1, loggedAt: -1 })

const MealLog = mongoose.model('MealLog', mealLogSchema)

export default MealLog

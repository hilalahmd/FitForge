import mongoose from 'mongoose'

/**
 * The text result of one physique analysis. The user's photo is never stored:
 * the client sends it again when it asks for a projected image.
 * Kept for a day so the projected images can be generated against it.
 */
const runSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  goal: { type: String, enum: ['Lose Fat', 'Build Muscle', 'Both'], required: true },
  analysis: { type: Object, required: true },
  imagesGenerated: { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 }
})

export default mongoose.models.TransformationRun || mongoose.model('TransformationRun', runSchema)

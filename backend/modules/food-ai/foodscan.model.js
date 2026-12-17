import mongoose from 'mongoose'

/** A food photo analysis, kept for a day so the user can log it as a meal. */
const foodScanSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  imageUrl: { type: String, default: null },
  analysis: { type: Object, required: true },
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 }
})

export default mongoose.model('FoodScan', foodScanSchema)

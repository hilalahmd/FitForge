import mongoose from 'mongoose'

export const MAX_MESSAGES = 200

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ['user', 'ai'], required: true },
  text: { type: String, required: true, maxlength: 20000 },
  timestamp: { type: Date, default: Date.now }
})

const aiChatSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, default: 'New chat', maxlength: 60 },
  messages: [messageSchema]
}, { timestamps: true })

aiChatSchema.index({ userId: 1, updatedAt: -1 })

export default mongoose.models.AIChat || mongoose.model('AIChat', aiChatSchema)

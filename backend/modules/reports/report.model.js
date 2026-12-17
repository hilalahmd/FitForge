import mongoose from 'mongoose'

const reportSchema = new mongoose.Schema({
  reporter: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  reportedTrainer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Trainer',
    required: true
  },
  reason: {
    type: String,
    required: true,
    enum: [
      'Unprofessional behavior',
      'Inappropriate language or content',
      'Not responding or late',
      'Spam or advertising',
      'Other'
    ]
  },
  details: {
    type: String,
    required: true,
    maxlength: 2000
  },
  status: {
    type: String,
    enum: ['pending', 'resolved', 'dismissed'],
    default: 'pending'
  },
  resolutionNote: { type: String, default: '', maxlength: 1000 },
  resolvedAt: { type: Date },
  resolvedByName: { type: String, default: '' }
}, { timestamps: true })

// Compound indexes for rapid lookup by admin review queue, trainer moderation, and reporter history
reportSchema.index({ status: 1, createdAt: -1 })
reportSchema.index({ reportedTrainer: 1, createdAt: -1 })
reportSchema.index({ reporter: 1, createdAt: -1 })

const Report = mongoose.model('Report', reportSchema)
export default Report

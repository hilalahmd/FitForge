import mongoose from 'mongoose'

const payoutSchema = new mongoose.Schema({
  trainer: { type: mongoose.Schema.Types.ObjectId, ref: 'Trainer', required: true },
  amount: { type: Number, required: true, min: 1 },
  bankDetails: {
    accountName: { type: String, required: true, maxlength: 100 },
    // AES-256-GCM ciphertext (shared/security/fieldCrypto.js). Never returned in lists.
    accountNumberEnc: { type: String, select: false },
    accountLast4: { type: String, default: '' },
    // Legacy plaintext from before encryption. scripts/migrate-encrypt-bank-details.js moves it to accountNumberEnc.
    accountNumber: { type: String, select: false },
    ifscCode: { type: String, required: true, maxlength: 11 },
    bankName: { type: String, required: true, maxlength: 100 }
  },
  status: { type: String, enum: ['pending', 'processed', 'rejected'], default: 'pending' },
  adminRemarks: { type: String, default: '', maxlength: 500 },
  processedAt: { type: Date },
  processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true })

payoutSchema.index({ trainer: 1, createdAt: -1 })
payoutSchema.index({ status: 1, createdAt: -1 })

export default mongoose.model('Payout', payoutSchema)

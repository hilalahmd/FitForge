import { inject, beforeAll, afterAll, beforeEach } from 'vitest'
import mongoose from 'mongoose'
import crypto from 'crypto'

// Test environment: never real email, AI, Cloudinary or payment calls.
process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex')
process.env.BANK_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex')
process.env.RAZORPAY_KEY_ID = 'rzp_test_dummy'
process.env.RAZORPAY_KEY_SECRET = 'test_secret'
process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret'
process.env.EMAIL_TRANSPORT = 'memory'
process.env.DISABLE_RATE_LIMIT = 'true'
process.env.FRONTEND_URL = 'http://localhost:5173'
for (const k of ['GEMINI_API_KEY', 'STABILITY_API_KEY', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET', 'CLOUDINARY_CLOUD_NAME', 'GOOGLE_CLIENT_ID', 'EMAIL_USER', 'EMAIL_PASS']) {
  delete process.env[k]
}

beforeAll(async () => {
  const base = inject('mongoUri')
  await mongoose.connect(`${base}ff_${process.pid}_${Math.random().toString(36).slice(2, 8)}`)
})

beforeEach(async () => {
  const { outbox } = await import('../modules/auth/auth.service.js')
  outbox.length = 0
})

afterAll(async () => {
  await mongoose.connection.dropDatabase().catch(() => {})
  await mongoose.disconnect()
})

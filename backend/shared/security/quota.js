import mongoose from 'mongoose'
import { tooMany } from '../http/errors.js'
import { dayIn, DEFAULT_TZ } from '../time.js'

/**
 * Per-user usage quotas for paid third-party APIs (Gemini, Stability).
 * Stored in MongoDB so they hold across restarts and API instances.
 * Counters are per calendar day (or month) in the user's time zone.
 */
const usageSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  kind: { type: String, required: true },
  period: { type: String, required: true }, // YYYY-MM-DD or YYYY-MM
  count: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 40 }
})
usageSchema.index({ userId: 1, kind: 1, period: 1 }, { unique: true })
export const AiUsage = mongoose.models.AiUsage || mongoose.model('AiUsage', usageSchema)

export const QUOTAS = {
  food_scan: { limit: 25, per: 'day' },
  ai_chat: { limit: 60, per: 'day' },
  transform_analyze: { limit: 5, per: 'day' },
  transform_image: { limit: 3, per: 'day' },
  diet_free: { limit: 3, per: 'month' },
  diet_paid: { limit: 30, per: 'month' }
}

const periodFor = (per, tz) => (per === 'month' ? dayIn(new Date(), tz).slice(0, 7) : dayIn(new Date(), tz))

/** Atomically takes one unit; throws 429 when the quota is used up. Returns { used, limit, remaining }. */
export const consumeQuota = async (user, kind) => {
  const { limit, per } = QUOTAS[kind]
  const period = periodFor(per, user.timezone || DEFAULT_TZ)
  const doc = await AiUsage.findOneAndUpdate(
    { userId: user._id, kind, period },
    { $inc: { count: 1 } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  )
  if (doc.count > limit) {
    await AiUsage.updateOne({ _id: doc._id }, { $inc: { count: -1 } })
    throw tooMany(per === 'month'
      ? `You have used all ${limit} for this month.`
      : `You have reached today's limit (${limit}). It resets tomorrow.`)
  }
  return { used: doc.count, limit, remaining: limit - doc.count }
}

/** Gives a unit back (e.g. when the provider call failed). */
export const refundQuota = async (user, kind) => {
  const { per } = QUOTAS[kind]
  await AiUsage.updateOne({ userId: user._id, kind, period: periodFor(per, user.timezone || DEFAULT_TZ), count: mongoose.trusted({ $gt: 0 }) }, { $inc: { count: -1 } })
}

export const quotaStatus = async (user, kind) => {
  const { limit, per } = QUOTAS[kind]
  const doc = await AiUsage.findOne({ userId: user._id, kind, period: periodFor(per, user.timezone || DEFAULT_TZ) }).lean()
  return { used: doc?.count || 0, limit, remaining: Math.max(0, limit - (doc?.count || 0)) }
}

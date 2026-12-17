/**
 * Gives every paid client without an expiry date one, so subscriptions finally end.
 * Expiry = 30 days after their latest successful payment, or 30 days from now if no
 * payment is on record (the generous choice: nobody loses access the day this runs).
 *
 *   node scripts/migrate-subscription-expiry.js            # dry run
 *   MIGRATION_CONFIRM=<db name> node scripts/migrate-subscription-expiry.js --apply
 */
import mongoose from 'mongoose'
import { runMigration } from './_migration.js'
import User from '../modules/users/user.model.js'
import Payment from '../modules/payment/payment.model.js'
import { SUBSCRIPTION_DAYS } from '../shared/security/plans.js'

const DAY = 86400000

await runMigration('subscription-expiry', async ({ apply }) => {
  const users = await User.find({
    role: 'user',
    subscriptionTier: mongoose.trusted({ $in: ['wellness', 'personal_training'] }),
    subscriptionExpiresAt: mongoose.trusted({ $exists: false })
  }).select('_id subscriptionTier').lean()

  let fromPayment = 0, fromNow = 0
  for (const u of users) {
    const last = await Payment.findOne({ user: u._id, status: 'successful' }).sort({ createdAt: -1 }).select('createdAt settledAt').lean()
    const paidAt = last ? new Date(last.settledAt || last.createdAt) : null
    const fromLastPayment = paidAt ? new Date(paidAt.getTime() + SUBSCRIPTION_DAYS * DAY) : null
    const useLastPayment = fromLastPayment && fromLastPayment > new Date()
    const expires = useLastPayment ? fromLastPayment : new Date(Date.now() + SUBSCRIPTION_DAYS * DAY)
    useLastPayment ? fromPayment++ : fromNow++
    if (apply) await User.updateOne({ _id: u._id, subscriptionExpiresAt: mongoose.trusted({ $exists: false }) }, { $set: { subscriptionExpiresAt: expires } })
  }
  return { paidClientsWithoutExpiry: users.length, expiryFromLastPayment: fromPayment, expiryFromToday: fromNow }
})

/**
 * Moves clear-text bank account numbers on payout requests into encrypted form
 * (AES-256-GCM with BANK_ENCRYPTION_KEY) and keeps only the last 4 digits visible.
 *
 *   node scripts/migrate-encrypt-bank-details.js            # dry run
 *   MIGRATION_CONFIRM=<db name> node scripts/migrate-encrypt-bank-details.js --apply
 */
import mongoose from 'mongoose'
import { runMigration } from './_migration.js'
import Payout from '../modules/payouts/payout.model.js'
import { encryptField, last4 } from '../shared/security/fieldCrypto.js'

await runMigration('encrypt-bank-details', async ({ apply }) => {
  if (!process.env.BANK_ENCRYPTION_KEY) throw new Error('BANK_ENCRYPTION_KEY is not set')
  const rows = await Payout.find({ 'bankDetails.accountNumber': mongoose.trusted({ $exists: true, $nin: [null, ''] }) })
    .select('+bankDetails.accountNumber +bankDetails.accountNumberEnc').lean()
  let done = 0
  for (const p of rows) {
    const plain = String(p.bankDetails.accountNumber)
    if (apply) {
      await Payout.updateOne({ _id: p._id }, {
        $set: { 'bankDetails.accountNumberEnc': p.bankDetails.accountNumberEnc || encryptField(plain), 'bankDetails.accountLast4': last4(plain) },
        $unset: { 'bankDetails.accountNumber': 1 }
      })
    }
    done++
  }
  return { payoutsWithClearTextNumbers: rows.length, [apply ? 'encrypted' : 'wouldEncrypt']: done }
})

import mongoose from 'mongoose'
import Payout from './payout.model.js'
import Trainer from '../trainers/trainer.model.js'
import { encryptField, decryptField, last4 } from '../../shared/security/fieldCrypto.js'
import { audit } from '../../shared/utils/audit.logger.js'
import { badRequest, notFound, conflict } from '../../shared/http/errors.js'

const T = mongoose.trusted
export const MIN_PAYOUT_INR = 1000

/** List shape: bank account shown as last 4 digits only. */
const publicPayout = (p) => ({
  _id: p._id,
  trainer: p.trainer,
  amount: p.amount,
  status: p.status,
  adminRemarks: p.adminRemarks,
  processedAt: p.processedAt,
  createdAt: p.createdAt,
  bankDetails: {
    accountName: p.bankDetails?.accountName,
    bankName: p.bankDetails?.bankName,
    ifscCode: p.bankDetails?.ifscCode,
    accountLast4: p.bankDetails?.accountLast4 || ''
  }
})

/** POST /api/payouts/request — balance is reserved atomically with the request. */
export const requestPayout = async (req, res) => {
  const { amount, bankDetails } = req.body
  const pending = await Payout.exists({ trainer: req.trainer._id, status: 'pending' })
  if (pending) throw conflict('You already have a payout request waiting for review')

  const reserved = await Trainer.findOneAndUpdate(
    { _id: req.trainer._id, 'earnings.balance': T({ $gte: amount }) },
    { $inc: { 'earnings.balance': -amount } },
    { returnDocument: 'after' }
  )
  if (!reserved) throw badRequest('Your available balance is lower than that amount')

  try {
    const payout = await Payout.create({
      trainer: req.trainer._id,
      amount,
      bankDetails: {
        accountName: bankDetails.accountName,
        bankName: bankDetails.bankName,
        ifscCode: bankDetails.ifscCode,
        accountNumberEnc: encryptField(bankDetails.accountNumber),
        accountLast4: last4(bankDetails.accountNumber)
      }
    })
    res.status(201).json({ success: true, message: 'Payout requested', payout: publicPayout(payout), newBalance: reserved.earnings.balance })
  } catch (err) {
    await Trainer.updateOne({ _id: req.trainer._id }, { $inc: { 'earnings.balance': amount } })
    throw err
  }
}

/** GET /api/payouts/my-payouts */
export const getTrainerPayouts = async (req, res) => {
  const trainer = await Trainer.findOne({ userId: req.user._id }).select('_id').lean()
  if (!trainer) return res.json({ success: true, payouts: [] })
  const payouts = await Payout.find({ trainer: trainer._id }).sort({ createdAt: -1 }).limit(200).lean()
  res.json({ success: true, payouts: payouts.map(publicPayout) })
}

/** GET /api/payouts/all?status= */
export const getAllPayouts = async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {}
  const payouts = await Payout.find(filter)
    .populate({ path: 'trainer', select: 'userId name role', populate: { path: 'userId', select: 'name email avatar' } })
    .sort({ createdAt: -1 })
    .limit(500)
    .lean()
  res.json({ success: true, payouts: payouts.map(publicPayout) })
}

/** GET /api/payouts/:id/bank-details — full account number, for paying. Needs recent password + audited. */
export const revealBankDetails = async (req, res) => {
  const payout = await Payout.findById(req.params.id).select('+bankDetails.accountNumberEnc +bankDetails.accountNumber').lean()
  if (!payout) throw notFound('Payout not found')
  const accountNumber = decryptField(payout.bankDetails.accountNumberEnc) || payout.bankDetails.accountNumber || ''
  await audit(req, 'VIEW_BANK_DETAILS', { model: 'Payout', id: payout._id, label: `₹${payout.amount}` }, `Viewed bank account ending ${last4(accountNumber)}`)
  res.json({ success: true, bankDetails: { ...publicPayout(payout).bankDetails, accountNumber } })
}

/**
 * PATCH /api/payouts/:id/process — { status: processed|rejected, adminRemarks }
 * pending -> decided is one atomic update; the balance refund (rejected) or the
 * withdrawn total (processed) is applied only by the request that made that change.
 */
export const processPayout = async (req, res) => {
  const { status, adminRemarks } = req.body
  const payout = await Payout.findOneAndUpdate(
    { _id: req.params.id, status: 'pending' },
    { $set: { status, adminRemarks, processedAt: new Date(), processedBy: req.user._id } },
    { returnDocument: 'after' }
  )
  if (!payout) {
    throw (await Payout.exists({ _id: req.params.id })) ? conflict('This payout has already been decided') : notFound('Payout not found')
  }

  if (status === 'processed') {
    await Trainer.updateOne({ _id: payout.trainer }, { $inc: { 'earnings.withdrawn': payout.amount } })
  } else {
    await Trainer.updateOne({ _id: payout.trainer }, { $inc: { 'earnings.balance': payout.amount } })
  }

  const trainer = await Trainer.findById(payout.trainer).populate('userId', 'name email').lean()
  await audit(req, status === 'processed' ? 'APPROVE_PAYOUT' : 'REJECT_PAYOUT',
    { model: 'Payout', id: payout._id, label: `${trainer?.userId?.name || 'Coach'} ₹${payout.amount}` },
    `${status === 'processed' ? 'Paid' : 'Rejected'} ₹${payout.amount}${adminRemarks ? `. Remarks: ${adminRemarks}` : ''}`)

  try {
    const { default: Notification } = await import('../notifications/notification.model.js')
    if (trainer?.userId?._id) {
      await Notification.create({
        user: trainer.userId._id,
        title: status === 'processed' ? 'Payout sent' : 'Payout request declined',
        message: status === 'processed'
          ? `Your payout of ₹${payout.amount.toLocaleString('en-IN')} was sent to your bank account.`
          : `Your payout of ₹${payout.amount.toLocaleString('en-IN')} was declined and returned to your balance. ${adminRemarks || ''}`.trim(),
        type: 'payment',
        link: '/trainer/earnings'
      })
    }
  } catch (err) {
    console.error('[payout] notification failed:', err?.message)
  }

  res.json({ success: true, message: status === 'processed' ? 'Payout marked as paid' : 'Payout rejected and balance returned', payout: publicPayout(payout) })
}

export { MIN_PAYOUT_INR as minimum }

import Razorpay from 'razorpay'
import crypto from 'crypto'
import mongoose from 'mongoose'
import Payment from './payment.model.js'
import User from '../users/user.model.js'
import Trainer from '../trainers/trainer.model.js'
import { sessionUser } from '../auth/auth.controller.js'
import { nextExpiry, effectiveTier } from '../../shared/security/plans.js'
import { AppError, badRequest, notFound, conflict, forbidden } from '../../shared/http/errors.js'

const T = mongoose.trusted

/**
 * Pricing is decided here and only here. The UI shows what /quote returns.
 * A coach's price can never go below the platform minimum.
 */
export const PLAN_MINIMUM_INR = { wellness: 999, personal_training: 2499 }
export const TRAINER_PLATFORM_FEE_INR = 399
export const PLATFORM_COMMISSION = 0.05

/** Which plans each kind of coach can sell. Wellness coaches never sell live-video training. */
const PLANS_FOR_ROLE = { trainer: ['wellness', 'personal_training'], wellness_coach: ['wellness'] }

const round2 = (n) => Math.round(n * 100) / 100

let razorpayClient = null
const razorpay = () => (razorpayClient ||= new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET }))
/** Test hook. */
export const __setRazorpay = (fake) => { razorpayClient = fake }

const signatureOk = (orderId, paymentId, signature) => {
  if (typeof signature !== 'string' || !/^[0-9a-f]{64}$/i.test(signature)) return false
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex')
  return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'))
}

/** Price (INR) of `plan` with `trainer`, or throws if the combination is not sellable. */
export const priceFor = (trainer, plan) => {
  if (!trainer || trainer.status !== 'approved') throw notFound('This coach is not available')
  if (!PLANS_FOR_ROLE[trainer.role]?.includes(plan)) {
    throw badRequest(plan === 'personal_training' ? 'This coach offers the Wellness plan only' : 'This coach does not offer that plan')
  }
  const set = plan === 'wellness' ? trainer.pricing?.wellnessMonthly : trainer.pricing?.personalTrainingMonthly
  return Math.max(Number(set) || 0, PLAN_MINIMUM_INR[plan])
}

// ── Client plans ─────────────────────────────────────────────────────────

/** GET /api/payment/quote?trainerId&plan — the price the server will charge. */
export const getQuote = async (req, res) => {
  const trainer = await Trainer.findById(req.query.trainerId).populate('userId', 'name').lean()
  const amount = priceFor(trainer, req.query.plan)
  res.json({
    success: true,
    quote: {
      plan: req.query.plan,
      amount,
      currency: 'INR',
      periodDays: 30,
      trainer: { _id: trainer._id, name: trainer.userId?.name || trainer.name, role: trainer.role, profilePhoto: trainer.profilePhoto || '' }
    }
  })
}

/** POST /api/payment/create-order — { trainerId, plan } */
export const createOrder = async (req, res) => {
  const { trainerId, plan } = req.body
  const trainer = await Trainer.findById(trainerId).lean()
  const amount = priceFor(trainer, plan)

  const order = await razorpay().orders.create({
    amount: amount * 100,
    currency: 'INR',
    receipt: `c_${Date.now().toString(36)}_${String(req.user._id).slice(-6)}`,
    notes: { kind: 'client_plan', plan, userId: String(req.user._id), trainerId: String(trainer._id) }
  })

  await Payment.create({ user: req.user._id, trainer: trainer._id, planTier: plan, amount, razorpayOrderId: order.id, status: 'pending' })
  res.json({ success: true, orderId: order.id, amount: order.amount, currency: order.currency, key: process.env.RAZORPAY_KEY_ID })
}

/**
 * Moves a payment to 'successful' exactly once and applies its effects exactly once.
 * `owner` limits the update to the user who created the order (verify endpoints).
 * Returns the payment (settled now or earlier), or null when no such order exists.
 */
export const settlePayment = async ({ orderId, paymentId, via, owner, amountPaise }) => {
  const scope = { razorpayOrderId: orderId, ...(owner ? { user: owner } : {}) }
  const existing = await Payment.findOne(scope).lean()
  if (!existing) return null
  if (amountPaise != null && Math.round(existing.amount * 100) !== Number(amountPaise)) {
    console.error(`[payment] amount mismatch for order ${orderId}: expected ${existing.amount * 100}, got ${amountPaise}`)
    return null
  }

  // 1. The one transition that counts.
  await Payment.updateOne(
    { ...scope, status: T({ $in: ['pending', 'failed'] }) },
    { $set: { status: 'successful', razorpayPaymentId: paymentId, settledAt: new Date(), settledVia: via } }
  )
  const payment = await Payment.findOne(scope)
  if (payment.status !== 'successful') return payment

  // 2. Subscription / access, claimed once.
  const claimSub = await Payment.updateOne({ _id: payment._id, subscriptionApplied: false }, { $set: { subscriptionApplied: true } })
  if (claimSub.modifiedCount) {
    if (payment.planTier === 'platform_subscription') {
      const trainer = await Trainer.findOne({ userId: payment.user })
      if (trainer) {
        trainer.subscriptionExpiresAt = nextExpiry({ subscriptionExpiresAt: trainer.subscriptionExpiresAt })
        await trainer.save()
        await Payment.updateOne({ _id: payment._id }, { $set: { periodEnd: trainer.subscriptionExpiresAt } })
      }
    } else {
      const user = await User.findById(payment.user)
      if (user) {
        // Changing plan or coach starts a fresh period; renewing the same one extends it.
        const same = user.subscriptionTier === payment.planTier && String(user.assignedTrainer) === String(payment.trainer) && effectiveTier(user) !== 'free'
        user.subscriptionExpiresAt = nextExpiry(same ? user : {})
        user.subscriptionTier = payment.planTier
        user.assignedTrainer = payment.trainer
        await user.save()
        await Payment.updateOne({ _id: payment._id }, { $set: { periodEnd: user.subscriptionExpiresAt } })
      }
    }
  }

  // 3. Coach earnings, claimed once.
  if (payment.trainer && payment.planTier !== 'platform_subscription') {
    const fee = round2(payment.amount * PLATFORM_COMMISSION)
    const earning = round2(payment.amount - fee)
    const claimEarn = await Payment.updateOne({ _id: payment._id, earningsCredited: false }, { $set: { earningsCredited: true, platformFee: fee, trainerEarning: earning } })
    if (claimEarn.modifiedCount) {
      await Trainer.updateOne({ _id: payment.trainer }, { $inc: { 'earnings.balance': earning, 'earnings.totalEarned': earning } })
      try {
        const { default: Notification } = await import('../notifications/notification.model.js')
        const trainer = await Trainer.findById(payment.trainer).select('userId').lean()
        if (trainer) {
          await Notification.create({
            user: trainer.userId,
            title: 'New client payment',
            message: `A client bought your ${payment.planTier.replace('_', ' ')} plan for ₹${payment.amount.toLocaleString('en-IN')}. After the ${PLATFORM_COMMISSION * 100}% platform fee, ₹${earning.toLocaleString('en-IN')} was added to your balance.`,
            type: 'payment',
            link: '/trainer/earnings'
          })
        }
      } catch (err) {
        console.error('[payment] notification failed:', err?.message)
      }
    }
  }
  return Payment.findById(payment._id).lean()
}

/** POST /api/payment/verify — checkout success callback from the browser. */
export const verifyPayment = async (req, res) => {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body
  // A bad signature changes nothing (it used to mark the order failed, which let a
  // later valid verify credit the coach a second time).
  if (!signatureOk(orderId, paymentId, signature)) throw badRequest('Payment could not be verified')

  const payment = await settlePayment({ orderId, paymentId, via: 'verify', owner: req.user._id })
  if (!payment || payment.planTier === 'platform_subscription') throw notFound('Payment not found')

  const user = await User.findById(req.user._id).lean()
  res.json({ success: true, message: 'Payment successful', user: await sessionUser(user, 'user') })
}

export const getRazorpayKey = (req, res) => res.json({ success: true, key: process.env.RAZORPAY_KEY_ID })

// ── Coach platform subscription ─────────────────────────────────────────

export const createTrainerSubscriptionOrder = async (req, res) => {
  const order = await razorpay().orders.create({
    amount: TRAINER_PLATFORM_FEE_INR * 100,
    currency: 'INR',
    receipt: `t_${Date.now().toString(36)}_${String(req.user._id).slice(-6)}`,
    notes: { kind: 'platform_subscription', userId: String(req.user._id) }
  })
  await Payment.create({ user: req.user._id, planTier: 'platform_subscription', amount: TRAINER_PLATFORM_FEE_INR, razorpayOrderId: order.id, status: 'pending' })
  res.json({ success: true, orderId: order.id, amount: order.amount, currency: 'INR', key: process.env.RAZORPAY_KEY_ID })
}

export const verifyTrainerSubscription = async (req, res) => {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body
  if (!signatureOk(orderId, paymentId, signature)) throw badRequest('Payment could not be verified')
  const payment = await settlePayment({ orderId, paymentId, via: 'verify', owner: req.user._id })
  if (!payment || payment.planTier !== 'platform_subscription') throw notFound('Payment not found')
  const trainer = await Trainer.findOne({ userId: req.user._id }).select('subscriptionExpiresAt').lean()
  res.json({ success: true, message: 'Platform subscription active', expiresAt: trainer?.subscriptionExpiresAt })
}

/** GET /api/payment/trainer-transactions — the coach's own client payments. */
export const getTrainerTransactions = async (req, res) => {
  const payments = await Payment.find({ trainer: req.trainer._id, status: 'successful', planTier: T({ $ne: 'platform_subscription' }) })
    .select('user planTier amount platformFee trainerEarning createdAt settledAt periodEnd')
    .populate('user', 'name avatar')
    .sort({ createdAt: -1 })
    .limit(500)
    .lean()
  res.json({ success: true, data: payments })
}

// ── Razorpay webhook ─────────────────────────────────────────────────────

export const handleRazorpayWebhook = async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET
  if (!secret) {
    console.error('[payment] RAZORPAY_WEBHOOK_SECRET is not set; webhook ignored')
    return res.status(503).json({ success: false })
  }
  const signature = req.get('x-razorpay-signature') || ''
  const raw = req.rawBody
  if (!raw || !/^[0-9a-f]{64}$/i.test(signature)) return res.status(400).json({ success: false })
  const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex')
  if (!crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'))) {
    return res.status(400).json({ success: false })
  }

  const event = req.body?.event
  const entity = req.body?.payload?.payment?.entity
  const orderId = entity?.order_id || req.body?.payload?.order?.entity?.id
  if (typeof orderId !== 'string') return res.json({ status: 'ignored' })

  if (event === 'order.paid' || event === 'payment.captured') {
    await settlePayment({ orderId, paymentId: entity?.id, via: 'webhook', amountPaise: entity?.amount })
  } else if (event === 'payment.failed') {
    await Payment.updateOne({ razorpayOrderId: orderId, status: 'pending' }, { $set: { status: 'failed' } })
  }
  res.json({ status: 'ok' })
}

// ── Admin ────────────────────────────────────────────────────────────────

/** GET /api/payment/admin/subscriptions */
export const getAllSubscriptions = async (req, res) => {
  const { page, limit } = req.query
  const filter = { status: 'successful' }
  const [payments, total, activeMembers] = await Promise.all([
    Payment.find(filter)
      .populate('user', 'name email subscriptionTier subscriptionExpiresAt')
      .populate({ path: 'trainer', select: 'userId name role', populate: { path: 'userId', select: 'name' } })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Payment.countDocuments(filter),
    User.countDocuments({ role: 'user', subscriptionTier: T({ $in: ['wellness', 'personal_training'] }), $or: [{ subscriptionExpiresAt: T({ $gt: new Date() }) }, { subscriptionExpiresAt: T({ $exists: false }) }] })
  ])

  const now = new Date()
  const subscriptions = payments.map(p => {
    const end = p.periodEnd || new Date(new Date(p.createdAt).getTime() + 30 * 86400000)
    return {
      id: p._id,
      client: p.user?.name || 'Deleted account',
      email: p.user?.email || '',
      trainer: p.planTier === 'platform_subscription' ? 'Platform fee' : (p.trainer?.userId?.name || p.trainer?.name || '—'),
      plan: p.planTier,
      amount: p.amount,
      platformFee: p.platformFee || 0,
      start: p.settledAt || p.createdAt,
      end,
      status: end > now ? 'active' : 'expired'
    }
  })
  res.json({ success: true, subscriptions, total, page, pages: Math.ceil(total / limit), activeMembers })
}

/** Guard used by routes: a coach cannot buy a client plan, and staff never can. */
export const clientOnly = (req, res, next) => (req.user.role === 'user' ? next() : next(forbidden('Only client accounts can buy a coaching plan')))
export { conflict, AppError }

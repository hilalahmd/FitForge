import express from 'express'
import {
  getQuote, createOrder, verifyPayment, getRazorpayKey, createTrainerSubscriptionOrder,
  verifyTrainerSubscription, getTrainerTransactions, handleRazorpayWebhook, getAllSubscriptions, clientOnly
} from './payment.controller.js'
import { protect, restrictTo, requireApprovedTrainer } from '../../middleware/authenticate.js'
import { validate, z, objectId, pagination } from '../../middleware/validate.js'
import { paymentLimiter } from '../../middleware/rateLimits.js'

const router = express.Router()

// Server-to-server; authenticated by the Razorpay signature over the raw body (app.js keeps req.rawBody).
router.post('/webhook', handleRazorpayWebhook)

const plan = z.enum(['wellness', 'personal_training'])
const verifyBody = z.object({
  razorpay_order_id: z.string().regex(/^order_[A-Za-z0-9]{6,40}$/),
  razorpay_payment_id: z.string().regex(/^pay_[A-Za-z0-9]{6,40}$/),
  razorpay_signature: z.string().regex(/^[0-9a-f]{64}$/i)
})

router.get('/quote', protect, validate({ query: z.object({ trainerId: objectId, plan }) }), getQuote)
router.post('/create-order', protect, clientOnly, paymentLimiter, validate({ body: z.object({ trainerId: objectId, plan }) }), createOrder)
router.post('/verify', protect, clientOnly, paymentLimiter, validate({ body: verifyBody }), verifyPayment)
router.get('/key', protect, getRazorpayKey)

router.get('/admin/subscriptions', protect, restrictTo('admin'), validate({ query: z.object(pagination) }), getAllSubscriptions)

const coach = [protect, restrictTo('trainer', 'wellness_coach'), requireApprovedTrainer]
router.post('/trainer-subscription/create-order', ...coach, paymentLimiter, createTrainerSubscriptionOrder)
router.post('/trainer-subscription/verify', ...coach, paymentLimiter, validate({ body: verifyBody }), verifyTrainerSubscription)
router.get('/trainer-transactions', ...coach, getTrainerTransactions)

export default router

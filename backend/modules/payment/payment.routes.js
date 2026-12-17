import express from 'express'
import { 
  createOrder, 
  verifyPayment, 
  getRazorpayKey,
  createTrainerSubscriptionOrder,
  verifyTrainerSubscription,
  getTrainerTransactions,
  handleRazorpayWebhook,
  getAllSubscriptions
} from './payment.controller.js'
import { protect, restrictTo } from '../../middleware/authenticate.js'

const router = express.Router()

// Webhook endpoint (Raw body parsing required for HMAC signature verification)
router.post('/webhook', express.raw({ type: 'application/json' }), handleRazorpayWebhook)

router.post('/create-order', protect, createOrder)
router.post('/verify', protect, verifyPayment)
router.get('/key', protect, getRazorpayKey)

// Admin Subscriptions API
router.get('/admin/subscriptions', protect, restrictTo('admin'), getAllSubscriptions)

// Trainer Platform Subscription Routes
router.post('/trainer-subscription/create-order', protect, restrictTo('trainer', 'wellness_coach'), createTrainerSubscriptionOrder)
router.post('/trainer-subscription/verify', protect, restrictTo('trainer', 'wellness_coach'), verifyTrainerSubscription)
router.get('/trainer-transactions', protect, restrictTo('trainer', 'wellness_coach'), getTrainerTransactions)

export default router

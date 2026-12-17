import Razorpay from 'razorpay'
import crypto from 'crypto'
import mongoose from 'mongoose'
import Payment from './payment.model.js'
import User from '../users/user.model.js'
import Trainer from '../trainers/trainer.model.js'

// Helper function to initialize Razorpay instance
const getRazorpayInstance = () => {
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
  })
}

export const createOrder = async (req, res) => {
  try {
    const { plan, trainerId } = req.body
    
    if (!plan || !trainerId) {
      return res.status(400).json({ success: false, message: 'Plan and Trainer ID are required' })
    }

    const trainer = await Trainer.findById(trainerId)
    if (!trainer) {
      return res.status(404).json({ success: false, message: 'Trainer not found' })
    }

    let amount = 0
    if (plan === 'wellness') {
      amount = Math.max(trainer.pricing?.wellnessMonthly || 0, 999) * 100
    } else if (plan === 'personal_training') {
      amount = Math.max(trainer.pricing?.personalTrainingMonthly || 0, 2499) * 100
    } else if (plan !== 'free') {
      return res.status(400).json({ success: false, message: 'Invalid plan selected' })
    }

    // If free plan, bypass Razorpay
    if (amount === 0) {
      const payment = await Payment.create({
        user: req.user._id,
        trainer: trainerId,
        planTier: plan,
        amount: 0,
        razorpayOrderId: `free_${Date.now()}`,
        status: 'successful'
      })
      
      const user = await User.findByIdAndUpdate(
        req.user._id,
        { 
          subscriptionTier: plan,
          assignedTrainer: trainerId
        },
        { new: true }
      ).populate({
        path: 'assignedTrainer',
        populate: {
          path: 'userId',
          select: 'name email avatar'
        }
      })

      return res.json({ 
        success: true, 
        message: 'Free plan activated',
        user 
      })
    }

    const razorpay = getRazorpayInstance()

    const shortId = req.user._id.toString().slice(-6)
    const options = {
      amount,
      currency: 'INR',
      receipt: `rcpt_${Date.now().toString().slice(-8)}_${shortId}`
    }

    const order = await razorpay.orders.create(options)

    // Save pending payment record
    await Payment.create({
      user: req.user._id,
      trainer: trainerId,
      planTier: plan,
      amount: amount / 100, // Store in INR, not paise
      razorpayOrderId: order.id,
      status: 'pending'
    })

    res.json({
      success: true,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency
    })

  } catch (error) {
    console.error('Error creating Razorpay order:', error)
    res.status(500).json({ success: false, message: error.message || 'Failed to create payment order' })
  }
}

export const verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Payment verification parameters are required' })
    }

    const body = razorpay_order_id + "|" + razorpay_payment_id

    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest('hex')

    const generatedBuf = Buffer.from(expectedSignature, 'utf8')
    const razorpayBuf = Buffer.from(razorpay_signature, 'utf8')

    const isAuthentic = generatedBuf.length === razorpayBuf.length && 
      crypto.timingSafeEqual(generatedBuf, razorpayBuf)

    if (isAuthentic) {
      // Find the pending payment
      const payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id })
      
      if (!payment) {
        return res.status(404).json({ success: false, message: 'Payment record not found' })
      }

      // Idempotency check: If payment was already verified, don't double-credit earnings or send duplicate notifications
      if (payment.status === 'successful') {
        const user = await User.findById(payment.user).populate({
          path: 'assignedTrainer',
          populate: { path: 'userId', select: 'name email avatar' }
        })
        return res.json({
          success: true,
          message: 'Payment already verified',
          user
        })
      }

      // BUG-BE-04 FIX: Wrap all three writes in a transaction — if trainer earnings
      // credit fails, the user subscription update is also rolled back atomically.
      const session = await mongoose.startSession()
      session.startTransaction()
      try {
        payment.razorpayPaymentId = razorpay_payment_id
        payment.razorpaySignature = razorpay_signature
        payment.status = 'successful'
        await payment.save({ session })

        // Update user subscription and assign trainer
        const user = await User.findByIdAndUpdate(
          payment.user,
          { 
            subscriptionTier: payment.planTier,
            assignedTrainer: payment.trainer
          },
          { new: true, session }
        ).populate({
          path: 'assignedTrainer',
          populate: {
            path: 'userId',
            select: 'name email avatar'
          }
        })

        // Revenue & Commission Logic: 5% platform cut, 95% trainer earning
        const totalAmountPaid = payment.amount
        const adminCommissionPercentage = 5
        const adminCut = (totalAmountPaid * adminCommissionPercentage) / 100
        const trainerEarning = totalAmountPaid - adminCut

        await Trainer.findByIdAndUpdate(
          payment.trainer,
          {
            $inc: {
              'earnings.balance': trainerEarning,
              'earnings.totalEarned': trainerEarning
            }
          },
          { session }
        )

        await session.commitTransaction()
        session.endSession()

        // Send Notification to Trainer (outside transaction — non-critical)
        try {
          const { default: Notification } = await import('../notifications/notification.model.js')
          const trainerDoc = await Trainer.findById(payment.trainer)
          
          if (trainerDoc) {
            const msgText = `🎉 Congratulations! ${user.name} just purchased your ${payment.planTier.replace('_', ' ')} plan for ₹${totalAmountPaid.toLocaleString()}.\nNote: A ${adminCommissionPercentage}% platform fee (₹${adminCut.toLocaleString()}) was deducted. Your net earning of ₹${trainerEarning.toLocaleString()} has been added to your balance. Keep up the great work! 💪`
            
            await Notification.create({
              user: trainerDoc.userId,
              title: 'New Client Payment',
              message: msgText,
              type: 'payment',
              link: '/trainer/earnings'
            })
          }
        } catch (notifError) {
          console.error("Failed to create automated notification:", notifError)
        }

        res.json({
          success: true,
          message: 'Payment successful',
          user
        })
      } catch (txnError) {
        await session.abortTransaction()
        session.endSession()
        throw txnError
      }
    } else {
      await Payment.findOneAndUpdate(
        { razorpayOrderId: razorpay_order_id },
        { status: 'failed' }
      )
      res.status(400).json({ success: false, message: 'Invalid payment signature' })
    }
  } catch (error) {
    console.error('Error verifying payment:', error)
    res.status(500).json({ success: false, message: 'Failed to verify payment' })
  }
}

export const getRazorpayKey = (req, res) => {
  res.json({ key: process.env.RAZORPAY_KEY_ID })
}

// ==========================================
// TRAINER PLATFORM SUBSCRIPTION (Rs 399) APIs
// ==========================================

export const createTrainerSubscriptionOrder = async (req, res) => {
  try {
    const trainer = await Trainer.findOne({ userId: req.user._id })
    if (!trainer) return res.status(404).json({ success: false, message: 'Trainer profile not found' })
    
    // Admin approval must be completed
    if (trainer.status !== 'approved') {
      return res.status(403).json({ success: false, message: 'Your profile is not approved yet' })
    }

    const amount = 399 * 100 // Rs 399 in paise

    const razorpay = getRazorpayInstance()
    const shortId = req.user._id.toString().slice(-6)
    const options = {
      amount: amount,
      currency: 'INR',
      receipt: `rcpt_trainersub_${Date.now().toString().slice(-8)}_${shortId}`
    }

    const order = await razorpay.orders.create(options)

    // Save pending payment record in database
    await Payment.create({
      user: req.user._id,
      planTier: 'platform_subscription',
      amount: 399, // Store in INR
      razorpayOrderId: order.id,
      status: 'pending'
    })

    res.json({
      success: true,
      orderId: order.id,
      amount: amount,
      currency: 'INR'
    })

  } catch (error) {
    console.error('Error creating trainer subscription order:', error)
    res.status(500).json({ success: false, message: error.message || 'Failed to create payment order' })
  }
}

export const verifyTrainerSubscription = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Payment verification parameters are required' })
    }

    const body = razorpay_order_id + "|" + razorpay_payment_id

    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest('hex')

    const generatedBuf = Buffer.from(expectedSignature, 'utf8')
    const razorpayBuf = Buffer.from(razorpay_signature, 'utf8')

    const isAuthentic = generatedBuf.length === razorpayBuf.length && 
      crypto.timingSafeEqual(generatedBuf, razorpayBuf)

    if (isAuthentic) {
      const payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id })
      if (!payment) return res.status(404).json({ success: false, message: 'Payment record not found' })

      // Idempotency check: prevent duplicate expiry extensions
      if (payment.status === 'successful') {
        const trainer = await Trainer.findOne({ userId: req.user._id })
        return res.json({
          success: true,
          message: 'Platform subscription already verified',
          expiresAt: trainer?.subscriptionExpiresAt
        })
      }

      // Update payment status
      payment.razorpayPaymentId = razorpay_payment_id
      payment.razorpaySignature = razorpay_signature
      payment.status = 'successful'
      await payment.save()

      // Extend Trainer Subscription by 30 Days
      const trainer = await Trainer.findOne({ userId: req.user._id })
      
      const currentExpiry = trainer.subscriptionExpiresAt ? new Date(trainer.subscriptionExpiresAt) : new Date()
      const baseDate = currentExpiry > new Date() ? currentExpiry : new Date()
      baseDate.setDate(baseDate.getDate() + 30)
      
      trainer.subscriptionExpiresAt = baseDate
      await trainer.save()

      res.json({
        success: true,
        message: 'Platform subscription activated successfully!',
        expiresAt: trainer.subscriptionExpiresAt
      })
    } else {
      await Payment.findOneAndUpdate(
        { razorpayOrderId: razorpay_order_id },
        { status: 'failed' }
      )
      res.status(400).json({ success: false, message: 'Invalid payment signature' })
    }
  } catch (error) {
    console.error('Error verifying trainer subscription:', error)
    res.status(500).json({ success: false, message: 'Failed to verify payment' })
  }
}

export const getTrainerTransactions = async (req, res) => {
  try {
    const trainer = await Trainer.findOne({ userId: req.user._id })
    if (!trainer) return res.status(404).json({ success: false, message: 'Trainer not found' })
    
    const payments = await Payment.find({ 
      trainer: trainer._id,
      status: 'successful',
      planTier: { $ne: 'platform_subscription' } 
    })
    .populate('user', 'name email avatar')
    .sort({ createdAt: -1 })
    .lean()

    const uniquePayments = []
    const seenKeys = new Set()

    for (const p of payments) {
      const key = p.razorpayPaymentId || p.razorpayOrderId || p._id.toString()
      if (!seenKeys.has(key)) {
        seenKeys.add(key)
        uniquePayments.push(p)
      }
    }

    res.json(uniquePayments)
  } catch (error) {
    console.error('Error fetching trainer transactions:', error)
    res.status(500).json({ success: false, message: 'Failed to fetch transactions' })
  }
}

// ==========================================
// PRODUCTION RAZORPAY WEBHOOK HANDLER
// ==========================================
export const handleRazorpayWebhook = async (req, res) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET
    if (!webhookSecret) {
      console.warn('⚠️ RAZORPAY_WEBHOOK_SECRET not configured on server')
      return res.status(500).json({ success: false, message: 'Webhook secret not configured' })
    }

    const signature = req.headers['x-razorpay-signature']
    if (!signature) {
      return res.status(400).json({ success: false, message: 'Missing Razorpay webhook signature' })
    }

    // Get raw payload buffer
    let rawPayload = req.rawBody
    if (!rawPayload && Buffer.isBuffer(req.body)) {
      rawPayload = req.body
    } else if (!rawPayload && typeof req.body === 'string') {
      rawPayload = Buffer.from(req.body, 'utf8')
    } else if (!rawPayload) {
      rawPayload = Buffer.from(JSON.stringify(req.body), 'utf8')
    }

    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawPayload)
      .digest('hex')

    const expectedBuf = Buffer.from(expectedSignature, 'utf8')
    const signatureBuf = Buffer.from(signature, 'utf8')

    const isAuthentic = expectedBuf.length === signatureBuf.length && 
      crypto.timingSafeEqual(expectedBuf, signatureBuf)

    if (!isAuthentic) {
      console.warn('❌ Invalid Razorpay webhook signature received')
      return res.status(400).json({ success: false, message: 'Invalid webhook signature' })
    }

    const eventData = typeof req.body === 'object' && !Buffer.isBuffer(req.body)
      ? req.body 
      : JSON.parse(rawPayload.toString('utf8'))

    const event = eventData.event

    if (event === 'order.paid' || event === 'payment.captured') {
      const paymentEntity = eventData.payload?.payment?.entity
      const orderEntity = eventData.payload?.order?.entity
      const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id
      const razorpayPaymentId = paymentEntity?.id

      if (razorpayOrderId) {
        const payment = await Payment.findOne({ razorpayOrderId })
        if (payment && payment.status !== 'successful') {
          payment.status = 'successful'
          if (razorpayPaymentId) payment.razorpayPaymentId = razorpayPaymentId
          await payment.save()

          if (payment.planTier === 'platform_subscription') {
            const trainer = await Trainer.findOne({ userId: payment.user })
            if (trainer) {
              const currentExpiry = trainer.subscriptionExpiresAt ? new Date(trainer.subscriptionExpiresAt) : new Date()
              const baseDate = currentExpiry > new Date() ? currentExpiry : new Date()
              baseDate.setDate(baseDate.getDate() + 30)
              trainer.subscriptionExpiresAt = baseDate
              await trainer.save()
            }
          } else {
            // Client plan: wellness or personal_training
            await User.findByIdAndUpdate(payment.user, {
              subscriptionTier: payment.planTier,
              assignedTrainer: payment.trainer
            })

            // Credit trainer earnings
            const adminCommissionPercentage = 5
            const adminCut = (payment.amount * adminCommissionPercentage) / 100
            const trainerEarning = payment.amount - adminCut

            await Trainer.findByIdAndUpdate(payment.trainer, {
              $inc: {
                'earnings.balance': trainerEarning,
                'earnings.totalEarned': trainerEarning
              }
            })
          }
        }
      }
    } else if (event === 'payment.failed') {
      const paymentEntity = eventData.payload?.payment?.entity
      const razorpayOrderId = paymentEntity?.order_id
      if (razorpayOrderId) {
        await Payment.findOneAndUpdate(
          { razorpayOrderId, status: 'pending' },
          { status: 'failed' }
        )
      }
    }

    res.status(200).json({ status: 'ok' })
  } catch (error) {
    console.error('Razorpay webhook processing error:', error)
    res.status(500).json({ success: false, message: 'Webhook processing error' })
  }
}

/**
 * getAllSubscriptions — admin view of all successful subscriptions
 */
export const getAllSubscriptions = async (req, res) => {
  try {
    const payments = await Payment.find({ status: 'successful' })
      .populate('user', 'name email subscriptionTier')
      .populate({
        path: 'trainer',
        populate: { path: 'userId', select: 'name email' }
      })
      .sort({ createdAt: -1 })
      .lean()

    const activeCount = await User.countDocuments({
      subscriptionTier: { $in: ['wellness', 'personal_training'] }
    })

    const formatted = payments.map(p => {
      const termEnd = new Date(new Date(p.createdAt).getTime() + 30 * 24 * 60 * 60 * 1000)
      const isActive = termEnd > new Date()
      return {
        id: p._id,
        client: p.user?.name || 'Client',
        email: p.user?.email || '',
        trainer: p.trainer?.userId?.name || p.trainer?.name || 'FitForge Team',
        plan: p.planTier === 'wellness' ? 'Wellness' : p.planTier === 'personal_training' ? 'Personal Training' : 'Platform Sub',
        start: new Date(p.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        end: termEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        amt: `₹${(p.amount || 0).toLocaleString()}`,
        status: isActive ? 'Active' : 'Expired'
      }
    })

    res.json({
      success: true,
      subscriptions: formatted,
      activeMembers: activeCount || formatted.filter(s => s.status === 'Active').length
    })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' })
  }
}

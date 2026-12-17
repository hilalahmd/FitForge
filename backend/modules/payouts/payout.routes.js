import express from 'express'
import { protect, restrictTo, requireApprovedTrainer, requireReauth } from '../../middleware/authenticate.js'
import { validate, z, idParam, text } from '../../middleware/validate.js'
import { payoutLimiter } from '../../middleware/rateLimits.js'
import { requestPayout, getTrainerPayouts, getAllPayouts, processPayout, revealBankDetails, MIN_PAYOUT_INR } from './payout.controller.js'

const router = express.Router()

router.post('/request', protect, restrictTo('trainer', 'wellness_coach'), requireApprovedTrainer, payoutLimiter, validate({
  body: z.object({
    amount: z.coerce.number().int(`Enter a whole number of rupees`).min(MIN_PAYOUT_INR, `The minimum payout is ₹${MIN_PAYOUT_INR}`).max(10000000),
    bankDetails: z.object({
      accountName: text(100, 2),
      bankName: text(100, 2),
      accountNumber: z.string().trim().regex(/^\d{9,18}$/, 'Account number must be 9 to 18 digits'),
      ifscCode: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Enter a valid 11-character IFSC code')
    })
  })
}), requestPayout)
router.get('/my-payouts', protect, restrictTo('trainer', 'wellness_coach'), getTrainerPayouts)

router.get('/all', protect, restrictTo('admin'), validate({ query: z.object({ status: z.enum(['pending', 'processed', 'rejected']).optional() }) }), getAllPayouts)
router.get('/:id/bank-details', protect, restrictTo('admin'), requireReauth, validate({ params: idParam }), revealBankDetails)
router.patch('/:id/process', protect, restrictTo('admin'), requireReauth, validate({
  params: idParam,
  body: z.discriminatedUnion('status', [
    z.object({ status: z.literal('processed'), adminRemarks: text(500).default('') }),
    z.object({ status: z.literal('rejected'), adminRemarks: text(500, 3) })
  ])
}), processPayout)

export default router

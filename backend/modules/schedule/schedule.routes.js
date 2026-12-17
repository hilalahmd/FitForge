import express from 'express'
import { protect, restrictTo, requireApprovedTrainer } from '../../middleware/authenticate.js'
import { requireFeature } from '../../shared/security/plans.js'
import { validate, z, objectId, isoDate, text, timeZone } from '../../middleware/validate.js'
import { bookingLimiter, writeLimiter } from '../../middleware/rateLimits.js'
import {
  createSlots, getMySlots, cancelSlot, getOpenSlots, requestBooking, getMyBookings, cancelBooking,
  getSlotBookings, getIncomingBookings, respondToBooking, getMyTrainerUserId, verifySlotAccess
} from './schedule.controller.js'

const router = express.Router()
router.use(protect)

const slotIdParam = { params: z.object({ slotId: objectId }) }
const bookingIdParam = { params: z.object({ bookingId: objectId }) }

// Live sessions are a personal-training feature: wellness coaches never get slots.
const coach = [restrictTo('trainer'), requireApprovedTrainer]

router.post('/slots', ...coach, writeLimiter, validate({
  body: z.object({
    date: isoDate,
    workStart: z.coerce.number().int().min(0).max(23),
    workEnd: z.coerce.number().int().min(1).max(24),
    capacity: z.coerce.number().int().min(1).max(3),
    timezone: timeZone.optional()
  }).refine(v => v.workEnd > v.workStart, { message: 'End hour must be after start hour', path: ['workEnd'] })
    .refine(v => v.workEnd - v.workStart <= 14, { message: 'Add at most 14 hours at a time', path: ['workEnd'] })
}), createSlots)

router.get('/slots/my', ...coach, validate({ query: z.object({ date: isoDate.optional() }) }), getMySlots)
router.patch('/slots/:slotId/cancel', ...coach, validate({ ...slotIdParam, body: z.object({ reason: text(300).optional() }) }), cancelSlot)
router.get('/bookings/slot/:slotId', ...coach, validate(slotIdParam), getSlotBookings)
router.get('/bookings/incoming', ...coach, validate({ query: z.object({ status: z.enum(['pending', 'accepted', 'rejected', 'cancelled']).optional() }) }), getIncomingBookings)
router.patch('/bookings/:bookingId/respond', ...coach, validate({
  ...bookingIdParam,
  body: z.discriminatedUnion('action', [
    z.object({ action: z.literal('accept') }),
    z.object({ action: z.literal('reject'), rejectionReason: text(300, 3) })
  ])
}), respondToBooking)

router.get('/slots/:slotId/verify-access', validate(slotIdParam), verifySlotAccess)

const client = [restrictTo('user'), requireFeature('live_sessions')]
router.get('/my-trainer-id', restrictTo('user'), getMyTrainerUserId)
router.get('/slots', ...client, validate({ query: z.object({ trainerId: objectId.optional(), date: isoDate.optional() }) }), getOpenSlots)
router.post('/bookings', ...client, bookingLimiter, validate({ body: z.object({ slotId: objectId, clientNote: text(500).optional() }) }), requestBooking)
router.get('/bookings/my', restrictTo('user'), getMyBookings)
router.patch('/bookings/:bookingId/cancel', restrictTo('user'), validate(bookingIdParam), cancelBooking)

export default router

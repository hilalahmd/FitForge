import mongoose from 'mongoose'
import AvailabilitySlot from './availabilitySlot.model.js'
import SlotBooking from './slotBooking.model.js'
import Trainer from '../trainers/trainer.model.js'
import { authorizeVideoRoom } from './videoAccess.js'
import { zonedToUtc, dayIn, dayRange, addDays, DEFAULT_TZ } from '../../shared/time.js'
import { AppError, badRequest, forbidden, notFound, conflict } from '../../shared/http/errors.js'
import { pushNotification } from '../../shared/services/notify.service.js'

const T = mongoose.trusted
const MAX_ACTIVE_BOOKINGS = 3
const MAX_DAYS_AHEAD = 60

const ACTIVE = ['pending', 'accepted']

/** The client's assigned, approved coach (Trainer doc), or throws. */
const assignedCoachOf = async (client) => {
  if (!client.assignedTrainer) throw new AppError(409, 'You do not have a coach yet. Choose a coach and plan first.')
  const trainer = await Trainer.findOne({ _id: client.assignedTrainer, status: 'approved' }).lean()
  if (!trainer) throw new AppError(409, 'Your coach is not available right now.')
  return trainer
}

// ── Coach ────────────────────────────────────────────────────────────────

/**
 * POST /api/schedule/slots — creates 1-hour slots for one day, in the coach's
 * time zone. Body: { date: 'YYYY-MM-DD', workStart: 0-23, workEnd: 1-24, capacity: 1-3, timezone? }
 */
export const createSlots = async (req, res) => {
  const { date, workStart, workEnd, capacity } = req.body
  const tz = req.body.timezone || req.user.timezone || DEFAULT_TZ
  const today = dayIn(new Date(), tz)
  if (date < today) throw badRequest('You cannot add slots on a past date')
  if (date > addDays(today, MAX_DAYS_AHEAD)) throw badRequest(`You can add slots up to ${MAX_DAYS_AHEAD} days ahead`)

  const [y, m, d] = date.split('-').map(Number)
  const now = new Date()
  const docs = []
  for (let hour = workStart; hour < workEnd; hour++) {
    const startTime = zonedToUtc(y, m, d, hour, 0, tz)
    const endTime = new Date(startTime.getTime() + 3600 * 1000)
    if (endTime <= now) continue // skip hours already over today
    docs.push({ trainerId: req.user._id, date: dayRange(date, tz).start, startTime, endTime, timezone: tz, capacity, bookedCount: 0, status: 'open' })
  }
  if (!docs.length) throw badRequest('All of those hours have already passed')

  // A cancelled slot at the same start time is reopened instead of duplicated.
  let created = 0
  let skipped = 0
  for (const doc of docs) {
    const r = await AvailabilitySlot.updateOne(
      { trainerId: doc.trainerId, startTime: doc.startTime },
      [{ $set: {
        status: { $cond: [{ $eq: ['$status', 'cancelled'] }, 'open', { $ifNull: ['$status', 'open'] }] },
        bookedCount: { $cond: [{ $eq: ['$status', 'cancelled'] }, 0, { $ifNull: ['$bookedCount', 0] }] },
        capacity: { $cond: [{ $or: [{ $eq: ['$status', 'cancelled'] }, { $eq: [{ $type: '$capacity' }, 'missing'] }] }, doc.capacity, '$capacity'] },
        trainerId: doc.trainerId, startTime: doc.startTime, endTime: doc.endTime, date: doc.date, timezone: doc.timezone,
        createdAt: { $ifNull: ['$createdAt', '$$NOW'] }, updatedAt: '$$NOW'
      } }],
      { upsert: true, updatePipeline: true }
    )
    if (r.upsertedCount || r.modifiedCount) created++
    else skipped++
  }
  const slots = await AvailabilitySlot.find({ trainerId: req.user._id, startTime: T({ $in: docs.map(x => x.startTime) }) }).sort({ startTime: 1 }).lean()
  res.status(201).json({
    success: true,
    message: skipped ? `${created} slot(s) added, ${skipped} already existed` : `${created} slot(s) added`,
    data: slots
  })
}

/** GET /api/schedule/slots/my?date=YYYY-MM-DD — upcoming (or that day's) slots with booking counts. */
export const getMySlots = async (req, res) => {
  const tz = req.user.timezone || DEFAULT_TZ
  const filter = { trainerId: req.user._id, status: T({ $ne: 'cancelled' }), endTime: T({ $gt: new Date() }) }
  if (req.query.date) {
    const { start, end } = dayRange(req.query.date, tz)
    filter.startTime = T({ $gte: start, $lt: end })
  }
  const slots = await AvailabilitySlot.find(filter).sort({ startTime: 1 }).limit(500).lean()
  const counts = await SlotBooking.aggregate([
    { $match: { slotId: { $in: slots.map(s => s._id) } } },
    { $group: { _id: { slot: '$slotId', status: '$status' }, n: { $sum: 1 } } }
  ])
  const bySlot = {}
  for (const c of counts) (bySlot[String(c._id.slot)] ||= {})[c._id.status] = c.n
  for (const s of slots) {
    s.pendingCount = bySlot[String(s._id)]?.pending || 0
    s.acceptedCount = bySlot[String(s._id)]?.accepted || 0
  }
  res.json({ success: true, count: slots.length, data: slots })
}

/** PATCH /api/schedule/slots/:slotId/cancel — cancels the slot and every open booking on it. */
export const cancelSlot = async (req, res) => {
  const slot = await AvailabilitySlot.findOneAndUpdate(
    { _id: req.params.slotId, trainerId: req.user._id, status: T({ $ne: 'cancelled' }) },
    { $set: { status: 'cancelled', bookedCount: 0 } },
    { returnDocument: 'after' }
  )
  if (!slot) throw notFound('Slot not found')

  const reason = req.body.reason || 'Your coach cancelled this session.'
  const affected = await SlotBooking.find({ slotId: slot._id, status: T({ $in: ACTIVE }) }).select('clientId').lean()
  await SlotBooking.updateMany({ slotId: slot._id, status: T({ $in: ACTIVE }) }, { $set: { status: 'rejected', rejectionReason: reason } })
  for (const b of affected) {
    req.io.to(String(b.clientId)).emit('booking_rejected', { bookingId: b._id, slotId: slot._id, reason, message: 'Your coach cancelled a session you booked.' })
    await pushNotification({ user: b.clientId, title: 'Session cancelled', message: `Your coach cancelled a session you booked. Reason: ${reason}`, type: 'booking', link: '/dashboard/schedule' })
  }
  res.json({ success: true, message: 'Slot cancelled', affectedBookings: affected.length })
}

/** GET /api/schedule/bookings/slot/:slotId — bookings on one of the coach's slots. */
export const getSlotBookings = async (req, res) => {
  const slot = await AvailabilitySlot.findOne({ _id: req.params.slotId, trainerId: req.user._id }).lean()
  if (!slot) throw notFound('Slot not found')
  const bookings = await SlotBooking.find({ slotId: slot._id })
    .populate('clientId', 'name avatar')
    .sort({ createdAt: 1 })
    .lean()
  res.json({ success: true, count: bookings.length, data: bookings, slot })
}

/** GET /api/schedule/bookings/incoming?status=pending — all bookings for this coach. */
export const getIncomingBookings = async (req, res) => {
  const filter = { trainerId: req.user._id }
  if (req.query.status) filter.status = req.query.status
  const bookings = await SlotBooking.find(filter)
    .populate('clientId', 'name avatar')
    .populate('slotId', 'startTime endTime status timezone')
    .sort({ createdAt: -1 })
    .limit(200)
    .lean()
  const data = bookings.filter(b => b.slotId)
  res.json({ success: true, count: data.length, data })
}

/**
 * PATCH /api/schedule/bookings/:bookingId/respond — { action: accept|reject, rejectionReason }
 * The status change is a single atomic update, so a booking is answered once.
 */
export const respondToBooking = async (req, res) => {
  const { action, rejectionReason } = req.body
  const next = action === 'accept' ? 'accepted' : 'rejected'
  const booking = await SlotBooking.findOneAndUpdate(
    { _id: req.params.bookingId, trainerId: req.user._id, status: 'pending' },
    { $set: { status: next, ...(action === 'reject' ? { rejectionReason } : {}) } },
    { returnDocument: 'after' }
  )
  if (!booking) {
    const exists = await SlotBooking.exists({ _id: req.params.bookingId, trainerId: req.user._id })
    throw exists ? conflict('This booking has already been answered') : notFound('Booking not found')
  }

  if (action === 'reject') {
    await AvailabilitySlot.updateOne(
      { _id: booking.slotId, bookedCount: T({ $gt: 0 }), status: T({ $ne: 'cancelled' }) },
      [{ $set: { bookedCount: { $subtract: ['$bookedCount', 1] }, status: 'open' } }],
      { updatePipeline: true }
    )
    req.io.to(String(booking.clientId)).emit('booking_rejected', { bookingId: booking._id, slotId: booking.slotId, reason: rejectionReason, message: 'Your booking request was declined.' })
    await pushNotification({ user: booking.clientId, title: 'Booking declined', message: `Your coach declined your session request. Reason: ${rejectionReason}`, type: 'booking', link: '/dashboard/schedule' })
  } else {
    req.io.to(String(booking.clientId)).emit('booking_accepted', { bookingId: booking._id, slotId: booking.slotId, message: 'Your session booking was accepted.' })
    await pushNotification({ user: booking.clientId, title: 'Session confirmed', message: 'Your coach accepted your session request.', type: 'booking', link: '/dashboard/schedule' })
  }
  res.json({ success: true, message: `Booking ${next}`, data: booking })
}

// ── Client ───────────────────────────────────────────────────────────────

/** GET /api/schedule/my-trainer-id — the assigned coach's user id (slots are keyed by it). */
export const getMyTrainerUserId = async (req, res) => {
  const trainer = await assignedCoachOf(req.user)
  res.json({ success: true, trainerUserId: trainer.userId, trainerRole: trainer.role })
}

/** GET /api/schedule/slots?date=YYYY-MM-DD — open slots of the client's own coach. */
export const getOpenSlots = async (req, res) => {
  const trainer = await assignedCoachOf(req.user)
  if (req.query.trainerId && String(req.query.trainerId) !== String(trainer.userId)) {
    throw forbidden('You can only book sessions with your own coach')
  }
  const filter = { trainerId: trainer.userId, status: 'open' }
  const now = new Date()
  if (req.query.date) {
    const { start, end } = dayRange(req.query.date, req.user.timezone || DEFAULT_TZ)
    filter.startTime = T({ $gte: start, $lt: end })
    filter.endTime = T({ $gt: now })
  } else {
    filter.endTime = T({ $gt: now })
  }
  const slots = await AvailabilitySlot.find(filter).sort({ startTime: 1 }).limit(200).lean()
  res.json({ success: true, count: slots.length, data: slots })
}

/**
 * POST /api/schedule/bookings — { slotId, clientNote? }
 * The booking row is claimed first (unique per slot+client), then capacity is taken
 * atomically. If capacity is gone the claim is rolled back, so a duplicate or failed
 * request never consumes a seat.
 */
export const requestBooking = async (req, res) => {
  const { slotId, clientNote } = req.body
  const trainer = await assignedCoachOf(req.user)

  const slot = await AvailabilitySlot.findById(slotId).lean()
  if (!slot || String(slot.trainerId) !== String(trainer.userId)) throw notFound('Slot not found')
  if (slot.status !== 'open' || slot.startTime <= new Date()) throw conflict('This slot is no longer available')

  // Only sessions that have not ended count: bookings keep 'accepted' after the session.
  const activeSlotIds = (await SlotBooking.find({ clientId: req.user._id, status: T({ $in: ACTIVE }) }).select('slotId').lean()).map(b => b.slotId)
  const active = activeSlotIds.length
    ? await AvailabilitySlot.countDocuments({ _id: T({ $in: activeSlotIds }), endTime: T({ $gt: new Date() }) })
    : 0
  if (active >= MAX_ACTIVE_BOOKINGS) throw conflict(`You can have up to ${MAX_ACTIVE_BOOKINGS} upcoming bookings at a time`)

  // 1. Claim the booking row (new, or re-open one the client cancelled earlier).
  let booking
  const reopened = await SlotBooking.findOneAndUpdate(
    { slotId, clientId: req.user._id, status: 'cancelled' },
    { $set: { status: 'pending', clientNote: clientNote || '', rejectionReason: '' } },
    { returnDocument: 'after' }
  )
  if (reopened) {
    booking = reopened
  } else {
    try {
      booking = await SlotBooking.create({ slotId, clientId: req.user._id, trainerId: slot.trainerId, clientNote: clientNote || '', status: 'pending' })
    } catch (err) {
      if (err?.code === 11000) throw conflict('You already have a booking for this slot')
      throw err
    }
  }

  // 2. Take a seat atomically.
  const updated = await AvailabilitySlot.findOneAndUpdate(
    { _id: slotId, status: 'open', $expr: T({ $lt: ['$bookedCount', '$capacity'] }) },
    [{ $set: {
      bookedCount: { $add: ['$bookedCount', 1] },
      status: { $cond: [{ $gte: [{ $add: ['$bookedCount', 1] }, '$capacity'] }, 'full', 'open'] }
    } }],
    { returnDocument: 'after', updatePipeline: true }
  )
  if (!updated) {
    if (reopened) await SlotBooking.updateOne({ _id: booking._id }, { $set: { status: 'cancelled' } })
    else await SlotBooking.deleteOne({ _id: booking._id })
    throw conflict('This slot just filled up. Please choose another time.')
  }

  req.io.to(String(slot.trainerId)).emit('booking_requested', { bookingId: booking._id, slotId, clientName: req.user.name })
  await pushNotification({ user: slot.trainerId, title: 'New session request', message: `${req.user.name} asked to join one of your sessions.`, type: 'booking', link: '/trainer/schedule' })
  res.status(201).json({ success: true, message: 'Booking requested. Your coach will confirm it.', data: booking })
}

/** GET /api/schedule/bookings/my */
export const getMyBookings = async (req, res) => {
  const bookings = await SlotBooking.find({ clientId: req.user._id, status: T({ $ne: 'cancelled' }) })
    .populate('slotId', 'startTime endTime date capacity status timezone')
    .populate('trainerId', 'name avatar')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean()
  const data = bookings.filter(b => b.slotId)
  res.json({ success: true, count: data.length, data })
}

/** PATCH /api/schedule/bookings/:bookingId/cancel — pending or accepted, before the session starts. */
export const cancelBooking = async (req, res) => {
  const existing = await SlotBooking.findOne({ _id: req.params.bookingId, clientId: req.user._id }).populate('slotId', 'startTime').lean()
  if (!existing) throw notFound('Booking not found')
  if (existing.slotId?.startTime && existing.slotId.startTime <= new Date()) throw badRequest('This session has already started')

  const booking = await SlotBooking.findOneAndUpdate(
    { _id: existing._id, clientId: req.user._id, status: T({ $in: ACTIVE }) },
    { $set: { status: 'cancelled' } },
    { returnDocument: 'after' }
  )
  if (!booking) throw conflict('This booking can no longer be cancelled')

  await AvailabilitySlot.updateOne(
    { _id: booking.slotId, bookedCount: T({ $gt: 0 }), status: T({ $ne: 'cancelled' }) },
    [{ $set: { bookedCount: { $subtract: ['$bookedCount', 1] }, status: 'open' } }],
    { updatePipeline: true }
  )
  req.io.to(String(booking.trainerId)).emit('booking_cancelled', { bookingId: booking._id, slotId: booking.slotId })
  await pushNotification({ user: booking.trainerId, title: 'Booking cancelled', message: `${req.user.name} cancelled their session booking.`, type: 'booking', link: '/trainer/schedule' })
  res.json({ success: true, message: 'Booking cancelled', data: booking })
}

// ── Shared ───────────────────────────────────────────────────────────────

/** GET /api/schedule/slots/:slotId/verify-access — may the caller join the session room now? */
export const verifySlotAccess = async (req, res) => {
  const access = await authorizeVideoRoom(req.user, req.params.slotId)
  if (!access.ok) {
    return res.status(403).json({ success: false, canJoin: false, message: access.message, opensAt: access.opensAt })
  }
  res.json({ success: true, canJoin: true, role: access.role, startTime: access.slot.startTime, endTime: access.slot.endTime })
}

import mongoose from 'mongoose'
import AvailabilitySlot from './availabilitySlot.model.js'
import SlotBooking from './slotBooking.model.js'
import Trainer from '../trainers/trainer.model.js'
import { hasFeature } from '../../shared/security/plans.js'

/** Members may join from 10 minutes before the start until the end of the slot. */
export const JOIN_EARLY_MS = 10 * 60 * 1000

/**
 * Can `account` join the live session for slot `slotId` right now?
 * - the slot's own coach (role trainer, approved), or
 * - a client with an accepted booking on that slot and an active Personal Training plan,
 * and only inside the session window.
 */
export const authorizeVideoRoom = async (account, slotId, now = new Date()) => {
  if (!mongoose.isValidObjectId(slotId)) return { ok: false, message: 'Session not found' }
  const slot = await AvailabilitySlot.findById(slotId).lean()
  if (!slot || slot.status === 'cancelled') return { ok: false, message: 'This session is not available' }

  const opensAt = new Date(slot.startTime.getTime() - JOIN_EARLY_MS)
  if (now < opensAt) return { ok: false, message: 'This session room opens 10 minutes before the start time', opensAt }
  if (now > slot.endTime) return { ok: false, message: 'This session has ended' }

  if (String(slot.trainerId) === String(account._id)) {
    if (account.role !== 'trainer') return { ok: false, message: 'Live sessions are for personal trainers' }
    const trainer = await Trainer.exists({ userId: account._id, status: 'approved' })
    if (!trainer) return { ok: false, message: 'Your coach account is not active' }
    return { ok: true, role: 'trainer', slot, endsAt: slot.endTime }
  }

  if (account.role !== 'user') return { ok: false, message: 'You are not part of this session' }
  const booking = await SlotBooking.exists({ slotId, clientId: account._id, status: 'accepted' })
  if (!booking) return { ok: false, message: 'You do not have an accepted booking for this session' }
  if (!hasFeature(account, 'live_sessions')) return { ok: false, message: 'Live sessions need an active Personal Training plan' }
  return { ok: true, role: 'client', slot, endsAt: slot.endTime }
}

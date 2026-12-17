import mongoose from 'mongoose'
import User from '../../modules/users/user.model.js'
import Trainer from '../../modules/trainers/trainer.model.js'
import { hasFeature } from './plans.js'

/**
 * Coaching relationship: a client (role "user") whose assignedTrainer is an
 * approved Trainer profile. Used by chat, sockets, plans, reviews and bookings.
 */

const COACH = ['trainer', 'wellness_coach']
const sameId = (a, b) => a != null && b != null && String(a) === String(b)

/** Approved Trainer profile for a coach user id, or null. */
export const approvedTrainerFor = (userId) => Trainer.findOne({ userId, status: 'approved' }).lean()

/**
 * Returns { client, trainer } when `a` and `b` (user ids, either order) are a
 * client and their approved coach; otherwise null.
 */
export const coachingPair = async (aId, bId) => {
  if (!mongoose.isValidObjectId(aId) || !mongoose.isValidObjectId(bId) || sameId(aId, bId)) return null
  const users = await User.find({ _id: mongoose.trusted({ $in: [aId, bId] }) }).lean()
  if (users.length !== 2) return null
  const client = users.find(u => u.role === 'user')
  const coach = users.find(u => COACH.includes(u.role))
  if (!client || !coach || !client.assignedTrainer) return null
  const trainer = await Trainer.findOne({ _id: client.assignedTrainer, userId: coach._id, status: 'approved' }).lean()
  return trainer ? { client, coach, trainer } : null
}

/**
 * Can `sender` (a loaded account) message `receiverId`?
 * Clients need an active plan that includes coach chat; coaches can message their
 * own assigned clients. Returns { ok, pair } or { ok: false, status, message }.
 */
export const canMessage = async (sender, receiverId) => {
  if (!['user', ...COACH].includes(sender?.role)) {
    return { ok: false, status: 403, message: 'Messaging is only available between clients and their coach.' }
  }
  const pair = await coachingPair(sender._id, receiverId)
  if (!pair) return { ok: false, status: 403, message: 'You can only message your own coach or clients.' }
  if (sender.role === 'user' && !hasFeature(sender, 'coach_chat')) {
    return { ok: false, status: 402, message: 'Coach chat needs an active coaching plan.' }
  }
  return { ok: true, pair }
}

/** Is `clientId` assigned to the approved trainer profile `trainer`? */
export const isClientOf = async (trainer, clientId) => {
  if (!trainer || !mongoose.isValidObjectId(clientId)) return null
  return User.findOne({ _id: clientId, role: 'user', assignedTrainer: trainer._id }).lean()
}

import mongoose from 'mongoose'
import User from './user.model.js'
import Trainer from '../trainers/trainer.model.js'
import Plan from '../plans/plan.model.js'
import Diet from '../plans/diet.model.js'
import Workout from '../workout/workout.model.js'
import ProgressLog from '../progress/progress.model.js'
import WorkoutLog from '../progress/workoutLog.model.js'
import CustomExercise from '../progress/customExercise.model.js'
import MealLog from '../food-ai/meallog.model.js'
import NutritionLog from '../nutrition/nutrition.model.js'
import Notification from '../notifications/notification.model.js'
import AIChat from '../rag/aichat.model.js'
import Report from '../reports/report.model.js'
import AvailabilitySlot from '../schedule/availabilitySlot.model.js'
import SlotBooking from '../schedule/slotBooking.model.js'
import { Conversation, Message } from '../chat/chat.model.js'

const T = mongoose.trusted

/**
 * Deletes an account and the personal data tied to it. Payment and payout
 * records are kept (financial records), but no longer point at a live account.
 * Clients of a deleted coach lose the coach assignment (their plan stays paid).
 * Returns counts of removed documents for the audit entry.
 */
export const deleteUserData = async (user) => {
  const id = user._id
  const counts = {}
  const run = async (label, p) => { const r = await p; counts[label] = r?.deletedCount ?? r?.modifiedCount ?? 0 }

  const conversations = await Conversation.find({ participants: id }).select('_id').lean()
  const convIds = conversations.map(c => c._id)

  const plans = await Plan.find({ $or: [{ clientId: id }, { trainerId: id }] }).select('_id').lean()
  const planIds = plans.map(p => p._id)

  await Promise.all([
    run('messages', Message.deleteMany({ conversationId: T({ $in: convIds }) })),
    run('conversations', Conversation.deleteMany({ _id: T({ $in: convIds }) })),
    run('workouts', Workout.deleteMany({ $or: [{ clientId: id }, { planId: T({ $in: planIds }) }] })),
    run('diets', Diet.deleteMany({ $or: [{ clientId: id }, { planId: T({ $in: planIds }) }] })),
    run('plans', Plan.deleteMany({ _id: T({ $in: planIds }) })),
    run('progressLogs', ProgressLog.deleteMany({ user: id })),
    run('workoutLogs', WorkoutLog.deleteMany({ user: id })),
    run('customExercises', CustomExercise.deleteMany({ user: id })),
    run('mealLogs', MealLog.deleteMany({ userId: id })),
    run('nutritionLogs', NutritionLog.deleteMany({ user: id })),
    run('notifications', Notification.deleteMany({ user: id })),
    run('aiChats', AIChat.deleteMany({ userId: id })),
    run('reportsFiled', Report.deleteMany({ reporter: id })),
    run('bookings', SlotBooking.deleteMany({ $or: [{ clientId: id }, { trainerId: id }] })),
    run('slots', AvailabilitySlot.deleteMany({ trainerId: id }))
  ])

  if (['trainer', 'wellness_coach'].includes(user.role)) {
    const trainer = await Trainer.findOne({ userId: id }).select('_id').lean()
    if (trainer) {
      await run('clientsUnassigned', User.updateMany({ assignedTrainer: trainer._id }, { $unset: { assignedTrainer: 1 } }))
      await run('reportsAbout', Report.deleteMany({ reportedTrainer: trainer._id }))
      await run('trainerProfile', Trainer.deleteOne({ _id: trainer._id }))
    }
  }
  // Remove this client's review from any coach and recompute that coach's rating.
  const reviewed = await Trainer.find({ 'reviews.client': id }).select('_id').lean()
  for (const t of reviewed) {
    const doc = await Trainer.findById(t._id)
    doc.reviews = doc.reviews.filter(r => String(r.client) !== String(id))
    doc.reviewCount = doc.reviews.length
    doc.rating = doc.reviewCount ? Math.round((doc.reviews.reduce((s, r) => s + r.rating, 0) / doc.reviewCount) * 10) / 10 : 0
    await doc.save()
  }

  await User.deleteOne({ _id: id })
  return counts
}

import mongoose from 'mongoose'
import Plan from '../plans/plan.model.js'
import Workout from './workout.model.js'
import Diet from '../plans/diet.model.js'
import User from '../users/user.model.js'
import { isClientOf } from '../../shared/security/relationships.js'
import { forbidden, notFound } from '../../shared/http/errors.js'

const T = mongoose.trusted
const key = (s) => String(s || '').trim().toLowerCase()

/** Keeps a client's completion ticks when the coach edits a day: matched by _id, then by name. */
const mergeItems = (incoming, existing) => incoming.map(item => {
  const prev = (item._id && existing.find(e => String(e._id) === String(item._id))) || existing.find(e => key(e.name) === key(item.name))
  return { ...item, ...(prev ? { _id: prev._id, isCompleted: prev.isCompleted } : { isCompleted: false }) }
})

const syncDays = async (Model, field, plan, days) => {
  const existing = await Model.find({ planId: plan._id }).lean()
  const keep = new Set()
  for (const day of days) {
    const prev = existing.find(e => e.dayNumber === day.dayNumber)
    const items = mergeItems(day[field] || [], prev?.[field] || [])
    const isCompleted = items.length > 0 && items.every(i => i.isCompleted)
    if (prev) {
      await Model.updateOne({ _id: prev._id }, { $set: { title: day.title, [field]: items, isCompleted } })
      keep.add(String(prev._id))
    } else {
      const created = await Model.create({ planId: plan._id, clientId: plan.clientId, title: day.title, dayNumber: day.dayNumber, [field]: items, isCompleted: false })
      keep.add(String(created._id))
    }
  }
  const remove = existing.filter(e => !keep.has(String(e._id))).map(e => e._id)
  if (remove.length) await Model.deleteMany({ _id: T({ $in: remove }) })
}

const loadPlanForCoach = async (req, planId) => {
  const plan = await Plan.findOne({ _id: planId, trainerId: req.user._id })
  if (!plan) throw notFound('Plan not found')
  if (!(await isClientOf(req.trainer, plan.clientId))) throw forbidden('This client is no longer assigned to you')
  return plan
}

// ── Coach ────────────────────────────────────────────────────────────────

/** POST /api/workouts/plan — new plan for one of the coach's own clients. */
export const createPlan = async (req, res) => {
  const { clientId, title, description, type, startDate, endDate, nutritionTargets, workouts = [], diets = [] } = req.body
  const client = await isClientOf(req.trainer, clientId)
  if (!client) throw forbidden('You can only create plans for your own clients')

  const plan = await Plan.create({ trainerId: req.user._id, clientId, title, description, type, startDate, endDate, nutritionTargets, isActive: true })
  try {
    await syncDays(Workout, 'exercises', plan, workouts)
    await syncDays(Diet, 'meals', plan, diets)
  } catch (err) {
    await Promise.all([Plan.deleteOne({ _id: plan._id }), Workout.deleteMany({ planId: plan._id }), Diet.deleteMany({ planId: plan._id })])
    throw err
  }
  // Only now that the new plan exists is the old one retired.
  await Plan.updateMany({ clientId, isActive: true, _id: T({ $ne: plan._id }) }, { $set: { isActive: false } })
  res.status(201).json({ success: true, message: 'Plan created', planId: plan._id })
}

/** PUT /api/workouts/plan/:planId — edits in place; the client's progress is kept. */
export const updatePlan = async (req, res) => {
  const plan = await loadPlanForCoach(req, req.params.planId)
  const { title, description, type, startDate, endDate, nutritionTargets, workouts, diets } = req.body
  Object.assign(plan, Object.fromEntries(Object.entries({ title, description, type, startDate, endDate, nutritionTargets }).filter(([, v]) => v !== undefined)))
  await plan.save()
  if (workouts) await syncDays(Workout, 'exercises', plan, workouts)
  if (diets) await syncDays(Diet, 'meals', plan, diets)
  res.json({ success: true, message: 'Plan updated', planId: plan._id })
}

/** GET /api/workouts/plan/by-id/:planId — for the plan builder. */
export const getPlanById = async (req, res) => {
  const plan = await loadPlanForCoach(req, req.params.planId)
  const [client, workouts, diets] = await Promise.all([
    User.findById(plan.clientId).select('name avatar bodyMetrics').lean(),
    Workout.find({ planId: plan._id }).sort({ dayNumber: 1 }).lean(),
    Diet.find({ planId: plan._id }).sort({ dayNumber: 1 }).lean()
  ])
  res.json({ success: true, data: { plan, client, workouts, diets } })
}

/** GET /api/workouts/plan/:clientId — the active plan of one of the coach's clients. */
export const getClientPlan = async (req, res) => {
  const client = await isClientOf(req.trainer, req.params.clientId)
  if (!client) throw forbidden('This client is not assigned to you')
  const plan = await Plan.findOne({ clientId: client._id, isActive: true }).sort({ createdAt: -1 }).lean()
  const base = { client: { _id: client._id, name: client.name, avatar: client.avatar, bodyMetrics: client.bodyMetrics } }
  if (!plan) return res.json({ success: true, data: null, ...base })
  const [workouts, diets] = await Promise.all([
    Workout.find({ planId: plan._id }).sort({ dayNumber: 1 }).lean(),
    Diet.find({ planId: plan._id }).sort({ dayNumber: 1 }).lean()
  ])
  res.json({ success: true, data: { plan, workouts, diets }, ...base })
}

const assignedPlans = (types) => async (req, res) => {
  const plans = await Plan.find({ trainerId: req.user._id, type: T({ $in: types }) })
    .populate('clientId', 'name avatar')
    .sort({ createdAt: -1 })
    .limit(500)
    .lean()
  res.json({ success: true, plans })
}
export const getTrainerAssignedPlans = assignedPlans(['workout', 'hybrid'])
export const getTrainerAssignedDietPlans = assignedPlans(['diet', 'hybrid'])

// ── Client ───────────────────────────────────────────────────────────────

export const getTodaysWorkout = async (req, res) => {
  const plan = await Plan.findOne({ clientId: req.user._id, isActive: true }).sort({ createdAt: -1 })
  if (!plan) return res.json({ success: true, data: null, diet: null, plan: null })
  const workout = await Workout.findOne({ planId: plan._id, isCompleted: false }).sort({ dayNumber: 1 })
  const diet = workout ? await Diet.findOne({ planId: plan._id, dayNumber: workout.dayNumber }) : await Diet.findOne({ planId: plan._id, isCompleted: false }).sort({ dayNumber: 1 })
  res.json({ success: true, data: workout, diet, plan })
}

export const getFullPlan = async (req, res) => {
  const plan = await Plan.findOne({ clientId: req.user._id, isActive: true }).sort({ createdAt: -1 }).lean()
  if (!plan) return res.json({ success: true, plan: null, workouts: [], diets: [] })
  const [workouts, diets] = await Promise.all([
    Workout.find({ planId: plan._id }).sort({ dayNumber: 1 }).lean(),
    Diet.find({ planId: plan._id }).sort({ dayNumber: 1 }).lean()
  ])
  res.json({ success: true, plan, workouts, diets })
}

export const toggleExerciseStatus = async (req, res) => {
  const workout = await Workout.findOne({ _id: req.body.workoutId, clientId: req.user._id })
  if (!workout) throw notFound('Workout not found')
  const exercise = workout.exercises.id(req.body.exerciseId)
  if (!exercise) throw notFound('Exercise not found')
  exercise.isCompleted = !exercise.isCompleted
  workout.isCompleted = workout.exercises.every(ex => ex.isCompleted)
  await workout.save()
  res.json({ success: true, data: workout })
}

export const toggleMealStatus = async (req, res) => {
  const diet = await Diet.findOne({ _id: req.body.dietId, clientId: req.user._id })
  if (!diet) throw notFound('Diet day not found')
  const meal = diet.meals.id(req.body.mealId)
  if (!meal) throw notFound('Meal not found')
  meal.isCompleted = !meal.isCompleted
  diet.isCompleted = diet.meals.every(m => m.isCompleted)
  await diet.save()
  res.json({ success: true, data: diet })
}

/** POST /api/workouts/custom-day — a client adds their own workout day. */
export const addClientCustomWorkoutDay = async (req, res) => {
  const { title, dayNumber, exercises } = req.body
  let plan = await Plan.findOne({ clientId: req.user._id, isActive: true }).sort({ createdAt: -1 })
  if (!plan) {
    plan = await Plan.create({ clientId: req.user._id, title: 'My training', description: 'Self-directed plan', type: 'custom', startDate: new Date(), isActive: true })
  }
  const count = await Workout.countDocuments({ planId: plan._id })
  if (count >= 60) throw forbidden('This plan already has the maximum number of days')
  const workout = await Workout.create({
    planId: plan._id,
    clientId: req.user._id,
    title,
    dayNumber: dayNumber || count + 1,
    exercises: exercises.map(ex => ({ name: ex.name, sets: ex.sets, weight: ex.weight || '', isCompleted: false }))
  })
  res.status(201).json({ success: true, workout })
}

import express from 'express'
import {
  createPlan, updatePlan, getPlanById, getTrainerAssignedPlans, getTrainerAssignedDietPlans, getTodaysWorkout,
  toggleExerciseStatus, toggleMealStatus, getFullPlan, getClientPlan, addClientCustomWorkoutDay
} from './workout.controller.js'
import { protect, restrictTo, requireApprovedTrainer } from '../../middleware/authenticate.js'
import { validate, z, objectId, text } from '../../middleware/validate.js'
import { writeLimiter } from '../../middleware/rateLimits.js'

const router = express.Router()
router.use(protect)

const coach = [restrictTo('trainer', 'wellness_coach'), requireApprovedTrainer]
const client = restrictTo('user')

const num = (max) => z.coerce.number().min(0).max(max)
const exercise = z.object({
  _id: objectId.optional(),
  name: text(80, 1),
  sets: z.union([text(40, 1), z.coerce.number().int().min(1).max(20).transform(String)]),
  weight: text(40).optional()
})
const meal = z.object({
  _id: objectId.optional(),
  name: text(60, 1),
  foods: text(500, 1),
  calories: num(5000).default(0),
  protein: num(500).default(0),
  carbs: num(1000).default(0),
  fat: num(500).default(0)
})
const day = (itemsKey, item) => z.object({
  title: text(80, 1),
  dayNumber: z.coerce.number().int().min(1).max(90),
  [itemsKey]: z.array(item).max(30).default([])
})
const uniqueDays = (days) => new Set(days.map(d => d.dayNumber)).size === days.length

const planFields = {
  title: text(120, 2),
  description: text(2000).optional(),
  type: z.preprocess(v => (typeof v === 'string' ? v.toLowerCase() : v), z.enum(['workout', 'diet', 'hybrid'])),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
  nutritionTargets: z.object({ calories: num(10000).optional(), protein: num(1000).optional(), carbs: num(2000).optional(), fat: num(1000).optional() }).optional(),
  workouts: z.array(day('exercises', exercise)).max(90).refine(uniqueDays, 'Each day number can appear once').optional(),
  diets: z.array(day('meals', meal)).max(90).refine(uniqueDays, 'Each day number can appear once').optional()
}

router.post('/plan', ...coach, writeLimiter, validate({ body: z.object({ clientId: objectId, ...planFields }) }), createPlan)
router.put('/plan/:planId', ...coach, writeLimiter, validate({ params: z.object({ planId: objectId }), body: z.object(planFields).partial().extend({ endDate: z.coerce.date().nullable().optional(), nutritionTargets: planFields.nutritionTargets.unwrap().nullable().optional() }) }), updatePlan)
router.get('/plan/by-id/:planId', ...coach, validate({ params: z.object({ planId: objectId }) }), getPlanById)
router.get('/plan/:clientId', ...coach, validate({ params: z.object({ clientId: objectId }) }), getClientPlan)
router.get('/my-assigned-plans', ...coach, getTrainerAssignedPlans)
router.get('/my-assigned-diet-plans', ...coach, getTrainerAssignedDietPlans)

router.post('/custom-day', client, writeLimiter, validate({
  body: z.object({ title: text(80, 1), dayNumber: z.coerce.number().int().min(1).max(90).optional(), exercises: z.array(exercise).min(1).max(30) })
}), addClientCustomWorkoutDay)
router.get('/today', client, getTodaysWorkout)
router.patch('/toggle-exercise', client, validate({ body: z.object({ workoutId: objectId, exerciseId: objectId }) }), toggleExerciseStatus)
router.patch('/toggle-meal', client, validate({ body: z.object({ dietId: objectId, mealId: objectId }) }), toggleMealStatus)
router.get('/my-plan', client, getFullPlan)

export default router

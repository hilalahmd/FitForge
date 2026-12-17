import express from 'express'
import { generateFreeDietPlan, analyzeFoodImage, logMeal, getMealHistory, getQuota } from './foodai.controller.js'
import { protect, restrictTo } from '../../middleware/authenticate.js'
import { requireFeature } from '../../shared/security/plans.js'
import { validate, z, objectId, text, isoDate } from '../../middleware/validate.js'
import { aiLimiter, writeLimiter } from '../../middleware/rateLimits.js'

const router = express.Router()
router.use(protect, restrictTo('user'))

const n = (min, max) => z.coerce.number().min(min).max(max)

// Free diet plan generator: available to every client, with a monthly allowance.
router.post('/generate-diet', aiLimiter, validate({
  body: z.object({
    gender: z.enum(['Male', 'Female', 'Other']),
    age: n(13, 100),
    height: n(100, 250),
    weight: n(25, 300),
    country: text(50, 2),
    goal: z.enum(['gain', 'loss', 'maintain']),
    dietPref: text(40, 2),
    measurements: z.object({ neck: n(20, 70).optional(), waist: n(40, 200).optional(), navel: n(40, 200).optional(), arm: n(15, 70).optional(), wrist: n(10, 30).optional(), hip: n(50, 200).optional(), thigh: n(25, 110).optional() }).partial().optional()
  })
}), generateFreeDietPlan)

router.get('/quota', getQuota)

// Food AI (photo analysis and meal log): paid plans.
router.post('/analyze-image', requireFeature('food_ai'), aiLimiter, validate({ body: z.object({ imageBase64: z.string().max(6 * 1024 * 1024) }) }), analyzeFoodImage)
router.post('/log', requireFeature('food_ai'), writeLimiter, validate({
  body: z.object({
    name: text(100, 1),
    calories: n(0, 5000),
    macros: z.object({ protein: n(0, 500), carbs: n(0, 1000), fat: n(0, 500) }),
    scanId: objectId.optional(),
    mealSlot: z.enum(['Breakfast', 'Lunch', 'Dinner', 'Snacks']).optional()
  })
}), logMeal)
router.get('/history', requireFeature('food_ai'), validate({ query: z.object({ date: isoDate.optional() }) }), getMealHistory)

export default router

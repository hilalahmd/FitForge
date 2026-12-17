import express from 'express'
import rateLimit from 'express-rate-limit'
import { 
  generateFreeDietPlan, 
  analyzeFoodImage, 
  logMeal,
  getMealHistory 
} from './foodai.controller.js'
import { protect } from '../../middleware/authenticate.js'

const router = express.Router()

// SEC-04 FIX: Rate-limit expensive AI & Cloudinary calls to prevent
// quota exhaustion and abuse (15 requests per 15 min per IP)
const foodAiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: { success: false, message: 'Too many food AI requests. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
})

router.post('/generate-diet', protect, foodAiLimiter, generateFreeDietPlan)
router.post('/analyze-image', protect, foodAiLimiter, analyzeFoodImage)

// Meal Logging routes (no heavy AI cost, standard rate limit is sufficient)
router.post('/log', protect, logMeal)
router.get('/history', protect, getMealHistory)

export default router

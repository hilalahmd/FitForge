import express from 'express'
import rateLimit from 'express-rate-limit'
import { protect } from '../../middleware/authenticate.js'
import { analyzeTransformation, generateTransformationImage } from './transformation.controller.js'

const router = express.Router()

// Rate limiter: max 10 transformation AI requests per 15 minutes per IP/user
const transformationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, message: 'Too many transformation requests. Please wait a few minutes before trying again.' },
  standardHeaders: true,
  legacyHeaders: false,
})

// Route: POST /api/transformation/analyze
router.post('/analyze', protect, transformationLimiter, analyzeTransformation)

// Route: POST /api/transformation/generate-image
router.post('/generate-image', protect, transformationLimiter, generateTransformationImage)

export default router

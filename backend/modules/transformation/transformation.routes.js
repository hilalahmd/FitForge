import express from 'express'
import { protect, restrictTo } from '../../middleware/authenticate.js'
import { validate, z, objectId } from '../../middleware/validate.js'
import { aiLimiter } from '../../middleware/rateLimits.js'
import { analyzeTransformation, generateTransformationImage, TIMELINES } from './transformation.controller.js'

const router = express.Router()
router.use(protect, restrictTo('user'), aiLimiter)

const image = z.string().max(9 * 1024 * 1024)

// The client must confirm the consent notice; the photo is analysed and then discarded.
router.post('/analyze', validate({
  body: z.object({
    image,
    goal: z.enum(['Lose Fat', 'Build Muscle', 'Both']),
    consent: z.literal(true, { message: 'Please confirm you agree to the photo being analysed' })
  })
}), analyzeTransformation)

router.post('/generate-image', validate({
  body: z.object({ runId: objectId, timeline: z.enum(Object.keys(TIMELINES)), image })
}), generateTransformationImage)

export default router

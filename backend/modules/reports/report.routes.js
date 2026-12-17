import express from 'express'
import { protect, restrictTo } from '../../middleware/authenticate.js'
import { validate, z, idParam, objectId, text } from '../../middleware/validate.js'
import { reportLimiter } from '../../middleware/rateLimits.js'
import { createReport, getAllReports, resolveReport } from './report.controller.js'

const router = express.Router()
router.use(protect)

const REASONS = ['Unprofessional behavior', 'Inappropriate language or content', 'Not responding or late', 'Spam or advertising', 'Other']

router.post('/', restrictTo('user'), reportLimiter, validate({
  body: z.object({ reportedTrainer: objectId, reason: z.enum(REASONS), details: text(2000, 10) })
}), createReport)
router.get('/', restrictTo('admin', 'manager'), validate({ query: z.object({ status: z.enum(['pending', 'resolved', 'dismissed']).optional() }) }), getAllReports)
router.put('/:id/resolve', restrictTo('admin', 'manager'), validate({
  params: idParam,
  body: z.object({ status: z.enum(['resolved', 'dismissed']).default('resolved'), note: text(1000, 3) })
}), resolveReport)

export default router

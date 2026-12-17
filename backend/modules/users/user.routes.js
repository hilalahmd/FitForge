import express from 'express'
import { getProfile, updateProfile, updateBodyMetrics, logWeight, uploadAvatar, getUserById, updateNotificationPrefs } from './user.controller.js'
import { protect, restrictTo } from '../../middleware/authenticate.js'
import { upload, checkFileTypes, IMAGE_TYPES } from '../../middleware/upload.js'
import { validate, z, idParam, text, timeZone } from '../../middleware/validate.js'
import { uploadLimiter, writeLimiter } from '../../middleware/rateLimits.js'

const router = express.Router()
router.use(protect)

// Profile endpoints belong to accounts in the User collection (clients, coaches, admins).
const userAccount = restrictTo('user', 'trainer', 'wellness_coach', 'admin')
const n = (min, max) => z.coerce.number().min(min).max(max).nullable().optional()

router.get('/profile', userAccount, getProfile)
router.put('/profile', userAccount, writeLimiter, validate({
  body: z.object({
    name: text(60, 2).optional(),
    bio: text(500).optional(),
    preferredLanguage: text(30).optional(),
    languagesSpoken: z.array(text(30, 1)).max(10).optional(),
    country: text(60).optional(),
    timezone: timeZone.optional()
  })
}), updateProfile)

router.put('/notification-prefs', userAccount, validate({
  body: z.object({ push: z.boolean().optional(), email: z.boolean().optional(), sessionReminders: z.boolean().optional(), messages: z.boolean().optional() })
}), updateNotificationPrefs)

router.put('/body-metrics', userAccount, writeLimiter, validate({
  body: z.object({
    bodyMetrics: z.object({
      height: n(50, 260), weight: n(20, 400), goalWeight: n(20, 400), age: n(13, 110), calorieTarget: n(800, 8000),
      gender: z.preprocess(v => (typeof v === 'string' ? v.toLowerCase() : v), z.enum(['male', 'female', 'other']).nullable().optional()),
      activityLevel: text(40).nullable().optional(),
      goal: text(60).nullable().optional()
    }).optional(),
    measurements: z.object({ neck: n(10, 100), waist: n(30, 250), navel: n(30, 250), arm: n(10, 100), wrist: n(5, 40), hip: n(30, 250), thigh: n(20, 150) }).optional()
  })
}), updateBodyMetrics)

router.post('/weight', userAccount, writeLimiter, validate({ body: z.object({ weight: z.coerce.number().min(20).max(400) }) }), logWeight)
router.post('/avatar', userAccount, uploadLimiter, upload.single('avatar'), checkFileTypes({ avatar: IMAGE_TYPES }), uploadAvatar)
router.get('/:id', validate({ params: idParam }), getUserById)

export default router

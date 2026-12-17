import express from 'express'
import {
  getTrainers, getTrainerById, completeTrainerRegistration, updateTrainerProfile, getMyTrainerProfile,
  getMyClients, resubmitTrainerRegistration, getTrainerDashboardStats, getUnreadMessages, getTrainerEarnings, addReview
} from './trainer.controller.js'
import { protect, restrictTo, requireApprovedTrainer } from '../../middleware/authenticate.js'
import { upload, checkFileTypes, IMAGE_TYPES, DOCUMENT_TYPES } from '../../middleware/upload.js'
import { validate, z, idParam, text } from '../../middleware/validate.js'
import { uploadLimiter, reviewLimiter } from '../../middleware/rateLimits.js'

const router = express.Router()

const coachRoles = restrictTo('trainer', 'wellness_coach')
const approvedCoach = [protect, coachRoles, requireApprovedTrainer]

// FormData sends arrays as "a, b" or repeated fields; both are accepted.
const list = (maxItems, maxLen) => z.preprocess(
  v => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : v),
  z.array(z.string().trim().min(1).max(maxLen)).max(maxItems)
).transform(a => [...new Set(a.filter(Boolean))])
const price = z.coerce.number().int('Use a whole number').min(0).max(100000)

const profileFields = {
  bio: text(1500).optional(),
  specialties: list(12, 40).optional(),
  languagesSpoken: list(10, 30).optional(),
  experience: z.coerce.number().int().min(0).max(60).optional(),
  wellnessPrice: price.optional(),
  personalPrice: price.optional()
}
const applicationBody = z.object({ ...profileFields, bio: text(1500, 30), specialties: list(12, 40).pipe(z.array(z.string()).min(1, 'Add at least one specialty')) })

const applicationFiles = [
  upload.fields([{ name: 'profilePhoto', maxCount: 1 }, { name: 'certifications', maxCount: 5 }]),
  checkFileTypes({ profilePhoto: IMAGE_TYPES, certifications: DOCUMENT_TYPES })
]

// Public directory (approved coaches, public fields only).
router.get('/', validate({
  query: z.object({
    type: z.enum(['wellness', 'trainer']).optional(),
    tag: text(40).optional(),
    search: text(80).optional(),
    language: text(30).optional(),
    rating: z.coerce.number().min(0).max(5).optional(),
    priceSort: z.enum(['asc', 'desc']).optional(),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(24)
  })
}), getTrainers)

// Own profile and application (any application state).
router.get('/me/profile', protect, coachRoles, getMyTrainerProfile)
router.post('/complete-registration', protect, coachRoles, uploadLimiter, ...applicationFiles, validate({ body: applicationBody }), completeTrainerRegistration)
router.put('/resubmit', protect, coachRoles, uploadLimiter, ...applicationFiles, validate({ body: z.object(profileFields) }), resubmitTrainerRegistration)

// Approved coach workspace.
router.get('/clients', ...approvedCoach, getMyClients)
router.get('/dashboard-stats', ...approvedCoach, getTrainerDashboardStats)
router.get('/unread-messages', ...approvedCoach, getUnreadMessages)
router.get('/earnings', ...approvedCoach, getTrainerEarnings)
router.put('/profile', ...approvedCoach, uploadLimiter, upload.single('profilePhoto'), checkFileTypes({ profilePhoto: IMAGE_TYPES }), validate({ body: z.object(profileFields) }), updateTrainerProfile)

router.get('/:id', validate({ params: idParam }), getTrainerById)
router.post('/:id/review', protect, restrictTo('user'), reviewLimiter, validate({
  params: idParam,
  body: z.object({ rating: z.coerce.number().int().min(1).max(5), comment: text(1000).default('') })
}), addReview)

export default router

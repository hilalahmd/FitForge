import express from 'express'
import { protect } from '../../middleware/authenticate.js'
import { validate, z, idParam } from '../../middleware/validate.js'
import { getMyNotifications, markAllAsRead, markAsRead } from './notification.controller.js'

const router = express.Router()
router.use(protect)

router.get('/', validate({ query: z.object({ limit: z.coerce.number().int().min(1).max(100).default(50) }) }), getMyNotifications)
router.put('/read-all', markAllAsRead)
router.put('/:id/read', validate({ params: idParam }), markAsRead)

export default router

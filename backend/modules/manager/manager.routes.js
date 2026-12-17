import express from 'express'
import { protect, restrictTo, requireReauth } from '../../middleware/authenticate.js'
import { validate, z, idParam, objectId, text, email, password } from '../../middleware/validate.js'
import {
  getAllManagers, createManager, updateManager, deleteManager, getManagerDashboardStats,
  sendNotification, getMonitoredTrainers, getTrainerMonitorDetails
} from './manager.controller.js'

const router = express.Router()
router.use(protect)

const staff = restrictTo('admin', 'manager')
const adminOnly = restrictTo('admin')

router.get('/dashboard', staff, getManagerDashboardStats)
router.post('/notify', staff, validate({ body: z.object({ userId: objectId, title: text(100, 2), body: text(1000, 2) }) }), sendNotification)
router.get('/trainers', staff, getMonitoredTrainers)
router.get('/trainers/:id/monitor', staff, validate({ params: idParam }), getTrainerMonitorDetails)

router.get('/', adminOnly, getAllManagers)
router.post('/', adminOnly, requireReauth, validate({ body: z.object({ name: text(80, 2), email, password }) }), createManager)
router.put('/:id', adminOnly, requireReauth, validate({
  params: idParam,
  body: z.object({ name: text(80, 2).optional(), status: z.enum(['active', 'suspended']).optional(), password: password.optional(), reason: text(500).optional() })
}), updateManager)
router.delete('/:id', adminOnly, requireReauth, validate({ params: idParam, body: z.object({ reason: text(500).optional() }) }), deleteManager)

export default router

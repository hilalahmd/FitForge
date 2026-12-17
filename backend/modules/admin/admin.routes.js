import express from 'express'
import {
  getAllTrainers, approveTrainer, rejectTrainer, suspendTrainer, reinstateTrainer,
  getAdminDashboardStats, getAllUsers, suspendUser, activateUser, deleteUser, getAdminRevenueStats
} from './admin.controller.js'
import { getAuditLogs } from './audit.controller.js'
import { AUDIT_ACTIONS } from './audit.model.js'
import { protect, restrictTo, requireReauth } from '../../middleware/authenticate.js'
import { validate, z, idParam, text, pagination, isoDate } from '../../middleware/validate.js'

const router = express.Router()
router.use(protect)

const staff = restrictTo('admin', 'manager')
const adminOnly = restrictTo('admin')
const reason = z.object({ reason: text(500, 3) })
const optionalReason = z.object({ reason: text(500).optional() })

// Coach applications: admins and managers.
router.get('/trainers', staff, validate({ query: z.object({ status: z.enum(['pending', 'approved', 'rejected', 'suspended']).optional() }) }), getAllTrainers)
router.put('/trainers/:id/approve', staff, validate({ params: idParam }), approveTrainer)
router.put('/trainers/:id/reject', staff, requireReauth, validate({ params: idParam, body: reason }), rejectTrainer)
router.put('/trainers/:id/suspend', staff, requireReauth, validate({ params: idParam, body: reason }), suspendTrainer)
router.put('/trainers/:id/reinstate', staff, validate({ params: idParam, body: optionalReason }), reinstateTrainer)

// Users: admins and managers can list, suspend and reactivate (managers never touch admins).
router.get('/users', staff, validate({
  query: z.object({
    ...pagination,
    search: text(100).optional(),
    role: z.enum(['user', 'trainer', 'wellness_coach', 'admin']).optional(),
    status: z.enum(['active', 'suspended']).optional()
  })
}), getAllUsers)
router.put('/users/:id/suspend', staff, requireReauth, validate({ params: idParam, body: reason }), suspendUser)
router.put('/users/:id/activate', staff, validate({ params: idParam, body: optionalReason }), activateUser)
router.delete('/users/:id', adminOnly, requireReauth, validate({ params: idParam, body: reason }), deleteUser)

// Platform finances and the audit trail: admins only.
router.get('/dashboard', adminOnly, getAdminDashboardStats)
router.get('/revenue', adminOnly, getAdminRevenueStats)
router.get('/audit-logs', adminOnly, validate({
  query: z.object({ ...pagination, limit: z.coerce.number().int().min(1).max(100).default(50), action: z.enum(AUDIT_ACTIONS).optional(), actorRole: z.enum(['admin', 'manager']).optional(), from: isoDate.optional(), to: isoDate.optional() })
}), getAuditLogs)

export default router

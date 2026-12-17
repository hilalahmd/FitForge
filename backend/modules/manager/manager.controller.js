import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import Manager from './manager.model.js'
import User from '../users/user.model.js'
import Report from '../reports/report.model.js'
import Trainer from '../trainers/trainer.model.js'
import AuditLog from '../admin/audit.model.js'
import AvailabilitySlot from '../schedule/availabilitySlot.model.js'
import SlotBooking from '../schedule/slotBooking.model.js'
import { audit } from '../../shared/utils/audit.logger.js'
import { disconnectUser } from '../../socket/index.js'
import { conflict, notFound } from '../../shared/http/errors.js'
import { pushNotification } from '../../shared/services/notify.service.js'

const T = mongoose.trusted
const publicManager = (m) => ({ _id: m._id, name: m.name, email: m.email, role: 'manager', status: m.status, createdAt: m.createdAt, updatedAt: m.updatedAt })

// ── Manager accounts (admin) ─────────────────────────────────────────────

export const getAllManagers = async (req, res) => {
  const managers = await Manager.find({}).sort({ createdAt: -1 }).lean()
  res.json({ success: true, data: managers.map(publicManager) })
}

export const createManager = async (req, res) => {
  const { name, email, password } = req.body
  if (await Manager.exists({ email }) || await User.exists({ email })) throw conflict('An account with this email already exists')
  const manager = await Manager.create({ name, email, password: await bcrypt.hash(password, 12), status: 'active' })
  await audit(req, 'CREATE_MANAGER', { model: 'Manager', id: manager._id, label: email }, `Created manager ${name} <${email}>`)
  res.status(201).json({ success: true, message: 'Manager created', manager: publicManager(manager) })
}

/** PUT /api/managers/:id — { name?, status? } */
export const updateManager = async (req, res) => {
  const manager = await Manager.findById(req.params.id)
  if (!manager) throw notFound('Manager not found')
  const changes = []
  if (req.body.name && req.body.name !== manager.name) { changes.push(`name "${manager.name}" -> "${req.body.name}"`); manager.name = req.body.name }
  let action = 'UPDATE_MANAGER'
  if (req.body.status && req.body.status !== manager.status) {
    changes.push(`status ${manager.status} -> ${req.body.status}`)
    manager.status = req.body.status
    if (req.body.status === 'suspended') {
      manager.tokenVersion = (manager.tokenVersion || 0) + 1
      action = 'SUSPEND_MANAGER'
    } else {
      action = 'ACTIVATE_MANAGER'
    }
  }
  if (req.body.password) {
    // Admin-set password (managers have no self-service reset). Ends the manager's sessions.
    manager.password = await bcrypt.hash(req.body.password, 12)
    manager.passwordChangedAt = new Date()
    manager.tokenVersion = (manager.tokenVersion || 0) + 1
    manager.loginAttempts = 0
    manager.loginLockUntil = undefined
    changes.push('password reset')
  }
  if (!changes.length) return res.json({ success: true, message: 'Nothing to change', manager: publicManager(manager) })
  await manager.save()
  if (manager.status === 'suspended' || req.body.password) disconnectUser(req.io, manager._id)
  await audit(req, action, { model: 'Manager', id: manager._id, label: manager.email }, `Changed ${changes.join(', ')}${req.body.reason ? `. Reason: ${req.body.reason}` : ''}`)
  res.json({ success: true, message: 'Manager updated', manager: publicManager(manager) })
}

export const deleteManager = async (req, res) => {
  const manager = await Manager.findByIdAndDelete(req.params.id)
  if (!manager) throw notFound('Manager not found')
  disconnectUser(req.io, manager._id)
  await audit(req, 'DELETE_MANAGER', { model: 'Manager', id: manager._id, label: manager.email }, `Deleted manager ${manager.name} <${manager.email}>${req.body.reason ? `. Reason: ${req.body.reason}` : ''}`)
  res.json({ success: true, message: 'Manager deleted' })
}

// ── Manager workspace (admin + manager) ──────────────────────────────────

export const getManagerDashboardStats = async (req, res) => {
  const tenDaysAgo = new Date(Date.now() - 10 * 86400000)
  const [pendingReportsCount, recentReports, inactiveUsers, pending, approved, rejected, suspended] = await Promise.all([
    Report.countDocuments({ status: 'pending' }),
    Report.find({ status: 'pending' })
      .populate('reporter', 'name avatar')
      .populate({ path: 'reportedTrainer', select: 'userId role', populate: { path: 'userId', select: 'name avatar' } })
      .sort({ createdAt: -1 }).limit(5).lean(),
    User.find({ role: 'user', lastActive: T({ $lt: tenDaysAgo }) }).select('name email lastActive status').sort({ lastActive: 1 }).limit(20).lean(),
    Trainer.countDocuments({ status: 'pending' }),
    Trainer.countDocuments({ status: 'approved' }),
    Trainer.countDocuments({ status: 'rejected' }),
    Trainer.countDocuments({ status: 'suspended' })
  ])
  res.json({ success: true, pendingReportsCount, recentReports, inactiveUsers, trainerStats: { pending, approved, rejected, suspended } })
}

/** POST /api/managers/notify — { userId, title, body } in-app notice to a client or coach. */
export const sendNotification = async (req, res) => {
  const { userId, title, body } = req.body
  const user = await User.findOne({ _id: userId, role: T({ $in: ['user', 'trainer', 'wellness_coach'] }) }).select('email').lean()
  if (!user) throw notFound('User not found')
  const notification = await pushNotification({ user: userId, title, message: body, type: 'system' })
  await audit(req, 'NOTIFY_TRAINER', { model: 'User', id: userId, label: user.email }, `Sent notice "${title}"`)
  res.json({ success: true, message: 'Notification sent', notification })
}

/** GET /api/managers/trainers — approved coaches with client counts. */
export const getMonitoredTrainers = async (req, res) => {
  const trainers = await Trainer.find({ status: T({ $in: ['approved', 'suspended'] }) })
    .select('userId role status specialties rating reviewCount experience profilePhoto createdAt approvedAt')
    .populate('userId', 'name email avatar lastActive')
    .lean()
  const counts = await User.aggregate([
    { $match: { assignedTrainer: { $in: trainers.map(t => t._id) }, role: 'user' } },
    { $group: { _id: '$assignedTrainer', count: { $sum: 1 } } }
  ])
  const map = new Map(counts.map(c => [String(c._id), c.count]))
  res.json({ success: true, data: trainers.map(t => ({ ...t, activeClientsCount: map.get(String(t._id)) || 0 })) })
}

/** GET /api/managers/trainers/:id/monitor — activity summary for one coach. */
export const getTrainerMonitorDetails = async (req, res) => {
  const trainer = await Trainer.findById(req.params.id)
    .select('userId role status specialties rating reviewCount experience profilePhoto createdAt approvedAt reason')
    .populate('userId', 'name email avatar lastActive createdAt')
    .lean()
  if (!trainer) throw notFound('Coach not found')
  const coachUserId = trainer.userId?._id

  const [auditLogs, clients, reportsCount, slotStats, bookingStats] = await Promise.all([
    AuditLog.find({ $or: [{ targetId: trainer._id }, { targetId: coachUserId }, { targetUser: coachUserId }] })
      .select('action actorName actorRole details createdAt').sort({ createdAt: -1 }).limit(50).lean(),
    User.countDocuments({ role: 'user', assignedTrainer: trainer._id }),
    Report.countDocuments({ reportedTrainer: trainer._id }),
    AvailabilitySlot.aggregate([{ $match: { trainerId: coachUserId } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    SlotBooking.aggregate([{ $match: { trainerId: coachUserId } }, { $group: { _id: '$status', n: { $sum: 1 } } }])
  ])
  const toObj = (rows) => Object.fromEntries(rows.map(r => [r._id, r.n]))
  const bookings = toObj(bookingStats)
  const answered = (bookings.accepted || 0) + (bookings.rejected || 0)

  res.json({
    success: true,
    trainer,
    auditLogs,
    stats: {
      activeClients: clients,
      reports: reportsCount,
      slots: toObj(slotStats),
      bookings,
      acceptanceRate: answered ? Math.round(((bookings.accepted || 0) / answered) * 100) : null
    }
  })
}

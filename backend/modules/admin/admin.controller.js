import mongoose from 'mongoose'
import Trainer from '../trainers/trainer.model.js'
import User from '../users/user.model.js'
import Payment from '../payment/payment.model.js'
import Payout from '../payouts/payout.model.js'
import { audit } from '../../shared/utils/audit.logger.js'
import { escapeRegex } from '../../utils/escapeRegex.js'
import { deleteUserData } from '../users/user.cleanup.js'
import { disconnectUser } from '../../socket/index.js'
import { pushNotification } from '../../shared/services/notify.service.js'
import { effectiveTier } from '../../shared/security/plans.js'
import { badRequest, forbidden, notFound, conflict } from '../../shared/http/errors.js'

const T = mongoose.trusted

/** Fields an admin or manager may see about an account. Never secrets. */
const USER_FIELDS = 'name email role status avatar subscriptionTier subscriptionExpiresAt assignedTrainer isVerified lastActive createdAt authProvider'

const notify = (userId, title, message, link) => pushNotification({ user: userId, title, message, type: 'system', link })

// ── Coach applications ───────────────────────────────────────────────────

/** GET /api/admin/trainers?status= */
export const getAllTrainers = async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {}
  const trainers = await Trainer.find(filter)
    .select('-earnings -reviews')
    .populate('userId', 'name email avatar status')
    .sort({ createdAt: -1 })
    .limit(500)
    .lean()
  res.json({ success: true, data: trainers })
}

/** Moves a coach from one of `from` to `to` atomically; returns the updated doc or throws. */
const transition = async (id, from, set, alreadyMsg) => {
  const trainer = await Trainer.findOneAndUpdate({ _id: id, status: T({ $in: from }) }, { $set: set }, { returnDocument: 'after' }).populate('userId', 'name email')
  if (!trainer) throw (await Trainer.exists({ _id: id })) ? conflict(alreadyMsg) : notFound('Coach not found')
  return trainer
}

export const approveTrainer = async (req, res) => {
  const trainer = await transition(req.params.id, ['pending', 'rejected'], {
    status: 'approved', approvedBy: req.user._id, approvedAt: new Date(), reviewedBy: req.user._id, reviewedAt: new Date(),
    rejectionReason: '', subscriptionExpiresAt: new Date(Date.now() + 30 * 86400000) // 30-day free platform trial
  }, 'This application is not waiting for review')
  await audit(req, 'APPROVE_TRAINER', { model: 'Trainer', id: trainer._id, label: trainer.userId?.email }, 'Approved coach application')
  await notify(trainer.userId?._id, 'Application approved', 'Your coach application was approved. Welcome to FitForge!', '/trainer/dashboard')
  res.json({ success: true, message: 'Coach approved', trainer })
}

export const rejectTrainer = async (req, res) => {
  const { reason } = req.body
  const trainer = await transition(req.params.id, ['pending'], {
    status: 'rejected', rejectionReason: reason, reviewedBy: req.user._id, reviewedAt: new Date()
  }, 'Only pending applications can be rejected')
  await audit(req, 'REJECT_TRAINER', { model: 'Trainer', id: trainer._id, label: trainer.userId?.email }, `Rejected application. Reason: ${reason}`)
  await notify(trainer.userId?._id, 'Application needs changes', `Your coach application was not approved: ${reason}. You can update it and resubmit.`, '/auth/trainer-resubmit')
  res.json({ success: true, message: 'Application rejected', trainer })
}

export const suspendTrainer = async (req, res) => {
  const { reason } = req.body
  const trainer = await transition(req.params.id, ['approved'], {
    status: 'suspended', reason, suspendedBy: req.user._id, suspendedAt: new Date()
  }, 'Only approved coaches can be suspended')
  // End every session of the coach's account (login is refused while suspended).
  await User.updateOne({ _id: trainer.userId?._id }, { $inc: { tokenVersion: 1 } })
  disconnectUser(req.io, trainer.userId?._id)
  await audit(req, 'SUSPEND_TRAINER', { model: 'Trainer', id: trainer._id, label: trainer.userId?.email }, `Suspended coach. Reason: ${reason}`)
  res.json({ success: true, message: 'Coach suspended', trainer })
}

export const reinstateTrainer = async (req, res) => {
  const trainer = await transition(req.params.id, ['suspended'], { status: 'approved', reason: '' }, 'Only suspended coaches can be reinstated')
  await audit(req, 'REINSTATE_TRAINER', { model: 'Trainer', id: trainer._id, label: trainer.userId?.email }, req.body.reason ? `Reinstated coach. Note: ${req.body.reason}` : 'Reinstated coach')
  await notify(trainer.userId?._id, 'Account reinstated', 'Your coach account is active again.', '/trainer/dashboard')
  res.json({ success: true, message: 'Coach reinstated', trainer })
}

// ── Dashboard and revenue (admin) ────────────────────────────────────────

const revenueExpr = {
  $cond: [{ $eq: ['$planTier', 'platform_subscription'] }, '$amount', { $ifNull: ['$platformFee', { $multiply: ['$amount', 0.05] }] }]
}

export const getAdminDashboardStats = async (req, res) => {
  const startOfMonth = new Date()
  startOfMonth.setUTCDate(1)
  startOfMonth.setUTCHours(0, 0, 0, 0)

  const [totalUsers, activeTrainers, pendingTrainers, pendingPayouts, [rev], recentRegistrations] = await Promise.all([
    User.countDocuments({ role: 'user' }),
    Trainer.countDocuments({ status: 'approved' }),
    Trainer.countDocuments({ status: 'pending' }),
    Payout.countDocuments({ status: 'pending' }),
    Payment.aggregate([
      { $match: { status: 'successful', createdAt: { $gte: startOfMonth } } },
      { $group: {
        _id: null,
        monthlyRevenue: { $sum: revenueExpr },
        subscriptionRevenue: { $sum: { $cond: [{ $eq: ['$planTier', 'platform_subscription'] }, '$amount', 0] } },
        commissionRevenue: { $sum: { $cond: [{ $eq: ['$planTier', 'platform_subscription'] }, 0, revenueExpr] } },
        grossVolume: { $sum: '$amount' }
      } }
    ]),
    User.find({ role: T({ $ne: 'admin' }) }).sort({ createdAt: -1 }).limit(5).select('name role createdAt status').lean()
  ])

  res.json({
    success: true,
    totalUsers, activeTrainers, pendingTrainers, pendingPayouts,
    monthlyRevenue: rev?.monthlyRevenue || 0,
    subscriptionRevenue: rev?.subscriptionRevenue || 0,
    commissionRevenue: rev?.commissionRevenue || 0,
    grossVolume: rev?.grossVolume || 0,
    recentRegistrations
  })
}

export const getAdminRevenueStats = async (req, res) => {
  const [totals] = await Payment.aggregate([
    { $match: { status: 'successful' } },
    { $group: {
      _id: null,
      grossRevenue: { $sum: '$amount' },
      platformCommission: { $sum: revenueExpr },
      trainerPayouts: { $sum: { $cond: [{ $eq: ['$planTier', 'platform_subscription'] }, 0, { $subtract: ['$amount', { $ifNull: ['$platformFee', { $multiply: ['$amount', 0.05] }] }] }] } }
    } }
  ])
  const monthly = await Payment.aggregate([
    { $match: { status: 'successful' } },
    { $group: {
      _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } },
      sub: { $sum: { $cond: [{ $eq: ['$planTier', 'platform_subscription'] }, 1, 0] } },
      wRev: { $sum: { $cond: [{ $eq: ['$planTier', 'wellness'] }, '$amount', 0] } },
      ptRev: { $sum: { $cond: [{ $eq: ['$planTier', 'personal_training'] }, '$amount', 0] } },
      total: { $sum: '$amount' },
      comm: { $sum: revenueExpr }
    } },
    { $sort: { '_id.y': -1, '_id.m': -1 } },
    { $limit: 24 }
  ])
  const transactions = await Payment.find({ status: 'successful' })
    .select('user trainer planTier amount platformFee createdAt')
    .populate('user', 'name avatar')
    .populate({ path: 'trainer', select: 'userId', populate: { path: 'userId', select: 'name avatar' } })
    .sort({ createdAt: -1 })
    .limit(200)
    .lean()

  res.json({
    success: true,
    stats: {
      grossRevenue: totals?.grossRevenue || 0,
      platformCommission: totals?.platformCommission || 0,
      trainerPayouts: totals?.trainerPayouts || 0,
      netRevenue: totals?.platformCommission || 0
    },
    reports: monthly.map(m => ({
      month: new Date(Date.UTC(m._id.y, m._id.m - 1, 1)).toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
      sub: m.sub, wRev: m.wRev, ptRev: m.ptRev, total: m.total, comm: m.comm, net: m.comm
    })),
    transactions
  })
}

// ── Users ────────────────────────────────────────────────────────────────

/** GET /api/admin/users?page&limit&search&role&status */
export const getAllUsers = async (req, res) => {
  const { page, limit, search, role, status } = req.query
  const filter = { role: role ? role : T({ $ne: 'admin' }) }
  if (req.user.role === 'manager' && role === 'admin') filter.role = '__none__'
  if (status) filter.status = status
  if (search) {
    const rx = escapeRegex(search)
    filter.$or = [{ name: T({ $regex: rx, $options: 'i' }) }, { email: T({ $regex: rx, $options: 'i' }) }]
  }
  const [users, totalRecords] = await Promise.all([
    User.find(filter).select(USER_FIELDS).populate('assignedTrainer', 'name').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    User.countDocuments(filter)
  ])
  for (const u of users) u.activeTier = effectiveTier(u)
  res.json({ success: true, data: users, pagination: { currentPage: page, totalPages: Math.ceil(totalRecords / limit), totalRecords, limit } })
}

/**
 * Who may change whose account:
 *  - nobody acts on themselves;
 *  - managers act only on clients and coaches;
 *  - the last active admin cannot be suspended or deleted.
 */
const loadTargetFor = async (req, { allowAdminTargets }) => {
  if (String(req.params.id) === String(req.user._id)) throw forbidden('You cannot do this to your own account')
  const target = await User.findById(req.params.id)
  if (!target) throw notFound('User not found')
  if (target.role === 'admin') {
    if (!allowAdminTargets || req.user.role !== 'admin') throw forbidden('Only another admin can change an admin account')
    const otherAdmins = await User.countDocuments({ role: 'admin', status: 'active', _id: T({ $ne: target._id }) })
    if (otherAdmins === 0) throw forbidden('This is the last active admin account')
  }
  return target
}

/** PUT /api/admin/users/:id/suspend — { reason } */
export const suspendUser = async (req, res) => {
  const target = await loadTargetFor(req, { allowAdminTargets: true })
  if (target.status === 'suspended') throw conflict('This account is already suspended')
  target.status = 'suspended'
  target.tokenVersion = (target.tokenVersion || 0) + 1
  await target.save()
  disconnectUser(req.io, target._id)
  await audit(req, 'SUSPEND_USER', { model: 'User', id: target._id, label: target.email }, `Suspended account. Reason: ${req.body.reason}`)
  res.json({ success: true, message: 'Account suspended', user: { _id: target._id, status: target.status } })
}

/** PUT /api/admin/users/:id/activate — { reason? } */
export const activateUser = async (req, res) => {
  const target = await loadTargetFor(req, { allowAdminTargets: true })
  if (target.status === 'active') throw conflict('This account is already active')
  target.status = 'active'
  await target.save()
  await audit(req, 'ACTIVATE_USER', { model: 'User', id: target._id, label: target.email }, req.body.reason ? `Reactivated account. Note: ${req.body.reason}` : 'Reactivated account')
  res.json({ success: true, message: 'Account reactivated', user: { _id: target._id, status: target.status } })
}

/** DELETE /api/admin/users/:id — { reason } admin only; removes the account and its personal data. */
export const deleteUser = async (req, res) => {
  const target = await loadTargetFor(req, { allowAdminTargets: true })
  if (['trainer', 'wellness_coach'].includes(target.role)) {
    const trainer = await Trainer.findOne({ userId: target._id }).select('earnings').lean()
    if (trainer && (await Payout.exists({ trainer: trainer._id, status: 'pending' }))) {
      throw conflict('This coach has a pending payout. Decide it before deleting the account.')
    }
    if (trainer?.earnings?.balance > 0) {
      throw conflict(`This coach still has ₹${trainer.earnings.balance} unpaid. Pay it out before deleting the account.`)
    }
  }
  const summary = await deleteUserData(target)
  disconnectUser(req.io, target._id)
  await audit(req, 'DELETE_USER', { model: 'User', id: target._id, label: target.email }, `Deleted ${target.role} account ${target.email}. Reason: ${req.body.reason}. Removed: ${JSON.stringify(summary)}`)
  res.json({ success: true, message: 'Account deleted', removed: summary })
}

export { badRequest }

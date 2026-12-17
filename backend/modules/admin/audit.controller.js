import mongoose from 'mongoose'
import AuditLog from './audit.model.js'

const T = mongoose.trusted

/** GET /api/admin/audit-logs?page&limit&action&actorRole */
export const getAuditLogs = async (req, res) => {
  const { page, limit, action, actorRole, from, to } = req.query
  const filter = {}
  if (action) filter.action = action
  if (actorRole) filter.actorRole = actorRole
  if (from || to) filter.createdAt = T({ ...(from ? { $gte: new Date(from) } : {}), ...(to ? { $lte: new Date(to + 'T23:59:59.999Z') } : {}) })

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('performedBy', 'name email role')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter)
  ])
  // Prefer the live account name; fall back to the copy taken when the action happened.
  const data = logs.map(l => ({
    _id: l._id,
    action: l.action,
    actor: { _id: l.performedBy?._id || null, name: l.performedBy?.name || l.actorName || 'Deleted account', email: l.performedBy?.email || l.actorEmail || '', role: l.actorRole || l.performedBy?.role || '' },
    target: { model: l.targetModel, id: l.targetId || l.targetUser || null, label: l.targetLabel || '' },
    details: l.details,
    createdAt: l.createdAt
  }))
  res.json({ success: true, data, total, page, pages: Math.ceil(total / limit) })
}

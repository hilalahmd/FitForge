import AuditLog from '../../modules/admin/audit.model.js'

/**
 * Record an admin/manager action.
 *   await audit(req, 'SUSPEND_USER', { model: 'User', id, label: user.email }, 'Reason: ...')
 * Failures are logged, never thrown: an audit hiccup must not undo the action,
 * but it must be visible in the server logs.
 */
export const audit = async (req, action, target = {}, details = '') => {
  try {
    const actor = req.user
    await AuditLog.create({
      action,
      actorModel: actor.kind === 'manager' ? 'Manager' : 'User',
      performedBy: actor._id,
      actorName: actor.name || '',
      actorEmail: actor.email || '',
      actorRole: actor.role || '',
      targetModel: target.model || null,
      targetId: target.id || undefined,
      targetLabel: target.label || '',
      details: String(details || action).slice(0, 1000),
      ip: req.ip || ''
    })
  } catch (error) {
    console.error(`[audit] failed to record ${action}:`, error?.message)
  }
}

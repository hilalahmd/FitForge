import mongoose from 'mongoose'

/**
 * Audit trail of every admin and manager action.
 * Actors live in two collections (User for admins, Manager for managers), so the
 * reference is polymorphic via actorModel. The actor's name, email and role are
 * also copied in, so the log stays readable after an account is deleted.
 */
export const AUDIT_ACTIONS = [
  'SUSPEND_USER', 'ACTIVATE_USER', 'DELETE_USER',
  'APPROVE_TRAINER', 'REJECT_TRAINER', 'SUSPEND_TRAINER', 'REINSTATE_TRAINER',
  'RESOLVE_REPORT', 'DISMISS_REPORT',
  'CREATE_MANAGER', 'UPDATE_MANAGER', 'SUSPEND_MANAGER', 'ACTIVATE_MANAGER', 'DELETE_MANAGER',
  'APPROVE_PAYOUT', 'REJECT_PAYOUT', 'VIEW_BANK_DETAILS',
  'NOTIFY_TRAINER'
]

const auditLogSchema = new mongoose.Schema({
  action: { type: String, required: true, enum: AUDIT_ACTIONS },
  actorModel: { type: String, enum: ['User', 'Manager'], required: true, default: 'User' },
  performedBy: { type: mongoose.Schema.Types.ObjectId, refPath: 'actorModel', required: true },
  actorName: { type: String, default: '' },
  actorEmail: { type: String, default: '' },
  actorRole: { type: String, default: '' },
  targetModel: { type: String, enum: ['User', 'Manager', 'Trainer', 'Payout', 'Report', null], default: null },
  targetId: { type: mongoose.Schema.Types.ObjectId },
  targetLabel: { type: String, default: '' },
  // Kept for old entries written before targetModel/targetId existed.
  targetUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  details: { type: String, required: true, maxlength: 1000 },
  ip: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
})

auditLogSchema.index({ createdAt: -1 })
auditLogSchema.index({ performedBy: 1, createdAt: -1 })
auditLogSchema.index({ action: 1, createdAt: -1 })

export default mongoose.model('AuditLog', auditLogSchema)

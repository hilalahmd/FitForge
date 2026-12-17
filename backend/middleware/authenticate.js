import User from '../modules/users/user.model.js'
import Manager from '../modules/manager/manager.model.js'
import Trainer from '../modules/trainers/trainer.model.js'
import { SESSION_COOKIE, verifySessionToken, hasValidReauth, clearSession } from '../shared/security/session.js'

/**
 * Loads the account a session token belongs to, or null when the token is
 * invalid, revoked (token version changed), or the account is gone, suspended
 * or unverified. Shared by HTTP `protect` and the Socket.IO handshake.
 */
export const loadSessionAccount = async (token) => {
  const payload = verifySessionToken(token)
  if (!payload) return { error: 'invalid' }

  const Model = payload.kind === 'manager' ? Manager : User
  const account = await Model.findById(payload.sub).lean()
  if (!account) return { error: 'gone' }
  if ((account.tokenVersion || 0) !== payload.tv) return { error: 'revoked' }
  if (account.status && account.status !== 'active') return { error: 'suspended' }
  if (payload.kind === 'user' && account.isVerified === false) return { error: 'unverified' }

  account.kind = payload.kind
  if (payload.kind === 'manager') account.role = 'manager'
  return { account }
}

/** protect — requires a valid, current session. */
export const protect = async (req, res, next) => {
  try {
    const { account, error } = await loadSessionAccount(req.cookies?.[SESSION_COOKIE])
    if (!account) {
      if (error === 'suspended') {
        clearSession(res)
        return res.status(403).json({ success: false, code: 'ACCOUNT_SUSPENDED', message: 'Your account has been suspended. Contact support.' })
      }
      if (req.cookies?.[SESSION_COOKIE]) clearSession(res)
      return res.status(401).json({ success: false, code: 'UNAUTHENTICATED', message: 'Please log in to continue' })
    }
    req.user = account
    next()
  } catch (err) {
    next(err)
  }
}

/**
 * requireApprovedTrainer — for trainer-only APIs. The account must be a trainer or
 * wellness coach with an approved, non-suspended Trainer profile, checked on every
 * request (approval can be revoked at any time). Attaches req.trainer.
 */
export const requireApprovedTrainer = async (req, res, next) => {
  try {
    if (!['trainer', 'wellness_coach'].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: 'Coach account required' })
    }
    const trainer = await Trainer.findOne({ userId: req.user._id }).lean()
    if (!trainer) {
      return res.status(403).json({ success: false, code: 'TRAINER_PROFILE_MISSING', message: 'Finish your coach application first' })
    }
    if (trainer.status !== 'approved') {
      return res.status(403).json({ success: false, code: `TRAINER_${trainer.status.toUpperCase()}`, message: trainer.status === 'suspended' ? 'Your coach account is suspended' : 'Your coach account is not approved yet' })
    }
    req.trainer = trainer
    next()
  } catch (err) {
    next(err)
  }
}

/**
 * requireReauth — destructive admin/manager actions need the password entered
 * again within the last 10 minutes (POST /api/auth/reauth).
 */
export const requireReauth = (req, res, next) => {
  if (hasValidReauth(req)) return next()
  return res.status(401).json({ success: false, code: 'REAUTH_REQUIRED', message: 'Please confirm your password to continue' })
}

export { restrictTo } from './authorize.js'

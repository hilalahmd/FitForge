import { paymentRequired } from '../http/errors.js'

/**
 * Server-side plan enforcement. The UI shows the same locks, but this is the gate.
 *
 * Feature matrix (clients, role "user"):
 *   free               free diet plan generator (monthly limit), workout logger, progress
 *   wellness           + coach chat, Food AI, AI assistant
 *   personal_training  + everything in wellness, session booking and live video
 * Coaches, managers and admins are not gated by client plans.
 */

export const PLAN_FEATURES = {
  coach_chat: ['wellness', 'personal_training'],
  food_ai: ['wellness', 'personal_training'],
  ai_assistant: ['wellness', 'personal_training'],
  live_sessions: ['personal_training']
}

export const SUBSCRIPTION_DAYS = 30

/**
 * The tier a client can use right now. A paid tier whose expiry date has passed is 'free'.
 * Accounts that paid before expiry dates existed have no date: they keep access until
 * scripts/migrate-subscription-expiry.js gives them one.
 */
export const effectiveTier = (user, now = new Date()) => {
  const tier = user?.subscriptionTier || 'free'
  if (tier === 'free') return 'free'
  if (user.subscriptionExpiresAt && new Date(user.subscriptionExpiresAt) <= now) return 'free'
  return tier
}

export const hasFeature = (user, feature) => {
  if (!user) return false
  if (user.role !== 'user') return true
  return PLAN_FEATURES[feature]?.includes(effectiveTier(user)) ?? false
}

/** Express middleware: requireFeature('food_ai') */
export const requireFeature = (feature) => (req, res, next) => {
  if (hasFeature(req.user, feature)) return next()
  const needed = PLAN_FEATURES[feature]?.[0] || 'a paid plan'
  next(paymentRequired(
    needed === 'personal_training'
      ? 'Live sessions are part of the Personal Training plan.'
      : 'This feature needs an active coaching plan.',
    { code: 'PLAN_REQUIRED', feature, requiredTier: needed, currentTier: effectiveTier(req.user) }
  ))
}

/** New expiry when a payment for `tier` succeeds: extend from the later of now and the current expiry. */
export const nextExpiry = (user, now = new Date()) => {
  const base = user?.subscriptionExpiresAt && new Date(user.subscriptionExpiresAt) > now ? new Date(user.subscriptionExpiresAt) : now
  return new Date(base.getTime() + SUBSCRIPTION_DAYS * 24 * 3600 * 1000)
}

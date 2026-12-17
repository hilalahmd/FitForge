import { rateLimit, ipKeyGenerator } from 'express-rate-limit'

/**
 * Rate limiters. In-memory store: correct for one API instance. When the API is
 * scaled to several instances, switch to a shared store (see README, "Scaling").
 *
 * Limiters placed after `protect` key on the user id, so one account cannot
 * dodge the limit by changing IP, and users behind one NAT do not share a budget.
 */
const disabled = () => process.env.DISABLE_RATE_LIMIT === 'true'

const keyByUserOrIp = (req) => (req.user?._id ? `u:${req.user._id}` : `ip:${ipKeyGenerator(req.ip || '')}`)

const make = (windowMs, limit, message, { byUser = false } = {}) => rateLimit({
  windowMs,
  limit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: disabled,
  ...(byUser ? { keyGenerator: keyByUserOrIp } : {}),
  handler: (req, res) => res.status(429).json({ success: false, message })
})

const MIN = 60 * 1000
const HOUR = 60 * MIN

export const globalLimiter = make(15 * MIN, 600, 'Too many requests. Please slow down and try again shortly.')

export const authLimiter = make(15 * MIN, 20, 'Too many attempts from this network. Please try again in 15 minutes.')
export const passwordLimiter = make(HOUR, 8, 'Too many password requests. Please try again in an hour.')
export const otpLimiter = make(15 * MIN, 10, 'Too many verification attempts. Please try again later.')

export const chatLimiter = make(MIN, 30, 'You are sending messages too fast.', { byUser: true })
export const reportLimiter = make(HOUR, 10, 'Too many reports. Please try again later.', { byUser: true })
export const reviewLimiter = make(HOUR, 10, 'Too many reviews. Please try again later.', { byUser: true })
export const bookingLimiter = make(HOUR, 30, 'Too many booking requests. Please try again later.', { byUser: true })
export const payoutLimiter = make(HOUR, 5, 'Too many payout requests. Please try again later.', { byUser: true })
export const uploadLimiter = make(HOUR, 30, 'Too many uploads. Please try again later.', { byUser: true })
export const paymentLimiter = make(15 * MIN, 30, 'Too many payment attempts. Please try again later.', { byUser: true })
export const aiLimiter = make(15 * MIN, 20, 'Too many AI requests. Please wait a few minutes.', { byUser: true })
export const writeLimiter = make(15 * MIN, 200, 'Too many changes in a short time. Please slow down.', { byUser: true })

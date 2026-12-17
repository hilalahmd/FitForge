import { getAllowedOrigins } from '../config/env.js'

/**
 * CSRF guard for cookie-authenticated, state-changing requests.
 *
 * 1. If the browser sends an Origin header, it must be one of ours.
 * 2. Unsafe methods must carry the `X-Requested-With: fetch` header. Browsers
 *    cannot add a custom header cross-site without a CORS preflight, and the
 *    preflight is refused for origins outside the allowlist, so a forged form
 *    post or image request can never satisfy this.
 *
 * Server-to-server callers (the Razorpay webhook) are exempt and authenticate
 * with their own signature instead.
 */
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS'])
const EXEMPT = [/^\/api\/payment\/webhook$/]

export const csrfGuard = (req, res, next) => {
  const path = req.originalUrl.split('?')[0]
  if (EXEMPT.some(r => r.test(path))) return next()

  const origin = req.get('origin')
  if (origin && !getAllowedOrigins().includes(origin.replace(/\/$/, ''))) {
    return res.status(403).json({ success: false, message: 'Origin not allowed' })
  }
  if (SAFE.has(req.method)) return next()
  if (req.get('x-requested-with') !== 'fetch') {
    return res.status(403).json({ success: false, message: 'Missing request header' })
  }
  next()
}

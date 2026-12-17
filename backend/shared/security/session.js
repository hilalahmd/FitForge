import jwt from 'jsonwebtoken'
import crypto from 'crypto'

/**
 * Session tokens.
 * - JWT in an httpOnly cookie, algorithm pinned to HS256 on sign and verify.
 * - `tv` (token version) must match the account's tokenVersion: changing or
 *   resetting a password, or logging out everywhere, bumps it and ends every session.
 * - `kind` says which collection the account lives in (User or Manager), so an
 *   id can never be looked up in the wrong one.
 * - Admin and manager sessions are short (8h); others last 7 days.
 */

const ALG = 'HS256'
export const SESSION_COOKIE = 'jwt'
export const REAUTH_COOKIE = 'ff_reauth'
const REAUTH_MINUTES = 10

const PRIVILEGED = new Set(['admin', 'manager'])
export const sessionLifetimeMs = (role) => (PRIVILEGED.has(role) ? 8 * 3600 * 1000 : 7 * 24 * 3600 * 1000)

const isProd = () => process.env.NODE_ENV === 'production'

/**
 * Cookie options. SameSite=Lax by default (the frontend proxies /api through its
 * own domain, so the cookie is first-party). If the API is ever served cross-site,
 * set COOKIE_SAMESITE=none: CSRF protection (csrf.js) then becomes mandatory and is enforced.
 */
export const cookieOptions = (maxAge) => {
  const sameSite = (process.env.COOKIE_SAMESITE || 'lax').toLowerCase()
  return {
    httpOnly: true,
    secure: isProd() || sameSite === 'none',
    sameSite,
    path: '/',
    ...(process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}),
    ...(maxAge !== undefined ? { maxAge } : {})
  }
}

export const signSession = (account, kind) => jwt.sign(
  { sub: String(account._id), kind, role: account.role, tv: account.tokenVersion || 0 },
  process.env.JWT_SECRET,
  { algorithm: ALG, expiresIn: Math.floor(sessionLifetimeMs(account.role) / 1000) }
)

export const issueSession = (res, account, kind) => {
  const maxAge = sessionLifetimeMs(account.role)
  res.cookie(SESSION_COOKIE, signSession(account, kind), cookieOptions(maxAge))
}

export const clearSession = (res) => {
  res.clearCookie(SESSION_COOKIE, cookieOptions())
  res.clearCookie(REAUTH_COOKIE, cookieOptions())
}

/** Returns the decoded payload or null. Never throws. */
export const verifySessionToken = (token) => {
  if (!token || typeof token !== 'string') return null
  try {
    const p = jwt.verify(token, process.env.JWT_SECRET, { algorithms: [ALG] })
    if (!p?.sub || (p.kind !== 'user' && p.kind !== 'manager')) return null
    return p
  } catch {
    return null
  }
}

// ── Step-up re-authentication for destructive admin/manager actions ─────────

export const issueReauth = (res, account) => {
  const token = jwt.sign({ sub: String(account._id), purpose: 'reauth', tv: account.tokenVersion || 0 }, process.env.JWT_SECRET, {
    algorithm: ALG, expiresIn: REAUTH_MINUTES * 60
  })
  res.cookie(REAUTH_COOKIE, token, cookieOptions(REAUTH_MINUTES * 60 * 1000))
}

export const hasValidReauth = (req) => {
  try {
    const p = jwt.verify(req.cookies?.[REAUTH_COOKIE] || '', process.env.JWT_SECRET, { algorithms: [ALG] })
    return p.purpose === 'reauth' && p.sub === String(req.user?._id) && p.tv === (req.user?.tokenVersion || 0)
  } catch {
    return false
  }
}

// ── One-time secrets (OTP codes, reset tokens) are stored only as hashes ─────

export const hashSecret = (value) => crypto
  .createHmac('sha256', process.env.JWT_SECRET || '')
  .update(String(value))
  .digest('hex')

export const safeEqualHex = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'))
}

export const generateOtp = () => crypto.randomInt(100000, 1000000).toString()
export const generateResetToken = () => crypto.randomBytes(32).toString('hex')

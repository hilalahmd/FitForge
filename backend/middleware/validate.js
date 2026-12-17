import { z } from 'zod'
import mongoose from 'mongoose'

/**
 * validate({ body, params, query }) — validates request parts with zod schemas.
 *
 * - Parsed values replace the raw ones, so unknown keys are stripped and types
 *   are coerced before any controller sees them (stops mass assignment and
 *   operator injection such as {"$ne": null}).
 * - Express 5: req.body is undefined when no body was sent, so it is treated as {}.
 *   req.query is a getter; the parsed query is defined as an own property on req.
 */
export const validate = (schemas) => (req, res, next) => {
  const errors = {}
  for (const part of ['params', 'query', 'body']) {
    const schema = schemas[part]
    if (!schema) continue
    const input = part === 'body' ? (req.body ?? {}) : req[part]
    const result = schema.safeParse(input)
    if (!result.success) {
      for (const issue of result.error.issues) {
        const key = issue.path.length ? issue.path.join('.') : part
        if (!errors[key]) errors[key] = issue.message
      }
      continue
    }
    if (part === 'query') {
      Object.defineProperty(req, 'query', { value: result.data, writable: true, configurable: true, enumerable: true })
    } else {
      req[part] = result.data
    }
  }
  if (Object.keys(errors).length) {
    const first = Object.values(errors)[0]
    return res.status(400).json({ success: false, message: first || 'Validation failed', errors })
  }
  next()
}

/**
 * Rejects any request whose body or query contains a key that starts with "$"
 * or contains a NUL byte. Defence in depth on top of zod and sanitizeFilter.
 */
export const rejectOperatorKeys = (req, res, next) => {
  const bad = (value, depth = 0) => {
    if (depth > 20) return true
    if (Array.isArray(value)) return value.some(v => bad(v, depth + 1))
    if (value && typeof value === 'object' && !Buffer.isBuffer(value)) {
      for (const key of Object.keys(value)) {
        if (key.startsWith('$') || key.includes('\u0000') || key === '__proto__' || key === 'constructor' || key === 'prototype') return true
        if (bad(value[key], depth + 1)) return true
      }
    }
    return false
  }
  if (bad(req.body) || bad(req.query)) {
    return res.status(400).json({ success: false, message: 'Invalid characters in request' })
  }
  next()
}

// ── Reusable schema pieces ────────────────────────────────────────────────

export const objectId = z.string().trim().refine(v => mongoose.isValidObjectId(v) && /^[0-9a-f]{24}$/i.test(v), 'Invalid id')
export const idParam = z.object({ id: objectId })

/** Plain text with a length cap. Strips control characters except newline/tab. */
export const text = (max, min = 0) => z.string()
  .transform(v => v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim())
  .pipe(z.string().min(min, min > 0 ? `Must be at least ${min} characters` : undefined).max(max, `Must be at most ${max} characters`))

export const email = z.string().trim().toLowerCase().max(254).email('Please enter a valid email address')

/** One password rule for register, reset and change. */
export const password = z.string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[0-9]/, 'Password must contain a number')

export const pagination = {
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
}

export const httpsUrl = z.string().trim().max(2048).url().refine(v => /^https:\/\//.test(v), 'Must be an https URL')

/** YYYY-MM-DD */
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').refine(v => !Number.isNaN(Date.parse(v + 'T00:00:00Z')), 'Invalid date')

/** IANA timezone name such as "Asia/Kolkata". */
export const timeZone = z.string().max(64).refine(tz => {
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true } catch { return false }
}, 'Unknown time zone')

export { z }

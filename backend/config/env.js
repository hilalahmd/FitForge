/**
 * Environment validation. Runs once at startup (server.js) and fails fast when
 * a required value is missing or unsafe, instead of failing later per request.
 */

const WEAK_SECRETS = new Set(['secret', 'changeme', 'jwtsecret', 'your_jwt_secret', 'password', 'test'])

const isProduction = () => process.env.NODE_ENV === 'production'

/** Origins allowed by CORS and Socket.IO. Production takes them only from env. */
export const getAllowedOrigins = () => {
  const fromEnv = (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || '')
    .split(',')
    .map(o => o.trim().replace(/\/$/, ''))
    .filter(Boolean)
  if (isProduction()) return fromEnv
  return [...new Set(['http://localhost:5173', 'http://localhost:5174', 'http://127.0.0.1:5173', ...fromEnv])]
}

/** Returns a list of problems; empty when the environment is usable. */
export const checkEnv = (env = process.env) => {
  const problems = []
  const required = ['MONGODB_URI', 'JWT_SECRET', 'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'BANK_ENCRYPTION_KEY']
  if (env.NODE_ENV === 'production') {
    required.push('RAZORPAY_WEBHOOK_SECRET', 'EMAIL_USER', 'EMAIL_PASS')
    if (!env.CORS_ORIGINS && !env.FRONTEND_URL) problems.push('CORS_ORIGINS (or FRONTEND_URL) is required in production')
  }
  for (const key of required) {
    if (!env[key] || !String(env[key]).trim()) problems.push(`${key} is missing`)
  }

  const secret = env.JWT_SECRET || ''
  if (secret && (secret.length < 32 || new Set(secret).size < 10 || WEAK_SECRETS.has(secret.toLowerCase()))) {
    problems.push('JWT_SECRET is too weak (use at least 32 random characters, e.g. `openssl rand -hex 32`)')
  }

  const bankKey = env.BANK_ENCRYPTION_KEY || ''
  if (bankKey && Buffer.from(bankKey, /^[0-9a-f]+$/i.test(bankKey) ? 'hex' : 'base64').length !== 32) {
    problems.push('BANK_ENCRYPTION_KEY must be 32 bytes, hex (64 chars) or base64 encoded')
  }

  if (env.NODE_ENV === 'production') {
    if (env.EMAIL_TRANSPORT === 'console') problems.push('EMAIL_TRANSPORT=console is not allowed in production')
    if (/^rzp_test_/.test(env.RAZORPAY_KEY_ID || '') && env.ALLOW_TEST_PAYMENTS_IN_PRODUCTION !== 'true') {
      problems.push('RAZORPAY_KEY_ID is a test key in production (set ALLOW_TEST_PAYMENTS_IN_PRODUCTION=true to allow on a staging deploy)')
    }
  }
  return problems
}

export const assertEnv = () => {
  const problems = checkEnv()
  if (problems.length) {
    console.error('FATAL: invalid environment configuration:')
    for (const p of problems) console.error(`  - ${p}`)
    process.exit(1)
  }
}

export { isProduction }

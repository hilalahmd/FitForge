// Small helpers shared by the coach (trainer / wellness coach) pages.

/** Where a coach can fix a `TRAINER_*` 403 from `requireApprovedTrainer`, if anywhere. */
export const coachStatusAction = (err) => {
  switch (err?.code) {
    case 'TRAINER_PROFILE_MISSING': return { to: '/auth/trainer-register', label: 'Finish your application' }
    case 'TRAINER_REJECTED': return { to: '/auth/trainer-resubmit', label: 'Update your application' }
    default: return null
  }
}

export const isCoachStatusError = (err) => err?.status === 403 && typeof err?.code === 'string' && err.code.startsWith('TRAINER_')

/** Whole rupees, Indian grouping: 12500 -> "₹12,500". */
export const formatINR = (value) => `₹${Math.round(Number(value) || 0).toLocaleString('en-IN')}`

/** Format an instant in the slot's own time zone (falls back to the browser's zone). */
export const formatInZone = (iso, timeZone, options) => {
  if (!iso) return ''
  try {
    return new Intl.DateTimeFormat(undefined, { ...options, timeZone: timeZone || undefined }).format(new Date(iso))
  } catch {
    return new Intl.DateTimeFormat(undefined, options).format(new Date(iso))
  }
}

export const formatDate = (iso, options = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  iso ? new Date(iso).toLocaleDateString(undefined, options) : ''

/** Today's date as YYYY-MM-DD in the browser's time zone. */
export const todayISO = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const addDaysISO = (iso, days) => {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + days))
  return date.toISOString().slice(0, 10)
}

export const browserTimeZone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined } catch { return undefined }
}

/** A live-session room opens 10 minutes before the start and closes at the end (see verify-access). */
export const sessionJoinState = (startTime, endTime, now = Date.now()) => {
  const start = new Date(startTime).getTime()
  const end = new Date(endTime).getTime()
  if (now >= end) return { canJoin: false, label: 'Ended' }
  if (now >= start - 10 * 60 * 1000) return { canJoin: true, label: 'Join session' }
  const mins = Math.ceil((start - 10 * 60 * 1000 - now) / 60000)
  if (mins < 60) return { canJoin: false, label: `Opens in ${mins} min` }
  return { canJoin: false, label: 'Opens 10 min before start' }
}

const TIER_LABELS = { free: 'No active plan', wellness: 'Wellness', personal_training: 'Personal Training' }
export const tierLabel = (tier) => TIER_LABELS[tier] || 'No active plan'

/** Loads Razorpay Checkout once. Resolves to true when `window.Razorpay` is available. */
let razorpayPromise = null
export const loadRazorpay = () => {
  if (typeof window !== 'undefined' && window.Razorpay) return Promise.resolve(true)
  if (!razorpayPromise) {
    razorpayPromise = new Promise((resolve) => {
      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.async = true
      script.onload = () => resolve(true)
      script.onerror = () => { razorpayPromise = null; resolve(false) }
      document.body.appendChild(script)
    })
  }
  return razorpayPromise
}

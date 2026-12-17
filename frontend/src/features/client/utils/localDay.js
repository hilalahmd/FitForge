/**
 * Calendar-day helpers. The API stores "days" (nutrition log, progress, workout log)
 * as YYYY-MM-DD in the user's own time zone (`user.timezone`, default Asia/Kolkata),
 * so the client must compute "today" in that zone, not with toISOString() (UTC).
 */

const DEFAULT_TZ = 'Asia/Kolkata'

/** The user's IANA time zone, falling back to the API default when missing or invalid. */
export const userTimeZone = (user) => {
  const tz = user?.timezone || DEFAULT_TZ
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return tz
  } catch {
    return DEFAULT_TZ
  }
}

/** YYYY-MM-DD of `date` (default: now) in time zone `tz`. */
export const dayIn = (tz, date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date)
  const get = (type) => parts.find(p => p.type === type)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** Today in the user's time zone. */
export const todayFor = (user) => dayIn(userTimeZone(user))

/** Adds `n` days to a YYYY-MM-DD string. */
export const addDays = (iso, n) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}/

/** Formats a YYYY-MM-DD day for display without shifting it through the browser's zone. */
export const formatDay = (iso, options = { month: 'short', day: 'numeric' }) => {
  if (!iso || !ISO_DAY.test(iso)) return iso || ''
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString(undefined, { ...options, timeZone: 'UTC' })
}

/** Day of week (0 = Monday … 6 = Sunday) of a YYYY-MM-DD day. */
export const weekdayIndex = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7
}

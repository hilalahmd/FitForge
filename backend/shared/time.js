/**
 * Time zone helpers. Convention for the whole API:
 *   - instants are stored and sent as UTC (ISO strings / Date);
 *   - "calendar days" (a slot date, a meal-log day) are YYYY-MM-DD in the
 *     user's own IANA time zone (user.timezone, default Asia/Kolkata).
 */

export const DEFAULT_TZ = 'Asia/Kolkata'

const fmtCache = new Map()
const formatter = (tz) => {
  if (!fmtCache.has(tz)) {
    fmtCache.set(tz, new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
    }))
  }
  return fmtCache.get(tz)
}

export const isValidTimeZone = (tz) => {
  try { formatter(tz); return true } catch { return false }
}

const partsIn = (date, tz) => {
  const p = Object.fromEntries(formatter(tz).formatToParts(date).map(x => [x.type, x.value]))
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute, s: +p.second }
}

/** Offset of `tz` from UTC at instant `date`, in ms. */
const offsetMs = (date, tz) => {
  const p = partsIn(date, tz)
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - Math.floor(date.getTime() / 1000) * 1000
}

/** The UTC instant for wall-clock y-m-d h:min in `tz`. */
export const zonedToUtc = (y, m, d, h = 0, min = 0, tz = DEFAULT_TZ) => {
  const guess = Date.UTC(y, m - 1, d, h, min)
  let utc = guess - offsetMs(new Date(guess), tz)
  const second = guess - offsetMs(new Date(utc), tz)
  if (second !== utc) utc = second
  return new Date(utc)
}

/** YYYY-MM-DD of `date` in `tz`. */
export const dayIn = (date = new Date(), tz = DEFAULT_TZ) => {
  const p = partsIn(date, tz)
  return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`
}

/** Hour (0-23) of `date` in `tz`. */
export const hourIn = (date = new Date(), tz = DEFAULT_TZ) => partsIn(date, tz).h

/** [start, end) UTC instants of calendar day `ymd` in `tz`. */
export const dayRange = (ymd, tz = DEFAULT_TZ) => {
  const [y, m, d] = ymd.split('-').map(Number)
  const start = zonedToUtc(y, m, d, 0, 0, tz)
  const next = new Date(Date.UTC(y, m - 1, d + 1))
  const end = zonedToUtc(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), 0, 0, tz)
  return { start, end }
}

export const addDays = (ymd, n) => {
  const [y, m, d] = ymd.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return t.toISOString().slice(0, 10)
}

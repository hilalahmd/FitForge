import { useEffect, useState } from 'react'

/**
 * Date/time helpers for live sessions and bookings.
 * Instants from the API are UTC ISO strings; they are shown in the user's own
 * time zone (`user.timezone`), falling back to the browser's zone.
 */

/** The video room opens this many minutes before a session starts (server rule). */
export const JOIN_EARLY_MINUTES = 10

const format = (value, timeZone, options, locale) => {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: timeZone || undefined }).format(date)
  } catch {
    return new Intl.DateTimeFormat(locale, options).format(date)
  }
}

export const formatTime = (iso, tz) => format(iso, tz, { hour: 'numeric', minute: '2-digit' })
export const formatDay = (iso, tz) => format(iso, tz, { weekday: 'long', month: 'short', day: 'numeric' })
export const formatDate = (iso, tz) => format(iso, tz, { day: 'numeric', month: 'short', year: 'numeric' })
export const formatMonthShort = (iso, tz) => format(iso, tz, { month: 'short' })
export const formatDayOfMonth = (iso, tz) => format(iso, tz, { day: 'numeric' })

/** Today's calendar day (YYYY-MM-DD) in the given time zone. */
export const todayIn = (tz) => {
  const parts = {}
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz || undefined, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date())
      .forEach(p => { parts[p.type] = p.value })
  } catch {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  return `${parts.year}-${parts.month}-${parts.day}`
}

/** Adds whole days to a YYYY-MM-DD string. */
export const addDays = (isoDate, days) => {
  const d = new Date(`${isoDate}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/**
 * Where a session is in time: 'upcoming' (room not open yet), 'open' (from
 * 10 minutes before the start until the end) or 'ended'.
 */
export const sessionPhase = (startTime, endTime, now = Date.now()) => {
  const start = new Date(startTime).getTime()
  const end = new Date(endTime).getTime()
  if (now < start - JOIN_EARLY_MINUTES * 60000) return 'upcoming'
  if (now <= end) return 'open'
  return 'ended'
}

/** "in 2h 5m" style countdown to an instant. */
export const countdown = (iso, now = Date.now()) => {
  const totalMin = Math.max(0, Math.round((new Date(iso).getTime() - now) / 60000))
  const days = Math.floor(totalMin / 1440)
  const hours = Math.floor((totalMin % 1440) / 60)
  const mins = totalMin % 60
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${mins}m`
  return `${mins}m`
}

/** The current time, refreshed every `intervalMs` (for countdowns and join buttons). */
export const useNow = (intervalMs = 30000) => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}

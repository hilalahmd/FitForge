// Display helpers shared by the admin and manager pages.

export const formatINR = (n) =>
  `₹${(Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

export const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'

export const formatDateTime = (d) =>
  d
    ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—'

const ROLE_LABELS = {
  user: 'Client',
  trainer: 'Trainer',
  wellness_coach: 'Wellness coach',
  admin: 'Admin',
  manager: 'Manager'
}
export const roleLabel = (role) => ROLE_LABELS[role] || role || '—'

const TIER_LABELS = {
  free: 'Free',
  wellness: 'Wellness',
  personal_training: 'Personal training',
  platform_subscription: 'Coach platform fee'
}
export const tierLabel = (tier) => TIER_LABELS[tier] || tier || '—'

/** SUSPEND_USER -> "Suspend user" */
export const humanizeAction = (action) => {
  if (!action) return '—'
  const s = String(action).replace(/_/g, ' ').toLowerCase()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** "3 days ago" style text for a past date; '—' when missing. */
export const timeAgo = (d) => {
  if (!d) return '—'
  const diff = Date.now() - new Date(d).getTime()
  const days = Math.floor(diff / 86400000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 60) return `${days} days ago`
  return formatDate(d)
}

export const COACH_ROLES = ['trainer', 'wellness_coach']

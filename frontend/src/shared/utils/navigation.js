/** Where each kind of account lands after signing in. */
export const homePathFor = (user) => {
  if (!user) return '/auth/login'
  switch (user.role) {
    case 'admin': return '/admin'
    case 'manager': return '/manager/dashboard'
    case 'trainer':
    case 'wellness_coach':
      if (!user.trainerStatus || user.trainerStatus === 'incomplete') return '/auth/trainer-register'
      if (user.trainerStatus === 'rejected') return '/auth/trainer-resubmit'
      return '/trainer/dashboard'
    default: return '/dashboard'
  }
}

/**
 * Accepts a post-login destination only if it is a path inside this app
 * ("/dashboard/plans"), never another site ("//evil.com", "https://…", "/\\evil.com").
 */
export const safeRedirect = (value, fallback = null) => {
  if (typeof value !== 'string' || !value) return fallback
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback
  if ([...value].some(ch => ch.charCodeAt(0) < 32) || /^\/+auth\//.test(value)) return fallback
  try {
    const url = new URL(value, window.location.origin)
    return url.origin === window.location.origin ? url.pathname + url.search + url.hash : fallback
  } catch {
    return fallback
  }
}

/** Login URL that brings the user back to `path` afterwards. */
export const loginPathWithReturn = (path) => `/auth/login?redirect=${encodeURIComponent(path)}`

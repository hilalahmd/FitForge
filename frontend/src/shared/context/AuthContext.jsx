import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import { apiClient, setApiHandlers, ApiError } from '../utils/api'
import GlobalLoader from '../components/GlobalLoader'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

/**
 * The session lives in an httpOnly cookie; the signed-in user is fetched from /auth/me
 * on load and kept only in memory (nothing about the user is written to localStorage,
 * apart from a yes/no note that this browser was signed in last time).
 *
 * Auth actions resolve to the API's JSON body. For a failed request they resolve to
 * `{ success: false, message, code, ...body }` instead of throwing, so forms can show
 * the message and react to codes such as EMAIL_UNVERIFIED.
 */

// Unsaved drafts (the workout in progress) are the only per-account data kept on the device;
// drop them when someone signs out so the next person on a shared device can't see them.
const clearDeviceDrafts = () => {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('fitforge_active_workout'))
      .forEach((k) => localStorage.removeItem(k))
  } catch { /* storage unavailable */ }
}

// Pages that read the same for a visitor and a member, apart from their call to action.
const PUBLIC_PAGE = /^\/(?:plans\/?|trainers(?:\/[^/]+)?\/?)?$/
const SESSION_HINT = 'fitforge_signed_in'
const hadSession = () => {
  try { return localStorage.getItem(SESSION_HINT) === '1' } catch { return false }
}
const rememberSession = (signedIn) => {
  try {
    if (signedIn) localStorage.setItem(SESSION_HINT, '1')
    else localStorage.removeItem(SESSION_HINT)
  } catch { /* storage unavailable */ }
}

const asResult = async (promise) => {
  try {
    const { data } = await promise
    return { success: true, ...data }
  } catch (err) {
    if (err instanceof ApiError) return { ...err.data, success: false, message: err.message, code: err.code, status: err.status }
    return { success: false, message: 'Something went wrong. Please try again.' }
  }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const { pathname } = useLocation()
  // A first-time visitor on a public page should see it at once, not a spinner that lasts as long as
  // the API takes to answer. Someone who was signed in here last time still waits, so the page does
  // not open in its signed-out state and then change.
  const [showBeforeSession] = useState(() => !hadSession())
  const waitForSession = loading && !(showBeforeSession && PUBLIC_PAGE.test(pathname))

  useEffect(() => {
    if (!loading) rememberSession(Boolean(user))
  }, [user, loading])

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await apiClient.get('/auth/me')
      setUser(data.user || null)
      return data.user || null
    } catch (err) {
      // Only a 401 means the session is gone; offline, rate-limited or server errors keep what we have.
      if (!(err instanceof ApiError) || err.status !== 401) return user
      setUser(null)
      return null
    }
  }, [user])

  useEffect(() => {
    // Older versions cached the user in localStorage; remove it.
    try { localStorage.removeItem('fitforge_user') } catch { /* storage unavailable */ }
    let cancelled = false
    const load = async (attempt = 0) => {
      try {
        const { data } = await apiClient.get('/auth/me')
        if (!cancelled) setUser(data.user || null)
      } catch (err) {
        const transient = !(err instanceof ApiError) || err.status !== 401
        // A blip (network, 429, 5xx) must not look like "signed out": retry a few times first.
        if (transient && attempt < 3 && !cancelled) {
          await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt))
          return load(attempt + 1)
        }
        if (!cancelled) setUser(null)
      }
      if (!cancelled) setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [])

  // When any request finds the session gone (expired, suspended, signed out elsewhere).
  useEffect(() => {
    setApiHandlers({ onUnauthenticated: () => setUser(null) })
  }, [])

  const withUser = async (promise) => {
    const result = await asResult(promise)
    if (result.success && result.user) setUser(result.user)
    return result
  }

  const value = useMemo(() => ({
    user,
    setUser,
    refreshUser,
    loading,
    role: user?.role || null,
    subscriptionTier: user?.subscriptionTier || 'free',

    register: (name, email, password) => asResult(apiClient.post('/auth/register', { name, email, password })),
    registerCoach: (name, email, password, role) => asResult(apiClient.post('/auth/register-coach', { name, email, password, role })),
    // verifyOTP(userId, otp) or verifyOTP({ email }, otp)
    verifyOTP: (who, otp) => withUser(apiClient.post('/auth/verify-otp', { ...(typeof who === 'object' && who ? who : { userId: who }), otp })),
    resendOTP: (payload) => asResult(apiClient.post('/auth/resend-otp', payload)),
    login: (email, password) => withUser(apiClient.post('/auth/login', { email, password })),
    googleAuth: (credential) => withUser(apiClient.post('/auth/google', { credential })),
    logout: async () => {
      await asResult(apiClient.post('/auth/logout'))
      clearDeviceDrafts()
      setUser(null)
    },
    logoutAll: async () => {
      const r = await asResult(apiClient.post('/auth/logout-all'))
      clearDeviceDrafts()
      setUser(null)
      return r
    },
    changePassword: (currentPassword, newPassword) => asResult(apiClient.post('/auth/change-password', { currentPassword, newPassword }))
  }), [user, loading, refreshUser])

  return (
    <AuthContext.Provider value={value}>
      {waitForSession ? <GlobalLoader /> : children}
    </AuthContext.Provider>
  )
}

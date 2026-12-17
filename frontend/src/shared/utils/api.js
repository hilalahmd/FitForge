/**
 * The one HTTP client for the app. Every request to the API goes through `apiClient`.
 *
 *   const { data } = await apiClient.get('/trainers')
 *   await apiClient.post('/chat/send', { receiverId, text })
 *   await apiClient.put('/users/avatar', formData)        // FormData is sent as multipart
 *
 * - Sends the session cookie and the `X-Requested-With: fetch` header the API's CSRF check needs.
 * - Throws `ApiError` (status, code, data, message) for any non-2xx response or network failure.
 * - `REAUTH_REQUIRED` (401): asks the app to confirm the password, then retries the request once.
 * - Session ended (401 elsewhere): tells the app so it can sign the user out.
 */

// Base URL: same-origin `/api` by default (Vite proxy in development, Vercel rewrite in production).
const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
export default API

export class ApiError extends Error {
  constructor(message, { status = 0, code, data } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code || data?.code
    this.data = data || {}
    // Axios-compatible shape, used by older call sites: err.response.data.message
    this.response = { status, data: this.data }
  }
}

const FALLBACK = {
  network: 'Could not reach FitForge. Check your connection and try again.',
  server: 'Something went wrong on our side. Please try again.',
  generic: 'That did not work. Please try again.'
}

/** Handlers the app installs once (see AuthContext / ReauthProvider). */
const handlers = {
  onUnauthenticated: null, // () => void
  onReauthRequired: null   // () => Promise<boolean>
}
export const setApiHandlers = (next) => Object.assign(handlers, next)

/** Turns any thrown value into a sentence that can be shown to the user. */
export const errorMessage = (err, fallback = FALLBACK.generic) =>
  (err instanceof ApiError || err?.message) ? (err.message || fallback) : fallback

const isAuthEndpoint = (path) => /^\/auth\/(login|register|register-coach|verify-otp|resend-otp|google|forgot-password|reset-password|me|reauth|logout)/.test(path)

async function request(method, path, data, options = {}, retried = false) {
  const isForm = typeof FormData !== 'undefined' && data instanceof FormData
  const headers = {
    'X-Requested-With': 'fetch',
    Accept: 'application/json',
    ...(data != null && !isForm ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {})
  }
  const query = options.params
    ? '?' + new URLSearchParams(Object.entries(options.params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString()
    : ''

  let res
  try {
    res = await fetch(`${API}${path}${query === '?' ? '' : query}`, {
      method,
      headers,
      credentials: 'include',
      signal: options.signal,
      ...(data != null ? { body: isForm ? data : JSON.stringify(data) } : {})
    })
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    throw new ApiError(FALLBACK.network, { status: 0, code: 'NETWORK' })
  }

  const type = res.headers.get('content-type') || ''
  let body = null
  if (type.includes('application/json')) {
    body = await res.json().catch(() => null)
  }

  if (res.ok) return { data: body ?? {}, status: res.status }

  const code = body?.code
  if (res.status === 401 && code === 'REAUTH_REQUIRED' && !retried && handlers.onReauthRequired) {
    const confirmed = await handlers.onReauthRequired()
    if (confirmed) return request(method, path, data, options, true)
  }
  if (res.status === 401 && code !== 'REAUTH_REQUIRED' && !isAuthEndpoint(path)) {
    handlers.onUnauthenticated?.()
  }
  if (res.status === 403 && code === 'ACCOUNT_SUSPENDED') {
    handlers.onUnauthenticated?.()
  }

  const message = body?.message || (res.status >= 500 ? FALLBACK.server : FALLBACK.generic)
  throw new ApiError(message, { status: res.status, code, data: body || {} })
}

export const apiClient = {
  get: (path, options) => request('GET', path, null, options),
  post: (path, data, options) => request('POST', path, data ?? {}, options),
  put: (path, data, options) => request('PUT', path, data ?? {}, options),
  patch: (path, data, options) => request('PATCH', path, data ?? {}, options),
  delete: (path, data, options) => request('DELETE', path, data ?? null, options)
}

import { useCallback, useEffect, useState } from 'react'
import { apiClient } from '../../../shared/utils/api'

/**
 * Loads `GET path` (with optional query params) through apiClient.
 *
 *   const { data, error, loading, refreshing, reload, mutate } = useApiData('/admin/users', { page })
 *
 * - `loading` is true on the first load and whenever the path/params change (show a skeleton).
 * - `reload()` refetches in the background and keeps the current data on screen (`refreshing`).
 * - `mutate(fn)` updates the cached body locally (e.g. after a successful action).
 * - `error` is the ApiError of the last request; `data` is then null.
 */
export function useApiData(path, params) {
  const paramsKey = JSON.stringify(params || {})
  const baseKey = `${path}?${paramsKey}`
  const [nonce, setNonce] = useState(0)
  const [state, setState] = useState({ baseKey: null, nonce: -1, data: null, error: null })

  useEffect(() => {
    const controller = new AbortController()
    apiClient
      .get(path, { params: JSON.parse(paramsKey), signal: controller.signal })
      .then(({ data }) => setState({ baseKey, nonce, data, error: null }))
      .catch((error) => {
        if (error?.name === 'AbortError') return
        setState({ baseKey, nonce, data: null, error })
      })
    return () => controller.abort()
  }, [path, paramsKey, baseKey, nonce])

  const settledForKey = state.baseKey === baseKey
  const loading = !settledForKey || (Boolean(state.error) && state.nonce !== nonce)
  const refreshing = settledForKey && !loading && state.nonce !== nonce

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  const mutate = useCallback((fn) => setState((prev) => ({ ...prev, data: fn(prev.data) })), [])

  return {
    data: loading ? null : state.data,
    error: loading ? null : state.error,
    loading,
    refreshing,
    reload,
    mutate
  }
}

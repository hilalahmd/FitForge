import { useEffect, useRef, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import Modal from '../components/Modal'
import Button from '../components/Button'
import { PasswordInput } from '../components/Input'
import { apiClient, setApiHandlers, errorMessage } from '../utils/api'

/**
 * Step-up confirmation for sensitive staff actions. When the API answers
 * REAUTH_REQUIRED, apiClient calls the handler installed here; the dialog asks for
 * the password, calls POST /auth/reauth, and the original request is retried once.
 */
export function ReauthProvider({ children }) {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(null)

  useEffect(() => {
    setApiHandlers({
      onReauthRequired: () => new Promise((resolve) => {
        // Several requests may need it at once; they share one prompt.
        if (pending.current) {
          const prev = pending.current
          pending.current = (ok) => { prev(ok); resolve(ok) }
          return
        }
        pending.current = resolve
        setPassword('')
        setError('')
        setOpen(true)
      })
    })
  }, [])

  const finish = (ok) => {
    setOpen(false)
    setPassword('')
    const resolve = pending.current
    pending.current = null
    resolve?.(ok)
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!password) return setError('Enter your password')
    setBusy(true)
    setError('')
    try {
      await apiClient.post('/auth/reauth', { password })
      finish(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {children}
      <Modal isOpen={open} onClose={() => finish(false)} title="Confirm it's you" subtitle="Sensitive actions need your password again" size="sm">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <div className="flex items-start gap-3 text-sm text-[#2A2D31]">
            <ShieldCheck size={20} className="shrink-0 mt-0.5" aria-hidden="true" />
            <p>Enter your password to continue. You won't be asked again for the next 10 minutes.</p>
          </div>
          <PasswordInput
            label="Password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={error}
            autoFocus
            required
          />
          <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
            <Button variant="secondary" onClick={() => finish(false)} disabled={busy}>Cancel</Button>
            <Button type="submit" loading={busy}>Confirm</Button>
          </div>
        </form>
      </Modal>
    </>
  )
}

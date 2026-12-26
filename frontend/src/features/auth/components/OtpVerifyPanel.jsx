import { useState, useEffect } from 'react'
import { useAuth } from '../../../shared/context/AuthContext'
import Button from '../../../shared/components/Button'
import { OtpInput } from '../../../shared/components/Input'

const RESEND_SECONDS = 60

/**
 * Enter the 6-digit email code, with resend (60 s cooldown, honours `retryAfter` from a 429).
 * On success the server has already started the session; `onVerified(user)` gets the session user.
 */
export default function OtpVerifyPanel({
  userId,
  email,
  initialCooldown = RESEND_SECONDS,
  onVerified,
  onBack,
  submitLabel = 'Verify email'
}) {
  const { verifyOTP, resendOTP } = useAuth()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(initialCooldown)

  useEffect(() => {
    if (cooldown <= 0) return undefined
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  const verify = async (e) => {
    e?.preventDefault()
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code from the email.')
      return
    }
    setVerifying(true)
    setError('')
    setNotice('')
    const result = await verifyOTP(userId || { email }, code)
    setVerifying(false)
    if (result.success && result.user) {
      onVerified?.(result.user)
    } else {
      setError(result.message || 'That code did not work. Please try again.')
      setCode('')
    }
  }

  const resend = async () => {
    setResending(true)
    setError('')
    setNotice('')
    const result = await resendOTP(userId ? { userId } : { email })
    setResending(false)
    if (result.success) {
      setNotice(result.message || 'A new code is on its way.')
      setCode('')
      setCooldown(RESEND_SECONDS)
    } else if (result.retryAfter) {
      setNotice(result.message || 'Please wait before asking for another code.')
      setCooldown(Math.max(1, Math.ceil(Number(result.retryAfter) || RESEND_SECONDS)))
    } else {
      setError(result.message || 'We could not send a new code. Please try again.')
    }
  }

  return (
    <form onSubmit={verify} className="space-y-6" noValidate>
      <fieldset>
        <legend className="text-[11px] font-bold uppercase tracking-wider text-ink-500 block text-center mb-3 w-full">
          6-digit code sent to <span className="text-ink-950 normal-case tracking-normal">{email || 'your email'}</span>
        </legend>
        <OtpInput
          length={6}
          value={code}
          onChange={(v) => { setCode(v); setError('') }}
          error={error}
        />
      </fieldset>

      {notice && (
        <p className="text-xs text-center text-status-success font-semibold" role="status">
          {notice}
        </p>
      )}

      <div className="flex gap-3">
        {onBack && (
          <Button type="button" variant="secondary" onClick={onBack} className="flex-1">
            Back
          </Button>
        )}
        <Button
          type="submit"
          variant="primary"
          loading={verifying}
          disabled={verifying || code.length !== 6}
          className="flex-1"
          fullWidth={!onBack}
        >
          {submitLabel}
        </Button>
      </div>

      <div className="text-center pt-2 border-t border-line">
        {cooldown > 0 ? (
          <p className="text-xs text-ink-500 font-mono" aria-live="polite">
            You can ask for a new code in <span className="font-bold text-ink-950">{cooldown}s</span>
          </p>
        ) : (
          <button
            type="button"
            onClick={resend}
            disabled={resending}
            className="text-xs font-semibold text-ink-700 hover:text-ink-950 transition-colors cursor-pointer underline disabled:opacity-50"
          >
            {resending ? 'Sending…' : 'Send a new code'}
          </button>
        )}
      </div>
    </form>
  )
}

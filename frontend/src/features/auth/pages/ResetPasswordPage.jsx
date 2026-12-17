import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Check, AlertCircle } from 'lucide-react'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import Button from '../../../shared/components/Button'
import { PasswordInput } from '../../../shared/components/Input'
import { LabelBox } from '../../../shared/components/EditorialPrimitives'
import PasswordRules from '../components/PasswordRules'
import { passwordSchema } from '../components/authHelpers'

const TOKEN_PATTERN = /^[a-f0-9]{64}$/i

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const tokenLooksValid = TOKEN_PATTERN.test(token)

  const [pw, setPw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [doneMessage, setDoneMessage] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [loading, setLoading] = useState(false)

  const pwValid = passwordSchema.safeParse(pw).success
  const canSubmit = tokenLooksValid && pwValid && pw === confirm && !loading

  const handleReset = async (e) => {
    e?.preventDefault()
    if (!canSubmit) return
    setLoading(true)
    setErrorMsg('')
    try {
      const { data } = await apiClient.post('/auth/reset-password', { token, password: pw })
      setDoneMessage(data.message || 'Password updated. Please log in with your new password.')
    } catch (err) {
      setErrorMsg(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  if (doneMessage) {
    return (
      <div className="text-center space-y-5 py-4">
        <div className="w-16 h-16 rounded-full bg-ink-950 text-white flex items-center justify-center mx-auto shadow-md">
          <Check size={28} aria-hidden="true" />
        </div>
        <div>
          <span className="text-[11px] font-mono uppercase tracking-widest text-ink-500 block mb-1">
            PASSWORD UPDATED
          </span>
          <h1 className="text-2xl font-black font-syne text-ink-950 uppercase tracking-tight">
            Password Reset
          </h1>
          <p className="text-xs text-ink-500 mt-2" role="status">
            {doneMessage} You were signed out on all devices.
          </p>
        </div>
        <Button variant="primary" fullWidth onClick={() => navigate('/auth/login', { replace: true })}>
          Go to Sign In
        </Button>
      </div>
    )
  }

  if (!tokenLooksValid) {
    return (
      <div className="space-y-5 text-center py-2">
        <div className="w-14 h-14 rounded-full bg-status-danger/10 text-status-danger flex items-center justify-center mx-auto">
          <AlertCircle size={26} aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-black font-syne uppercase text-ink-950 tracking-tight">
            Invalid Reset Link
          </h1>
          <p className="text-xs text-ink-500 mt-2 leading-relaxed">
            This link is incomplete or has been changed. Open the link from the email again, or ask for a new one.
          </p>
        </div>
        <Link
          to="/auth/forgot-password"
          className="inline-flex items-center justify-center w-full h-12 rounded-full bg-[#0B0B0C] text-white text-xs font-bold uppercase tracking-[0.14em]"
        >
          Request a new link
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex justify-between items-center mb-2">
          <span className="text-[11px] font-mono uppercase tracking-widest text-ink-500">
            SECURITY CREDENTIALS
          </span>
          <LabelBox text="NEW PASSWORD" />
        </div>
        <h1 className="text-2xl font-black font-syne uppercase text-ink-950 tracking-tight">
          Reset Password
        </h1>
        <p className="text-xs text-ink-500 mt-1">
          Choose a new password for your account.
        </p>
      </div>

      {errorMsg && (
        <div role="alert" className="flex items-start gap-2 text-status-danger text-xs font-semibold bg-status-danger/10 border border-status-danger/30 rounded-xl px-4 py-3">
          <AlertCircle size={15} className="shrink-0 mt-0.5" />
          <span>
            {errorMsg}{' '}
            <Link to="/auth/forgot-password" className="underline font-bold">Request a new link</Link>
          </span>
        </div>
      )}

      <form onSubmit={handleReset} className="space-y-4" noValidate>
        <div className="space-y-2">
          <PasswordInput
            label="New Password"
            autoComplete="new-password"
            placeholder="Min. 8 characters"
            value={pw}
            onChange={e => setPw(e.target.value)}
            maxLength={128}
            required
          />
          <PasswordRules password={pw} />
        </div>

        <PasswordInput
          label="Confirm New Password"
          autoComplete="new-password"
          placeholder="Re-enter password"
          value={confirm}
          onChange={e => setConfirm(e.target.value)}
          error={confirm && pw !== confirm ? 'Passwords do not match' : ''}
          maxLength={128}
          required
        />

        <div className="pt-2">
          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={loading}
            disabled={!canSubmit}
          >
            Update Password
          </Button>
        </div>
      </form>
    </div>
  )
}

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, AlertCircle } from 'lucide-react'
import Button from '../../../shared/components/Button'
import { PasswordInput } from '../../../shared/components/Input'
import { LabelBox } from '../../../shared/components/EditorialPrimitives'
import API from '../../../shared/utils/api'

function getStrength(pw) {
  let score = 0
  if (pw.length >= 8) score++
  if (/[A-Z]/.test(pw)) score++
  if (/[0-9]/.test(pw)) score++
  if (/[^A-Za-z0-9]/.test(pw)) score++
  return score
}

const STRENGTH_LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong']

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [pw, setPw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [done, setDone] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [loading, setLoading] = useState(false)

  const strength = getStrength(pw)

  const handleReset = async (e) => {
    e?.preventDefault()
    if (!pw || pw !== confirm) return
    setLoading(true)
    setErrorMsg('')
    try {
      const token = new URLSearchParams(window.location.search).get('token')
      const res = await fetch(`${API}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password: pw })
      })
      const data = await res.json()
      if (data.message === 'Password reset successful') {
        setDone(true)
      } else {
        setErrorMsg(data.message || 'Password reset failed')
      }
    } catch {
      setErrorMsg('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <div className="text-center space-y-5 py-4">
        <div className="w-16 h-16 rounded-full bg-ink-950 text-white flex items-center justify-center mx-auto shadow-md">
          <Check size={28} />
        </div>
        <div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-ink-500 block mb-1">
            SECURITY KEY UPDATED
          </span>
          <h2 className="text-2xl font-black font-syne text-ink-950 uppercase tracking-tight">
            Password Reset!
          </h2>
          <p className="text-xs text-ink-500 mt-2">
            Your security key has been successfully updated. You may now sign in.
          </p>
        </div>
        <Button variant="primary" fullWidth onClick={() => navigate('/auth/login')}>
          Proceed to Login
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex justify-between items-center mb-2">
          <span className="text-[10px] font-mono uppercase tracking-widest text-ink-500">
            SECURITY CREDENTIALS
          </span>
          <LabelBox text="NEW ACCESS KEY" />
        </div>
        <h1 className="text-2xl font-black font-syne uppercase text-ink-950 tracking-tight">
          Reset Password
        </h1>
        <p className="text-xs text-ink-500 mt-1">
          Specify a robust new password to secure your account.
        </p>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 text-status-danger text-xs font-semibold bg-status-danger/10 border border-status-danger/30 rounded-xl px-4 py-3">
          <AlertCircle size={15} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleReset} className="space-y-4">
        <div>
          <PasswordInput
            label="New Password"
            placeholder="Min. 8 characters"
            value={pw}
            onChange={e => setPw(e.target.value)}
            required
          />

          {pw.length > 0 && (
            <div className="space-y-1 mt-2 px-1">
              <div className="flex gap-1">
                {[1, 2, 3, 4].map(i => (
                  <div
                    key={i}
                    className={`flex-1 h-1 rounded-full transition-all ${
                      i <= strength ? 'bg-ink-950' : 'bg-line'
                    }`}
                  />
                ))}
              </div>
              <p className="text-[11px] text-ink-500 font-mono">
                COMPLEXITY: <span className="font-bold text-ink-950">{STRENGTH_LABELS[strength]}</span>
              </p>
            </div>
          )}
        </div>

        <div>
          <PasswordInput
            label="Confirm New Password"
            placeholder="Re-enter password"
            value={confirm}
            onChange={e => setConfirm(e.target.value)}
            error={confirm && pw !== confirm ? 'Passwords do not match' : ''}
            required
          />
        </div>

        <div className="pt-2">
          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={loading}
            disabled={!pw || pw !== confirm || loading}
          >
            Update Password Key
          </Button>
        </div>
      </form>
    </div>
  )
}

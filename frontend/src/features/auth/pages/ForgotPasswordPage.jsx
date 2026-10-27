import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react'
import API from '../../../shared/utils/api'
import Button from '../../../shared/components/Button'
import { Input } from '../../../shared/components/Input'
import { LabelBox } from '../../../shared/components/EditorialPrimitives'

export default function ForgotPasswordPage() {
  const [email, setEmail]     = useState('')
  const [sent, setSent]       = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')

  const handleSend = async (e) => {
    e?.preventDefault()
    if (!email.trim()) {
      setError('Please enter your email address.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${API}/auth/forgot-password`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email }),
      })
      const data = await res.json()
      if (data.message === 'Password reset link sent to your email') {
        setSent(true)
      } else {
        setError(data.message || 'Something went wrong. Please try again.')
      }
    } catch {
      setError('Network error. Please check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <div className="text-center space-y-6 py-2">
        <div className="w-16 h-16 rounded-full bg-ink-950 text-white flex items-center justify-center mx-auto shadow-md">
          <CheckCircle2 size={28} />
        </div>

        <div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-ink-500 block mb-1">
            DISPATCH CONFIRMED
          </span>
          <h2 className="text-2xl font-black font-syne text-ink-950 uppercase tracking-tight">
            Check Your Email
          </h2>
          <p className="text-xs text-ink-500 mt-2 leading-relaxed font-medium">
            A password recovery protocol has been dispatched to{' '}
            <span className="font-bold text-ink-950">{email}</span>.
            <br />
            The token remains active for <span className="font-semibold text-ink-950">15 minutes</span>.
          </p>
        </div>

        <Button
          variant="secondary"
          fullWidth
          onClick={handleSend}
          loading={loading}
        >
          Resend Recovery Token
        </Button>

        <div className="pt-2">
          <Link
            to="/auth/login"
            className="inline-flex items-center gap-1.5 text-xs text-ink-500 hover:text-ink-950 font-semibold transition-colors"
          >
            <ArrowLeft size={13} /> Back to Sign In
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex justify-between items-center mb-2">
          <span className="text-[10px] font-mono uppercase tracking-widest text-ink-500">
            CREDENTIAL RECOVERY
          </span>
          <LabelBox text="PASSWORD RESET" />
        </div>
        <h1 className="text-2xl font-black font-syne uppercase text-ink-950 tracking-tight">
          Forgot Password?
        </h1>
        <p className="text-xs text-ink-500 mt-1 leading-relaxed">
          Enter your registered email address to receive a secure password reset link.
        </p>
      </div>

      <form onSubmit={handleSend} className="space-y-4">
        <Input
          label="Registered Email Address"
          type="email"
          placeholder="athlete@domain.com"
          value={email}
          onChange={e => { setEmail(e.target.value); setError('') }}
          autoComplete="email"
          autoFocus
          required
        />

        {error && (
          <div className="flex items-center gap-2 text-status-danger text-xs font-semibold bg-status-danger/10 border border-status-danger/30 rounded-xl px-4 py-3">
            <AlertCircle size={15} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="pt-1">
          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={loading}
            disabled={loading}
          >
            <span>Send Reset Link</span>
          </Button>
        </div>
      </form>

      <div className="text-center pt-2">
        <Link
          to="/auth/login"
          className="inline-flex items-center gap-1.5 text-xs text-ink-500 hover:text-ink-950 font-semibold transition-colors"
        >
          <ArrowLeft size={13} /> Back to Sign In
        </Link>
      </div>
    </div>
  )
}

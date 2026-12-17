import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, AlertCircle } from 'lucide-react'
import { useAuth } from '../../../shared/context/AuthContext'
import Button from '../../../shared/components/Button'
import { Input } from '../../../shared/components/Input'
import { LabelBox } from '../../../shared/components/EditorialPrimitives'
import { homePathFor, safeRedirect } from '../../../shared/utils/navigation'
import OtpVerifyPanel from '../components/OtpVerifyPanel'
import { emailSchema } from '../components/authHelpers'

/**
 * Email verification (6-digit code).
 * Gets the account from router state ({ userId, email, codeSent, redirect }) or from `?email=`.
 * With neither, it asks for the email and sends a fresh code first.
 */
export default function EmailVerifyPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { resendOTP } = useAuth()
  const state = location.state || {}
  const queryEmail = new URLSearchParams(location.search).get('email') || ''

  const [account, setAccount] = useState(() => ({
    userId: state.userId || '',
    email: state.email || queryEmail,
    // A code was sent just now (sign-up): start the resend cooldown. From login, the old code may have expired.
    codeSent: Boolean(state.codeSent)
  }))
  const [verifiedUser, setVerifiedUser] = useState(null)

  // "No account known" form
  const [emailInput, setEmailInput] = useState('')
  const [requestError, setRequestError] = useState('')
  const [requesting, setRequesting] = useState(false)

  const destination = (user) => safeRedirect(state.redirect) || homePathFor(user)

  const requestCode = async (e) => {
    e.preventDefault()
    const parsed = emailSchema.safeParse(emailInput)
    if (!parsed.success) {
      setRequestError(parsed.error.issues[0]?.message || 'Enter a valid email address.')
      return
    }
    setRequesting(true)
    setRequestError('')
    const result = await resendOTP({ email: parsed.data })
    setRequesting(false)
    if (result.success || result.retryAfter) {
      // The answer is the same whether or not the account exists, so just move on to the code screen.
      setAccount({ userId: '', email: parsed.data, codeSent: true })
    } else {
      setRequestError(result.message || 'We could not send a code. Please try again.')
    }
  }

  if (verifiedUser) {
    return (
      <div className="text-center space-y-5 py-4">
        <div className="w-16 h-16 rounded-full bg-ink-950 text-white flex items-center justify-center mx-auto shadow-elevated">
          <Check size={28} aria-hidden="true" />
        </div>
        <div>
          <span className="text-[11px] font-mono uppercase tracking-widest text-ink-500 block mb-1">
            EMAIL CONFIRMED
          </span>
          <h1 className="text-2xl font-black font-syne text-ink-950 uppercase tracking-tight">
            Email Verified
          </h1>
          <p className="text-xs text-ink-500 mt-2 font-medium" role="status">
            Your email is confirmed and you are signed in.
          </p>
        </div>
        <Button variant="primary" fullWidth onClick={() => navigate(destination(verifiedUser), { replace: true })}>
          Continue
        </Button>
      </div>
    )
  }

  const hasAccount = Boolean(account.userId || account.email)

  return (
    <div className="space-y-6">
      <div>
        <div className="flex justify-between items-center mb-2">
          <span className="text-[11px] font-mono uppercase tracking-widest text-ink-500">
            ACCOUNT VERIFICATION
          </span>
          <LabelBox text="EMAIL CONFIRMATION" />
        </div>
        <h1 className="text-2xl font-black font-syne uppercase text-ink-950 tracking-tight">
          Verify Email Address
        </h1>
        <p className="text-xs text-ink-500 mt-1 leading-relaxed">
          {hasAccount
            ? account.codeSent
              ? 'Enter the 6-digit code we emailed you. It is valid for 10 minutes.'
              : 'Your email is not verified yet. If your earlier code has expired, send a new one below.'
            : 'Enter the email you signed up with and we will send you a new 6-digit code.'}
        </p>
      </div>

      {hasAccount ? (
        <OtpVerifyPanel
          key={`${account.userId}|${account.email}`}
          userId={account.userId}
          email={account.email}
          initialCooldown={account.codeSent ? 60 : 0}
          submitLabel="Verify & continue"
          onVerified={(user) => {
            setVerifiedUser(user)
            navigate(destination(user), { replace: true })
          }}
        />
      ) : (
        <form onSubmit={requestCode} className="space-y-4" noValidate>
          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@domain.com"
            value={emailInput}
            onChange={(e) => { setEmailInput(e.target.value); setRequestError('') }}
            required
          />
          {requestError && (
            <div role="alert" className="flex items-center gap-2 text-status-danger text-xs font-semibold bg-status-danger/10 border border-status-danger/30 rounded-xl px-4 py-3">
              <AlertCircle size={15} className="shrink-0" />
              <span>{requestError}</span>
            </div>
          )}
          <Button type="submit" variant="primary" fullWidth loading={requesting} disabled={requesting}>
            Send code
          </Button>
        </form>
      )}

      <div className="text-center">
        <Link
          to="/auth/login"
          className="inline-flex items-center gap-1.5 text-xs text-ink-500 hover:text-ink-950 font-semibold transition-colors"
        >
          <ArrowLeft size={13} aria-hidden="true" /> Back to Sign In
        </Link>
      </div>
    </div>
  )
}

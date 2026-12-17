import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check } from 'lucide-react'
import Button from '../../../shared/components/Button'
import { OtpInput } from '../../../shared/components/Input'
import { LabelBox } from '../../../shared/components/EditorialPrimitives'

// Demo data as instructed in §1 & §9 (logged in final audit)
const DEMO_EMAIL = 'john@example.com'
const OTP_LENGTH = 6
const RESEND_SECONDS = 60

export default function EmailVerifyPage() {
  const navigate = useNavigate()
  const [otp, setOtp] = useState(Array(OTP_LENGTH).fill(''))
  const [verified, setVerified] = useState(false)
  const [countdown, setCountdown] = useState(RESEND_SECONDS)

  // Countdown timer
  useEffect(() => {
    if (countdown <= 0) return
    const timer = setTimeout(() => setCountdown(c => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [countdown])

  const handleResend = () => {
    setOtp(Array(OTP_LENGTH).fill(''))
    setCountdown(RESEND_SECONDS)
  }

  const handleVerify = () => {
    if (otp.join('').length === OTP_LENGTH) {
      setVerified(true)
    }
  }

  // Auto-redirect on successful verification
  useEffect(() => {
    if (verified) {
      const timer = setTimeout(() => navigate('/dashboard'), 2200)
      return () => clearTimeout(timer)
    }
  }, [verified, navigate])

  if (verified) {
    return (
      <div className="text-center space-y-5 py-4 animate-in fade-in duration-300">
        <div className="w-16 h-16 rounded-full bg-ink-950 text-white flex items-center justify-center mx-auto shadow-elevated animate-bounce">
          <Check size={28} />
        </div>
        <div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-ink-500 block mb-1">
            IDENTITY CONFIRMED
          </span>
          <h2 className="text-2xl font-black font-syne text-ink-950 uppercase tracking-tight">
            Email Verified!
          </h2>
          <p className="text-xs text-ink-500 mt-2 font-medium">
            Your credentials have been authenticated. Redirecting to your headquarters shortly...
          </p>
        </div>
        <Button variant="primary" fullWidth onClick={() => navigate('/dashboard')}>
          Go to Dashboard Now
        </Button>
      </div>
    )
  }

  const filled = otp.join('').length === OTP_LENGTH

  return (
    <div className="space-y-6">
      <div>
        <div className="flex justify-between items-center mb-2">
          <span className="text-[10px] font-mono uppercase tracking-widest text-ink-500">
            SESSION VERIFICATION
          </span>
          <LabelBox text="EMAIL CONFIRMATION" />
        </div>
        <h1 className="text-2xl font-black font-syne uppercase text-ink-950 tracking-tight">
          Verify Email Address
        </h1>
        <p className="text-xs text-ink-500 mt-1 leading-relaxed">
          A 6-digit confirmation token was dispatched to{' '}
          <span className="font-bold text-ink-950">{DEMO_EMAIL}</span>.
        </p>
      </div>

      <div>
        <label className="text-[11px] font-bold uppercase tracking-wider text-ink-500 block text-center mb-3">
          Enter 6-Digit Code
        </label>
        <OtpInput
          length={OTP_LENGTH}
          value={otp}
          onChange={setOtp}
        />
      </div>

      <div className="pt-2">
        <Button
          variant="primary"
          fullWidth
          disabled={!filled}
          onClick={handleVerify}
        >
          Verify & Access Portal
        </Button>
      </div>

      <div className="text-center pt-2 border-t border-line">
        {countdown > 0 ? (
          <p className="text-xs text-ink-500 font-mono">
            Resend token in <span className="font-bold text-ink-950">{countdown}s</span>
          </p>
        ) : (
          <button
            type="button"
            onClick={handleResend}
            className="text-xs font-semibold text-ink-700 hover:text-ink-950 transition-colors cursor-pointer underline"
          >
            Resend Verification Token
          </button>
        )}
      </div>
    </div>
  )
}

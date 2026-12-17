import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Target, Dumbbell, Activity, Heart, ShieldCheck, AlertCircle } from 'lucide-react'
import { useAuth } from '../../../shared/context/AuthContext'
import { GoogleLogin } from '@react-oauth/google'
import { z } from 'zod'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import { Input, PasswordInput } from '../../../shared/components/Input'
import { EditorialHeadline, LabelBox, MetaCorner, PlusChip } from '../../../shared/components/EditorialPrimitives'

// Zod login schema — mirrors backend loginSchema
const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'Email is required.')
    .email('Please enter a valid email address.'),
  password: z
    .string()
    .min(1, 'Password is required.'),
})

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [generalError, setGeneralError] = useState('')
  const { login, googleAuth } = useAuth()
  const navigate = useNavigate()

  const executeLogin = async (loginEmail, loginPass) => {
    setLoading(true)
    setGeneralError('')
    try {
      const data = await login(loginEmail, loginPass)
      if (data.user) {
        const role = data.user.role
        if (role === 'trainer' || role === 'wellness_coach') navigate('/trainer/dashboard')
        else if (role === 'admin') navigate('/admin')
        else if (role === 'manager') navigate('/manager/dashboard')
        else navigate('/dashboard')
      } else {
        setGeneralError(data.message || 'Login failed. Please verify credentials.')
      }
    } catch {
      setGeneralError('Invalid email or password. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleLogin = async (e) => {
    e?.preventDefault()
    setGeneralError('')

    const result = loginSchema.safeParse({ email, password })
    if (!result.success) {
      const errs = {}
      for (const issue of result.error.issues) {
        const field = issue.path[0]
        if (field && !errs[field]) errs[field] = issue.message
      }
      setFieldErrors(errs)
      return
    }
    setFieldErrors({})
    executeLogin(email, password)
  }

  return (
    <div className="min-h-screen bg-canvas-gradient text-ink-950 font-editorial flex flex-col justify-between relative overflow-x-hidden">
      {/* ── Top Bar ── */}
      <header className="relative z-50 w-full pt-8 px-6 sm:px-12 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 group">
          <span className="text-2xl font-black tracking-tight text-ink-950 font-syne group-hover:opacity-80 transition-opacity">
            FITFORGE
          </span>
          <span className="text-ink-950 font-bold text-[10px] tracking-widest uppercase ml-2 border border-line px-2.5 py-0.5 rounded-full bg-white/70 hidden sm:block shadow-subtle">
            MEMBER PORTAL
          </span>
        </Link>
        <Link
          to="/auth/register"
          className="text-xs font-bold text-ink-700 hover:text-ink-950 uppercase tracking-wider transition-colors border-b border-ink-950/20 hover:border-ink-950 pb-0.5"
        >
          Create account &rarr;
        </Link>
      </header>

      {/* ── Main Layout ── */}
      <main className="flex-1 flex flex-col lg:flex-row items-center justify-center px-4 sm:px-8 py-10 z-10 relative max-w-7xl mx-auto w-full gap-12 lg:gap-16">
        {/* Left Column: Editorial Presentation */}
        <div className="w-full lg:w-1/2 flex flex-col items-center lg:items-start text-center lg:text-left">
          <div className="w-full max-w-lg mb-4">
            <MetaCorner leftText="ATHLETE AUTHENTICATION" rightText="500+ COACHES ONLINE" />
          </div>

          <div className="mb-4">
            <EditorialHeadline as="h1" size="display-l">
              Welcome to the<br />Next Level.
            </EditorialHeadline>
          </div>

          <div className="flex flex-wrap gap-2 mb-6 justify-center lg:justify-start">
            <LabelBox text="1-ON-1 LIVE PROTOCOL" />
            <LabelBox text="AI NUTRITION" />
          </div>

          <p className="text-ink-500 text-sm sm:text-base font-medium max-w-md mb-8 leading-relaxed">
            Sign in to connect with your dedicated coach, review real-time biometric progress, and maintain training consistency.
          </p>

          {/* PlusChips Feature List */}
          <div className="flex flex-wrap gap-2.5 justify-center lg:justify-start max-w-lg">
            {[
              { icon: Target, text: 'Personal Coaching' },
              { icon: Activity, text: 'AI Meal Vision' },
              { icon: Dumbbell, text: 'Live Form Video' },
              { icon: Heart, text: 'Metric History' },
            ].map((f, i) => {
              const Icon = f.icon
              return (
                <div
                  key={i}
                  className="inline-flex items-center gap-2 px-3.5 py-2 bg-white/70 backdrop-blur-md border border-line rounded-full shadow-subtle text-xs font-bold text-ink-700"
                >
                  <PlusChip />
                  <Icon size={14} className="text-ink-950" />
                  <span>{f.text}</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Right Column: Frosted Glass Form Card */}
        <div className="w-full lg:w-5/12 max-w-md relative z-10">
          <Card variant="glass-l3" className="p-6 sm:p-10 shadow-elevated">
            <div className="mb-6">
              <span className="text-[10px] font-mono uppercase tracking-widest text-ink-500 block mb-1">
                SECURE CREDENTIALS
              </span>
              <h2 className="text-2xl font-black font-syne tracking-tight uppercase text-ink-950">
                Sign In
              </h2>
              <p className="text-ink-500 text-xs font-medium mt-1">
                Enter your registered FitForge account details.
              </p>
            </div>

            {generalError && (
              <div className="mb-4 p-3.5 rounded-[16px] bg-[#B42318]/10 border border-[#B42318]/25 text-[#B42318] text-xs font-semibold flex items-center gap-2 animate-shake">
                <AlertCircle size={16} className="shrink-0" />
                <span>{generalError}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <Input
                label="Email Address"
                type="email"
                autoComplete="email"
                placeholder="you@domain.com"
                value={email}
                onChange={e => {
                  setEmail(e.target.value)
                  setFieldErrors(p => ({ ...p, email: '' }))
                  setGeneralError('')
                }}
                error={fieldErrors.email}
                required
              />

              <div>
                <PasswordInput
                  label="Password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={e => {
                    setPassword(e.target.value)
                    setFieldErrors(p => ({ ...p, password: '' }))
                    setGeneralError('')
                  }}
                  error={fieldErrors.password}
                  required
                />
                <div className="flex justify-end mt-1.5">
                  <Link
                    to="/auth/forgot-password"
                    className="text-[11px] text-ink-500 font-semibold hover:text-ink-950 transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={loading}
              >
                Sign In <ArrowRight size={15} className="ml-1.5" />
              </Button>

              <div className="flex items-center gap-3 py-2">
                <div className="flex-1 h-px bg-line" />
                <span className="text-[10px] font-bold text-ink-500 uppercase tracking-widest">
                  OR
                </span>
                <div className="flex-1 h-px bg-line" />
              </div>

              {/* Google Login Component */}
              <div className="flex justify-center w-full">
                <GoogleLogin
                  onSuccess={async (credentialResponse) => {
                    try {
                      setLoading(true)
                      setGeneralError('')
                      const data = await googleAuth(credentialResponse.credential)
                      if (data.user) {
                        navigate('/dashboard')
                      } else {
                        setGeneralError(data.message || 'Google authentication was not recognized.')
                      }
                    } catch {
                      setGeneralError('Google login failed. Please try standard sign in.')
                    } finally {
                      setLoading(false)
                    }
                  }}
                  onError={() => {
                    setGeneralError('Google login was cancelled or failed.')
                  }}
                  theme="outline"
                  shape="pill"
                  size="large"
                  text="continue_with"
                  width="100%"
                />
              </div>

              <div className="flex items-center justify-center gap-1.5 py-1 text-[10px] font-bold text-ink-500 uppercase tracking-widest">
                <ShieldCheck size={13} /> Encrypted Session Guard
              </div>

              {/* Navigation links */}
              <div className="text-center space-y-1.5 pt-2 border-t border-line">
                <p className="text-xs text-ink-500 font-medium">
                  New member?{' '}
                  <Link to="/auth/register" className="text-ink-950 font-bold hover:underline ml-1">
                    Create account
                  </Link>
                </p>
                <p className="text-xs text-ink-500 font-medium">
                  FitForge Trainer?{' '}
                  <Link to="/auth/trainer-login" className="text-ink-950 font-bold hover:underline ml-1">
                    Coach Portal &rarr;
                  </Link>
                </p>
              </div>
            </form>
          </Card>
        </div>
      </main>

      {/* Footer Meta */}
      <footer className="relative z-10 py-6 px-6 text-center text-[11px] text-ink-500 font-semibold tracking-wider">
        FITFORGE ATHLETIC PERFORMANCE · ALL RIGHTS RESERVED
      </footer>
    </div>
  )
}

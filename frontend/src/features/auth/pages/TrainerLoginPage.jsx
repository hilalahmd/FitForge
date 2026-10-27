import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Users, TrendingUp, Trophy, Shield, AlertCircle } from 'lucide-react'
import { useAuth } from '../../../shared/context/AuthContext'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import { Input, PasswordInput } from '../../../shared/components/Input'
import { EditorialHeadline, LabelBox, MetaCorner, PlusChip } from '../../../shared/components/EditorialPrimitives'

export default function TrainerLoginPage() {
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading]   = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const { login, logout } = useAuth()

  const handleLogin = async (e) => {
    e?.preventDefault()
    if (!email || !password) return
    setLoading(true)
    setErrorMsg('')
    try {
      const data = await login(email, password)
      if (data.user) {
        if (data.user.role === 'trainer' || data.user.role === 'wellness_coach') {
          if (data.user.trainerStatus === 'rejected') {
            if (data.user.rejectionReason) sessionStorage.setItem('rejectionReason', data.user.rejectionReason)
            window.location.href = '/auth/trainer-resubmit'
          } else if (data.user.trainerStatus === null || data.user.trainerStatus === 'pending') {
            await logout()
            setErrorMsg('Application is currently under review by administrators.')
          } else {
            window.location.href = '/trainer/dashboard'
          }
        } else {
          setErrorMsg('Unauthorized account: registered credentials are not associated with a coach profile.')
        }
      } else {
        setErrorMsg(data.message || 'Login failed')
      }
    } catch {
      setErrorMsg('Login failed. Please verify your credentials.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas-gradient text-ink-950 font-editorial flex flex-col justify-between relative overflow-x-hidden">
      {/* ── Top Bar ── */}
      <header className="relative z-50 w-full pt-8 px-6 sm:px-12 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 group">
          <span className="text-2xl font-black tracking-tight text-ink-950 font-syne group-hover:opacity-80 transition-opacity">
            FITFORGE
          </span>
          <span className="text-ink-950 font-bold text-[10px] tracking-widest uppercase ml-2 border border-line px-2.5 py-0.5 rounded-full bg-white/70 hidden sm:block shadow-sm">
            COACH TERMINAL
          </span>
        </Link>
        <Link
          to="/auth/trainer-register"
          className="text-xs font-bold text-ink-700 hover:text-ink-950 uppercase tracking-wider transition-colors border-b border-ink-950/20 hover:border-ink-950 pb-0.5"
        >
          Apply as Coach &rarr;
        </Link>
      </header>

      {/* ── Main Layout ── */}
      <main className="flex-1 flex flex-col lg:flex-row items-center justify-center px-4 sm:px-8 py-10 z-10 relative max-w-7xl mx-auto w-full gap-12 lg:gap-16">
        
        {/* Left Column: Editorial Presentation */}
        <div className="w-full lg:w-1/2 flex flex-col items-center lg:items-start text-center lg:text-left">
          <div className="w-full max-w-lg mb-4">
            <MetaCorner leftText="COACHING PORTAL" rightText="VERIFIED PRACTITIONERS" />
          </div>

          <div className="mb-4">
            <EditorialHeadline as="h1" size="display-l">
              Lead the<br />Forge.
            </EditorialHeadline>
          </div>

          <div className="flex flex-wrap gap-2 mb-6 justify-center lg:justify-start">
            <LabelBox text="ATHLETE ROSTER MANAGEMENT" />
            <LabelBox text="DYNAMIC PROGRAMMING" />
          </div>

          <p className="text-ink-500 text-sm sm:text-base font-medium max-w-md mb-8 leading-relaxed">
            Welcome back, Coach. Access your athlete analytics, review nutritional compliance, and launch 1-on-1 live video studios.
          </p>

          <div className="flex flex-wrap gap-2.5 justify-center lg:justify-start max-w-lg">
            {[
              { icon: Users, text: 'Direct Athlete Roster' },
              { icon: TrendingUp, text: 'Real-Time Earnings' },
              { icon: Trophy, text: 'Verified Status' },
              { icon: Shield, text: 'Encrypted Studio' },
            ].map((f, i) => {
              const Icon = f.icon
              return (
                <div
                  key={i}
                  className="inline-flex items-center gap-2 px-3.5 py-2 bg-white/70 backdrop-blur-md border border-line rounded-full shadow-sm text-xs font-bold text-ink-700"
                >
                  <PlusChip />
                  <Icon size={14} className="text-ink-950" />
                  <span>{f.text}</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Right Column: Glass Card Form */}
        <div className="w-full lg:w-5/12 max-w-md relative z-10">
          <Card variant="glass-l3" className="p-6 sm:p-10 shadow-2xl">
            <div className="mb-6">
              <span className="text-[10px] font-mono uppercase tracking-widest text-ink-500 block mb-1">
                PRACTITIONER ACCESS
              </span>
              <h2 className="text-2xl font-black font-syne tracking-tight uppercase text-ink-950">
                Coach Sign In
              </h2>
              <p className="text-ink-500 text-xs font-medium mt-1">
                Enter your certified coach credentials.
              </p>
            </div>

            {errorMsg && (
              <div className="bg-status-danger/10 border border-status-danger/30 text-status-danger p-3 rounded-xl flex items-center gap-2 text-xs font-semibold mb-4">
                <AlertCircle size={15} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <Input
                label="Registered Email"
                type="email"
                autoComplete="email"
                placeholder="coach@domain.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />

              <div>
                <PasswordInput
                  label="Password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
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

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  loading={loading}
                  disabled={!email || !password || loading}
                >
                  <span>Access Dashboard</span>
                  <ArrowRight size={15} />
                </Button>
              </div>

              <div className="text-center space-y-1.5 pt-4 border-t border-line">
                <p className="text-xs text-ink-500 font-medium">
                  Client seeking login?{' '}
                  <Link to="/auth/login" className="text-ink-950 font-bold hover:underline ml-1">
                    Client Portal &rarr;
                  </Link>
                </p>
                <p className="text-xs text-ink-500 font-medium">
                  New coach applicant?{' '}
                  <Link to="/auth/trainer-register" className="text-ink-950 font-bold hover:underline ml-1">
                    Submit Application
                  </Link>
                </p>
              </div>
            </form>
          </Card>
        </div>
      </main>

      <footer className="relative z-10 py-6 px-6 text-center text-[11px] text-ink-500">
        FITFORGE ATHLETIC PERFORMANCE · COACH TERMINAL
      </footer>
    </div>
  )
}

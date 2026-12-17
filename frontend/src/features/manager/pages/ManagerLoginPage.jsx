import { useState } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { UserCheck, ArrowRight, AlertCircle } from 'lucide-react'
import { useAuth } from '../../../shared/context/AuthContext'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import { Input, PasswordInput } from '../../../shared/components/Input'
import { LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'
import { signInFailureMessage, redirectFrom } from '../../auth/components/authHelpers'

const PORTALS = {
  admin: { to: '/auth/admin/login', label: 'Admin sign-in' },
  manager: { to: '/manager/login', label: 'Manager sign-in' },
  trainer: { to: '/auth/trainer-login', label: 'Coach sign-in' },
  wellness_coach: { to: '/auth/trainer-login', label: 'Coach sign-in' },
  user: { to: '/auth/login', label: 'Member sign-in' }
}

export default function ManagerLoginPage() {
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [otherPortal, setOtherPortal] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const { login, logout } = useAuth()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setOtherPortal(null)
    setIsLoading(true)
    const result = await login(email.trim(), password)
    if (result.success && result.user) {
      if (result.user.role === 'manager') {
        const back = redirectFrom(location.search)
        navigate(back && back.startsWith('/manager') ? back : '/manager/dashboard', { replace: true })
        return
      }
      // Separate portal: sign the other account out again and point to the right place.
      await logout()
      setErrorMsg('This sign-in is only for FitForge operations managers, so we signed you out again.')
      setOtherPortal(PORTALS[result.user.role] || PORTALS.user)
    } else {
      setErrorMsg(signInFailureMessage(result))
    }
    setIsLoading(false)
  }

  return (
    <div className="min-h-screen bg-canvas-gradient text-ink-950 font-editorial flex flex-col justify-between p-6 sm:p-10 relative">
      <header className="max-w-md mx-auto w-full flex items-center justify-between">
        <Link to="/" className="text-2xl font-black font-syne text-ink-950">
          FITFORGE
        </Link>
        <MetaCorner leftText="OPERATIONS" rightText="MANAGER PORTAL" />
      </header>

      <main className="max-w-md mx-auto w-full my-auto py-8">
        <Card variant="glass-l3" className="p-8 sm:p-10 shadow-2xl space-y-6">
          <div className="text-center">
            <div className="w-14 h-14 bg-ink-950 text-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-md">
              <UserCheck size={28} />
            </div>
            <div className="flex justify-center mb-2">
              <LabelBox text="OPERATIONS DISPATCH" />
            </div>
            <h1 className="text-2xl font-black font-syne uppercase text-ink-950 tracking-tight">
              Manager Portal
            </h1>
            <p className="text-xs text-ink-500 mt-1 font-medium">
              Oversee coach approvals, incident reports, and system users.
            </p>
          </div>

          {errorMsg && (
            <div role="alert" className="bg-status-danger/10 border border-status-danger/30 text-status-danger p-3.5 rounded-xl flex items-start gap-2.5 text-xs font-semibold">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>
                {errorMsg}
                {otherPortal && (
                  <>
                    {' '}Use the <Link to={otherPortal.to} className="underline font-bold">{otherPortal.label}</Link> page instead.
                  </>
                )}
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Manager Email"
              type="email"
              autoComplete="email"
              placeholder="manager@fitforge.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <PasswordInput
              label="Security Password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                fullWidth
                loading={isLoading}
                disabled={isLoading || !email || !password}
              >
                <span>Access Operations</span>
                <ArrowRight size={15} />
              </Button>
            </div>
          </form>

          <div className="text-center pt-2 border-t border-line">
            <Link to="/auth/login" className="text-xs text-ink-500 hover:text-ink-950 transition-colors">
              Return to Member Portal
            </Link>
          </div>
        </Card>
      </main>

      <footer className="text-center text-[11px] text-ink-500">
        FITFORGE ATHLETIC PERFORMANCE · OPERATIONS CONSOLE
      </footer>
    </div>
  )
}

import { useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import GlobalLoader from './GlobalLoader'
import Button from './Button'
import { homePathFor, loginPathWithReturn } from '../utils/navigation'

const ProtectedRoute = ({ allowedRoles }) => {
  const { user, role, loading, logout, refreshUser } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [checking, setChecking] = useState(false)
  const signOut = async () => {
    await logout()
    navigate('/auth/trainer-login', { replace: true })
  }
  const checkAgain = async () => {
    setChecking(true)
    await refreshUser()
    setChecking(false)
  }

  if (loading) {
    return <GlobalLoader />
  }

  if (!user) {
    // Not signed in: go to login and come back here afterwards.
    return <Navigate to={loginPathWithReturn(location.pathname + location.search)} replace />
  }

  const userRole = user?.role || role

  if (allowedRoles && !allowedRoles.includes(userRole)) {
    // Signed in, but this area belongs to another role.
    return <Navigate to={homePathFor(user)} replace />
  }

  // Trainer Status Guard
  if (user && (user.role === 'trainer' || user.role === 'wellness_coach') && location.pathname.startsWith('/trainer')) {
    if (user.trainerStatus === 'pending') {
      return (
        <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-6">
          <div className="glass-l3 p-8 sm:p-10 rounded-panel max-w-md w-full text-center space-y-6 shadow-xl border border-glass-border">
            <div className="w-12 h-12 rounded-full bg-black/5 mx-auto flex items-center justify-center text-ink-950 font-bold">
              ⏳
            </div>
            <div>
              <h2 className="text-2xl font-bold text-ink-950 font-sans tracking-tight">
                Application Under Review
              </h2>
              <p className="text-sm text-ink-500 mt-2 font-sans leading-relaxed">
                Your coach application is being reviewed. You'll get a notification when it's decided; you can also check again here.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <Button onClick={checkAgain} loading={checking} variant="primary" size="md" fullWidth>
                Check again
              </Button>
              <Button onClick={signOut} variant="secondary" size="md" fullWidth>
                Sign out
              </Button>
            </div>
          </div>
        </div>
      )
    }

    if (user.trainerStatus === 'suspended') {
      return (
        <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-6">
          <div className="glass-l3 p-8 sm:p-10 rounded-panel max-w-md w-full text-center space-y-6 shadow-xl border border-glass-border">
            <div className="w-12 h-12 rounded-full bg-red-500/10 mx-auto flex items-center justify-center text-status-danger font-bold">
              ⚠️
            </div>
            <div>
              <h2 className="text-2xl font-bold text-status-danger font-sans tracking-tight">
                Account Suspended
              </h2>
              <p className="text-sm text-ink-500 mt-2 font-sans leading-relaxed">
                Your trainer account has been suspended by administration. Please contact support for assistance.
              </p>
            </div>
            <Button onClick={signOut} variant="primary" size="md" fullWidth>
              Sign out
            </Button>
          </div>
        </div>
      )
    }

    if (user.trainerStatus === 'rejected') {
      return <Navigate to="/auth/trainer-resubmit" replace />
    }
    if (user.trainerStatus === null || user.trainerStatus === 'incomplete') {
      return <Navigate to="/auth/trainer-register" replace />
    }
  }

  return <Outlet />
}

export default ProtectedRoute

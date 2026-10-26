import React from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import GlobalLoader from './GlobalLoader'
import Button from './Button'

const ProtectedRoute = ({ allowedRoles }) => {
  const { user, role, loading, logout } = useAuth()
  const location = useLocation()

  if (loading) {
    return <GlobalLoader />
  }

  if (!user) {
    // Not logged in, redirect to login page with the return url
    return <Navigate to="/auth/login" state={{ from: location }} replace />
  }

  const userRole = user?.role || role

  if (allowedRoles && !allowedRoles.includes(userRole)) {
    // Logged in but doesn't have the right role
    if (userRole === 'admin') return <Navigate to="/admin" replace />
    if (userRole === 'manager') return <Navigate to="/manager/dashboard" replace />
    if (userRole === 'trainer' || userRole === 'wellness_coach') return <Navigate to="/trainer/dashboard" replace />
    return <Navigate to="/dashboard" replace />
  }

  // Trainer Status Guard
  if (user && (user.role === 'trainer' || user.role === 'wellness_coach') && location.pathname.startsWith('/trainer')) {
    if (user.trainerStatus === 'pending') {
      return (
        <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-6">
          <div className="glass-l3 p-8 sm:p-10 rounded-[28px] max-w-md w-full text-center space-y-6 shadow-xl border border-white/70">
            <div className="w-12 h-12 rounded-full bg-black/5 mx-auto flex items-center justify-center text-[#0B0B0C] font-bold">
              ⏳
            </div>
            <div>
              <h2 className="text-2xl font-bold text-[#0B0B0C] font-['Inter_Tight'] tracking-tight">
                Application Under Review
              </h2>
              <p className="text-sm text-[#55595F] mt-2 font-['Inter_Tight'] leading-relaxed">
                Your trainer application is currently being reviewed by our administration team. You will be notified once it is approved.
              </p>
            </div>
            <Button
              onClick={async () => {
                await logout()
                window.location.href = '/auth/trainer-login'
              }}
              variant="primary"
              size="md"
              fullWidth
            >
              Sign Out
            </Button>
          </div>
        </div>
      )
    }

    if (user.trainerStatus === 'suspended') {
      return (
        <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-6">
          <div className="glass-l3 p-8 sm:p-10 rounded-[28px] max-w-md w-full text-center space-y-6 shadow-xl border border-white/70">
            <div className="w-12 h-12 rounded-full bg-red-500/10 mx-auto flex items-center justify-center text-[#B42318] font-bold">
              ⚠️
            </div>
            <div>
              <h2 className="text-2xl font-bold text-[#B42318] font-['Inter_Tight'] tracking-tight">
                Account Suspended
              </h2>
              <p className="text-sm text-[#55595F] mt-2 font-['Inter_Tight'] leading-relaxed">
                Your trainer account has been suspended by administration. Please contact support for assistance.
              </p>
            </div>
            <Button
              onClick={async () => {
                await logout()
                window.location.href = '/auth/trainer-login'
              }}
              variant="primary"
              size="md"
              fullWidth
            >
              Sign Out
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

import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Footer() {
  const { user, role } = useAuth()

  const dashboardLink =
    role === 'admin'
      ? '/admin'
      : role === 'manager'
      ? '/manager/dashboard'
      : role === 'trainer' || role === 'wellness_coach'
      ? '/trainer/dashboard'
      : '/dashboard'

  const links = [
    { label: 'Find Coach', to: '/trainers' },
    { label: 'Plans', to: '/plans' },
    { label: 'Diet AI', to: '/free-diet-plan' },
    { label: user ? 'Dashboard' : 'Log In', to: user ? dashboardLink : '/auth/login' }
  ]

  return (
    <footer className="w-full bg-white/40 border-t border-black/10 backdrop-blur-md pt-12 pb-8 overflow-hidden select-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-8 border-b border-black/10">
          <div>
            <span className="text-xl font-black tracking-tight text-[#0B0B0C] font-['Syne']">
              FITFORGE
            </span>
            <p className="text-[10px] text-[#55595F] font-bold tracking-[0.22em] uppercase mt-1 font-['Inter_Tight']">
              Connect · Train · Transform
            </p>
          </div>

          <nav className="flex flex-wrap items-center gap-4 sm:gap-6 font-['Inter_Tight'] text-xs font-bold uppercase tracking-[0.14em]">
            {links.map(({ label, to }, index, arr) => (
              <div key={to} className="flex items-center gap-4 sm:gap-6">
                <Link
                  to={to}
                  className="text-[#2A2D31] hover:text-[#0B0B0C] transition-colors"
                >
                  {label}
                </Link>
                {index < arr.length - 1 && (
                  <span className="text-[10px] text-[#2A2D31]/30 font-light">+</span>
                )}
              </div>
            ))}
          </nav>
        </div>

        {/* Oversized Editorial Wordmark across bottom */}
        <div className="pt-6 pb-2 text-center overflow-hidden">
          <div className="text-[clamp(3.5rem,15vw,13rem)] font-black leading-none tracking-[-0.05em] text-black/[0.06] font-['Syne'] uppercase select-none pointer-events-none">
            FITFORGE
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-[11px] font-medium text-[#55595F] font-['Inter_Tight']">
          <p>© {new Date().getFullYear()} FitForge Technologies. All rights reserved.</p>
          <p className="uppercase tracking-[0.14em]">Built for performance & longevity.</p>
        </div>
      </div>
    </footer>
  )
}

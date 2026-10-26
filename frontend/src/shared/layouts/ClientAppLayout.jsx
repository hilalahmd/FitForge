import { useState, useRef, useEffect } from 'react'
import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom'
import {
  Home,
  LayoutDashboard,
  Dumbbell,
  UserCheck,
  TrendingUp,
  Bot,
  Salad,
  Cpu,
  Settings,
  LogOut,
  User,
  X,
  MoreHorizontal
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import NotificationDropdown from '../components/NotificationDropdown'

const primaryNav = [
  { label: 'Home',      to: '/',                    icon: Home },
  { label: 'Today',     to: '/dashboard',           icon: LayoutDashboard },
  { label: 'Plan',      to: '/dashboard/plans',     icon: Dumbbell },
  { label: 'Coach',     to: '/dashboard/coach',     icon: UserCheck },
  { label: 'Nutrition', to: '/dashboard/nutrition', icon: Salad },
  { label: 'Food AI',   to: '/dashboard/food-ai',   icon: Cpu },
  { label: 'Progress',  to: '/dashboard/progress',  icon: TrendingUp },
]

const secondaryNav = [
  { label: 'AI Assistant', to: '/dashboard/ai',       icon: Bot },
  { label: 'Settings',     to: '/dashboard/settings', icon: Settings },
]

export default function ClientAppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const [profileOpen, setProfileOpen] = useState(false)
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)

  const profileDropdownRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target)) {
        setProfileOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  // Top 4 items for mobile bottom tab bar + "More"
  const mobileTabItems = [
    { label: 'Today',     to: '/dashboard',           icon: LayoutDashboard },
    { label: 'Plan',      to: '/dashboard/plans',     icon: Dumbbell },
    { label: 'Nutrition', to: '/dashboard/nutrition', icon: Salad },
    { label: 'Coach',     to: '/dashboard/coach',     icon: UserCheck },
  ]

  return (
    <div className="flex flex-col min-h-[100dvh] h-[100dvh] overflow-hidden bg-canvas text-[#0B0B0C] font-['Inter_Tight'] selection:bg-[#0B0B0C] selection:text-white relative">
      {/* ── Desktop Top Navigation (z-nav = 100, guaranteed above athlete image) ── */}
      <header className="hidden md:flex items-center justify-between h-20 px-6 lg:px-10 border-b border-black/10 shrink-0 z-nav bg-white/70 backdrop-blur-xl transition-all duration-300 relative">
        {/* Left: Brand Logo */}
        <div className="flex-1">
          <Link
            to="/"
            className="text-2xl font-black tracking-[-0.05em] font-['Syne'] text-[#0B0B0C] hover:opacity-85 transition-opacity"
          >
            FITFORGE
          </Link>
        </div>

        {/* Center: Editorial Nav Links with '+' Separators */}
        <nav className="hidden lg:flex items-center justify-center gap-6 absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2">
          {primaryNav.map(({ label, to }, index, arr) => (
            <div key={to} className="flex items-center gap-6">
              <NavLink
                to={to}
                end={to === '/dashboard'}
                className={({ isActive }) =>
                  `text-[11px] font-bold uppercase tracking-[0.16em] transition-opacity duration-200 ${
                    isActive ? 'opacity-100 text-[#0B0B0C] font-black' : 'opacity-65 text-[#2A2D31] hover:opacity-100'
                  }`
                }
              >
                {label}
              </NavLink>
              {index < arr.length - 1 && (
                <span className="text-[10px] text-[#2A2D31]/30 select-none font-light">+</span>
              )}
            </div>
          ))}
        </nav>

        {/* Right: Actions, Notifications, Profile */}
        <div className="flex items-center justify-end gap-4 lg:gap-6 flex-1">
          {/* Tablet hamburger for screens < 1024px */}
          <button
            onClick={() => setMobileMoreOpen(true)}
            aria-label="Open navigation menu"
            className="lg:hidden flex items-center justify-center w-9 h-9 rounded-full bg-black/5 hover:bg-black/10 text-[#0B0B0C] transition-colors cursor-pointer"
          >
            <MoreHorizontal size={20} />
          </button>

          <NotificationDropdown />

          {/* Profile Dropdown */}
          <div className="relative" ref={profileDropdownRef}>
            <button
              onClick={() => setProfileOpen(!profileOpen)}
              aria-label="User Profile Menu"
              className="flex items-center justify-center w-9 h-9 rounded-full bg-black/5 hover:bg-black/10 border border-black/10 text-[#0B0B0C] transition-colors cursor-pointer"
              title="My Profile"
            >
              <User size={16} />
            </button>

            {profileOpen && (
              <div className="absolute top-[125%] right-0 w-60 rounded-[20px] glass-l3 border border-white/80 shadow-[0_20px_48px_rgba(11,11,12,0.14)] p-2 z-dropdown animate-in fade-in duration-200">
                <div className="px-4 py-3 border-b border-black/10 mb-1">
                  <p className="font-bold text-sm text-[#0B0B0C] truncate">{user?.name || 'User'}</p>
                  <p className="text-xs text-[#55595F] truncate">{user?.email}</p>
                </div>

                <Link
                  to="/dashboard/profile"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-[#2A2D31] hover:bg-black/5 hover:text-[#0B0B0C] transition-colors"
                >
                  <User size={15} /> My Profile
                </Link>

                {secondaryNav.map(({ label, to, icon: Icon }) => (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-[#2A2D31] hover:bg-black/5 hover:text-[#0B0B0C] transition-colors"
                  >
                    <Icon size={15} /> {label}
                  </Link>
                ))}

                <div className="h-px my-1 bg-black/10" />

                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-[#B42318] hover:bg-red-500/10 transition-colors cursor-pointer"
                >
                  <LogOut size={15} /> Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Mobile Top Header (Minimal) ── */}
      <header className="md:hidden flex items-center justify-between h-14 px-4 border-b border-black/10 shrink-0 z-nav bg-white/70 backdrop-blur-xl">
        <Link
          to="/dashboard/profile"
          aria-label="Profile"
          className="flex items-center justify-center w-8 h-8 rounded-full bg-[#0B0B0C] text-white font-bold text-xs uppercase shadow-xs"
        >
          {user?.name?.charAt(0) || 'U'}
        </Link>
        <Link
          to="/"
          className="text-xl font-black tracking-tight font-['Syne'] text-[#0B0B0C]"
        >
          FITFORGE
        </Link>
        <NotificationDropdown />
      </header>

      {/* ── Page Content Container (z-panels = 30) ── */}
      <main className="flex-1 overflow-y-auto overscroll-contain relative z-panels pb-24 md:pb-8 scroll-smooth">
        <Outlet />
      </main>

      {/* ── Mobile Floating Glass Bottom Tab Bar (max 5 items) ── */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-3 inset-x-3 z-nav flex items-center justify-around py-2 px-2 rounded-full glass-l3 border border-white/80 shadow-[0_12px_32px_rgba(11,11,12,0.12)] backdrop-blur-2xl"
      >
        {mobileTabItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/dashboard'}
            onClick={() => setMobileMoreOpen(false)}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center py-1 px-3 rounded-full transition-all duration-200 min-w-[52px] ${
                isActive
                  ? 'text-white bg-[#0B0B0C] shadow-xs'
                  : 'text-[#55595F] hover:text-[#0B0B0C]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={18} strokeWidth={isActive ? 2.5 : 2} />
                <span className="text-[9px] font-bold uppercase tracking-wider mt-0.5">{label}</span>
              </>
            )}
          </NavLink>
        ))}

        {/* More Button */}
        <button
          onClick={() => setMobileMoreOpen(!mobileMoreOpen)}
          aria-label="More options"
          className={`flex flex-col items-center justify-center py-1 px-3 rounded-full transition-all duration-200 min-w-[52px] cursor-pointer ${
            mobileMoreOpen ? 'text-white bg-[#0B0B0C]' : 'text-[#55595F] hover:text-[#0B0B0C]'
          }`}
        >
          <MoreHorizontal size={18} />
          <span className="text-[9px] font-bold uppercase tracking-wider mt-0.5">More</span>
        </button>
      </nav>

      {/* Mobile More Sheet */}
      {mobileMoreOpen && (
        <div
          className="fixed inset-0 z-modal flex flex-col justify-end bg-black/40 backdrop-blur-sm animate-in fade-in"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="glass-l3 w-full max-w-lg mx-auto rounded-t-[28px] border-t border-white/80 p-6 pb-20 shadow-2xl animate-in slide-in-from-bottom-full duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-bold font-['Inter_Tight'] text-[#0B0B0C] uppercase tracking-wider">
                All Navigation
              </h3>
              <button
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Close menu"
                className="text-[#55595F] hover:text-[#0B0B0C] p-2 rounded-full bg-black/5"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mb-5 font-['Inter_Tight']">
              {primaryNav.map(({ label, to, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMobileMoreOpen(false)}
                  className="flex items-center gap-3 p-3.5 rounded-[16px] bg-white/70 border border-white/80 text-xs font-bold uppercase tracking-wider text-[#0B0B0C] hover:bg-white transition-colors"
                >
                  <Icon size={16} /> {label}
                </Link>
              ))}
              {secondaryNav.map(({ label, to, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMobileMoreOpen(false)}
                  className="flex items-center gap-3 p-3.5 rounded-[16px] bg-white/70 border border-white/80 text-xs font-bold uppercase tracking-wider text-[#0B0B0C] hover:bg-white transition-colors"
                >
                  <Icon size={16} /> {label}
                </Link>
              ))}
            </div>

            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-full bg-red-500/10 border border-red-500/30 text-[#B42318] text-xs font-bold uppercase tracking-wider hover:bg-red-500/15 transition-colors cursor-pointer"
            >
              <LogOut size={16} /> Sign Out
            </button>
          </div>
        </div>
      )}

      {/* ── Floating AI Robot FAB (z-fab = 110, bottom-6 right-6 on desktop, bottom-20 right-4 on mobile) ── */}
      <Link
        to="/dashboard/ai"
        aria-label="Ask FitForge AI"
        className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-fab flex items-center justify-center w-14 h-14 rounded-full bg-[#0B0B0C] text-white shadow-[0_12px_32px_rgba(11,11,12,0.3)] hover:scale-105 active:scale-95 transition-all duration-200 group"
        title="Ask FitForge AI"
      >
        <div className="absolute inset-0 rounded-full bg-black animate-ping opacity-15 pointer-events-none" />
        <Bot
          size={22}
          strokeWidth={2}
          className="relative z-10 group-hover:rotate-12 transition-transform duration-200"
        />
      </Link>
    </div>
  )
}

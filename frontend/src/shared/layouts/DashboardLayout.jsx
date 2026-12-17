import { useState, useRef, useEffect } from 'react'
import { Outlet, NavLink, Link, useNavigate, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  LayoutDashboard,
  Users,
  Salad,
  MessageSquare,
  CalendarDays,
  CheckSquare,
  DollarSign,
  BarChart3,
  Layers,
  UserCheck,
  Dumbbell,
  Award,
  ChevronLeft,
  ChevronRight,
  Search,
  LogOut,
  Shield,
  ScrollText,
  User,
  Activity,
  Flag,
  MoreHorizontal,
  X,
  KeyRound,
} from 'lucide-react'

import { useAuth } from '../context/AuthContext'
import NotificationDropdown from '../components/NotificationDropdown'
import Avatar from '../components/Avatar'

// ── Nav items per role (clients use ClientAppLayout + Navbar, not this layout) ──
const trainerNav = [
  { label: 'Dashboard',    to: '/trainer/dashboard',     icon: LayoutDashboard },
  { label: 'My Clients',   to: '/trainer/clients',       icon: Users },
  { label: 'Workouts',     to: '/trainer/workout-plans', icon: Dumbbell },
  { label: 'Diets',        to: '/trainer/diet-plans',    icon: Salad },
  { label: 'Schedule',     to: '/trainer/schedule',      icon: CalendarDays },
  { label: 'Earnings',     to: '/trainer/earnings',      icon: DollarSign },
  { label: 'Chat',         to: '/trainer/chat',          icon: MessageSquare },
  { label: 'Profile',      to: '/trainer/profile',       icon: UserCheck },
  { label: 'Certificates', to: '/trainer/certificates',  icon: Award },
  { label: 'Security',     to: '/trainer/security',      icon: KeyRound },
]

const adminNav = [
  { label: 'Dashboard',     to: '/admin',               icon: LayoutDashboard },
  { label: 'Approvals',     to: '/admin/approvals',     icon: CheckSquare },
  { label: 'Users',         to: '/admin/users',         icon: Users },
  { label: 'Managers',      to: '/admin/managers',      icon: Shield },
  { label: 'Payouts',       to: '/admin/payouts',       icon: DollarSign },
  { label: 'Revenue',       to: '/admin/revenue',       icon: BarChart3 },
  { label: 'Subscriptions', to: '/admin/subscriptions', icon: Layers },
  { label: 'Audit Logs',    to: '/admin/audit-logs',    icon: ScrollText },
  { label: 'Security',      to: '/admin/security',      icon: KeyRound },
]

const managerNav = [
  { label: 'Dashboard', to: '/manager/dashboard', icon: LayoutDashboard },
  { label: 'Approvals', to: '/manager/approvals', icon: CheckSquare },
  { label: 'Monitor',   to: '/manager/monitor',   icon: Activity },
  { label: 'Reports',   to: '/manager/reports',   icon: Flag },
  { label: 'Users',     to: '/manager/users',     icon: Users },
  { label: 'Security',  to: '/manager/security',  icon: KeyRound },
]

function navItemsFor(role) {
  if (role === 'admin') return adminNav
  if (role === 'manager') return managerNav
  // Live-session scheduling is for personal trainers only (the schedule API refuses wellness coaches).
  if (role === 'wellness_coach') return trainerNav.filter((nav) => nav.to !== '/trainer/schedule')
  if (role === 'trainer') return trainerNav
  return []
}

/** Own-profile page per role (admins and managers have none). */
const profilePathFor = (role) => (role === 'trainer' || role === 'wellness_coach' ? '/trainer/profile' : null)

export default function DashboardLayout() {
  const { role, logout, user } = useAuth()
  const navItems = navItemsFor(role)
  const profilePath = profilePathFor(role)
  const navigate = useNavigate()
  const location = useLocation()

  const [collapsed, setCollapsed] = useState(false)
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const profileRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false)
      }
    }
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setProfileOpen(false)
        setMobileMoreOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      const match = navItems.find((item) =>
        item.label.toLowerCase().includes(searchQuery.toLowerCase())
      )
      if (match) {
        navigate(match.to)
        setSearchQuery('')
      }
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  // 4 items for mobile bottom bar + "More"
  const mobileTabItems = navItems.slice(0, 4)

  const roleLabel =
    role === 'admin'
      ? 'ADMIN PORTAL'
      : role === 'manager'
      ? 'MANAGER DESK'
      : role === 'wellness_coach'
      ? 'WELLNESS COACH'
      : 'TRAINER STUDIO'

  return (
    <div className="flex h-[100dvh] min-h-[100dvh] overflow-hidden bg-dense text-[#0B0B0C] font-sans selection:bg-[#0B0B0C] selection:text-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 z-[999] px-4 py-2 bg-[#0B0B0C] text-white rounded-full text-xs font-bold uppercase tracking-wider shadow-lg"
      >
        Skip to content
      </a>
      {/* ── Desktop Collapsible Glass Left Rail (72px / 248px) ── */}
      <aside
        className={`hidden md:flex flex-col shrink-0 h-full border-r border-black/10 glass-l2 backdrop-blur-2xl transition-all duration-300 z-nav relative ${
          collapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        {/* Rail Header & Brand */}
        <div className="h-20 flex items-center justify-between px-5 border-b border-black/10 shrink-0">
          {!collapsed ? (
            <Link to="/" className="flex flex-col">
              <span className="text-xl font-black tracking-[-0.05em] font-syne text-[#0B0B0C]">
                FITFORGE
              </span>
              <span className="text-[9px] font-bold tracking-[0.2em] uppercase text-[#55595F] font-sans">
                {roleLabel}
              </span>
            </Link>
          ) : (
            <Link
              to="/"
              className="w-10 h-10 rounded-xl bg-[#0B0B0C] text-white flex items-center justify-center font-black font-syne text-base mx-auto"
            >
              F
            </Link>
          )}

          {/* Rail Collapse Toggle */}
          {!collapsed && (
            <button
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="w-7 h-7 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center text-[#55595F] transition-colors cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="pt-2 flex justify-center">
            <button
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="w-7 h-7 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center text-[#55595F] transition-colors cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        {/* Navigation Item Links */}
        <nav aria-label="Dashboard navigation" className="flex-1 overflow-y-auto py-4 px-3 space-y-1.5">
          {navItems.map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to.endsWith('/dashboard') || to === '/admin'}
              className={({ isActive }) =>
                `flex items-center gap-3.5 px-3.5 py-3 rounded-[16px] text-xs font-bold uppercase tracking-[0.12em] transition-all duration-200 select-none ${
                  isActive
                    ? 'bg-[#0B0B0C] text-white shadow-xs'
                    : 'text-[#55595F] hover:bg-white/60 hover:text-[#0B0B0C]'
                } ${collapsed ? 'justify-center px-0' : ''}`
              }
              title={collapsed ? label : undefined}
              aria-label={collapsed ? label : undefined}
            >
              <Icon size={18} strokeWidth={2} className="shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* Rail Footer User Profile Bar */}
        <div className="p-3 border-t border-black/10 shrink-0">
          {!collapsed ? (
            <div className="flex items-center justify-between p-2 rounded-[16px] bg-white/50 border border-white/60">
              <div className="flex items-center gap-2.5 truncate">
                <Avatar src={user?.avatar} name={user?.name || 'User'} size="sm" />
                <div className="truncate">
                  <p className="text-xs font-bold text-[#0B0B0C] truncate leading-tight">
                    {user?.name || 'User'}
                  </p>
                  <p className="text-[10px] text-[#55595F] uppercase tracking-wider">
                    {role === 'wellness_coach' ? 'wellness coach' : role}
                  </p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                aria-label="Sign out"
                className="text-[#55595F] hover:text-[#B42318] p-1.5 transition-colors cursor-pointer"
                title="Sign out"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <button
              onClick={handleLogout}
              aria-label="Sign out"
              className="w-10 h-10 mx-auto rounded-full bg-black/5 hover:bg-red-500/10 text-[#55595F] hover:text-[#B42318] flex items-center justify-center transition-colors cursor-pointer"
              title="Sign out"
            >
              <LogOut size={16} />
            </button>
          )}
        </div>
      </aside>

      {/* ── Main Work Area ── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header Bar */}
        <header className="h-16 md:h-20 border-b border-black/10 glass-l1 shrink-0 px-4 sm:px-8 flex items-center justify-between gap-4 z-nav">
          {/* Left: Mobile Brand & Search */}
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <Link
              to="/"
              className="md:hidden text-lg font-black tracking-tight font-syne text-[#0B0B0C]"
            >
              FITFORGE
            </Link>

            <div className="hidden sm:flex items-center gap-2 w-full max-w-xs h-10 px-3 rounded-full bg-white/60 border border-black/10 focus-within:border-black/30 focus-within:ring-2 focus-within:ring-black/5 transition-all">
              <Search size={15} className="text-[#55595F] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search tools & views..."
                aria-label="Jump to a page (type a name and press Enter)"
                className="w-full bg-transparent text-xs text-[#0B0B0C] placeholder-[#9EA3A9] focus:outline-none font-sans"
              />
            </div>
          </div>

          {/* Right: Role Eyebrow, Notifications & Profile */}
          <div className="flex items-center gap-3 sm:gap-4">
            <span className="hidden sm:inline-block text-[11px] font-bold uppercase tracking-[0.16em] text-[#55595F] font-sans">
              {roleLabel}
            </span>

            <NotificationDropdown />

            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                aria-haspopup="menu"
                aria-expanded={profileOpen}
                className="rounded-full shadow-xs cursor-pointer hover:opacity-90 transition-opacity"
              >
                <span className="sr-only">Account menu</span>
                <Avatar src={user?.avatar} name={user?.name || "User"} size="sm" />
              </button>

              {profileOpen && (
                <div className="absolute top-[125%] right-0 w-56 rounded-[20px] glass-l3 border border-white/80 shadow-[0_16px_40px_rgba(11,11,12,0.12)] p-2 z-dropdown animate-in fade-in duration-200">
                  <div className="px-4 py-3 border-b border-black/10 mb-1">
                    <p className="font-bold text-sm text-[#0B0B0C] truncate">{user?.name || 'User'}</p>
                    <p className="text-xs text-[#55595F] truncate">{user?.email}</p>
                  </div>

                  {profilePath && (
                    <>
                      <Link
                        to={profilePath}
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-[#2A2D31] hover:bg-black/5 transition-colors"
                      >
                        <User size={15} /> My Profile
                      </Link>
                      <div className="h-px my-1 bg-black/10" />
                    </>
                  )}

                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-[#B42318] hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <LogOut size={15} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Work Area with Smooth Page Transition */}
        {/* Focusable so keyboard users can scroll it even on pages with no links or buttons. */}
        <main id="main-content" tabIndex={0} className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-8 pb-24 md:pb-8 relative z-panels focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink-950/30">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }}
            className="w-full"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      {/* ── Mobile Floating Glass Bottom Tab Bar (max 5 items) ── */}
      <nav
        aria-label="Dashboard mobile navigation"
        className="md:hidden fixed bottom-3 inset-x-3 z-nav flex items-center justify-around py-2 px-2 rounded-full glass-l3 border border-white/80 shadow-[0_12px_32px_rgba(11,11,12,0.12)] backdrop-blur-2xl"
      >
        {mobileTabItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to.endsWith('/dashboard') || to === '/admin'}
            onClick={() => setMobileMoreOpen(false)}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center py-1 px-3 rounded-full transition-all duration-200 min-w-[50px] ${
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
          aria-label="More navigation links"
          aria-expanded={mobileMoreOpen}
          className={`flex flex-col items-center justify-center py-1 px-3 rounded-full transition-all duration-200 min-w-[50px] cursor-pointer ${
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
            role="dialog"
            aria-modal="true"
            aria-label={`${roleLabel} menu`}
            className="glass-l3 w-full max-w-lg mx-auto rounded-t-[28px] border-t border-white/80 p-6 pb-20 shadow-2xl animate-in slide-in-from-bottom-full duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-bold font-sans text-[#0B0B0C] uppercase tracking-wider">
                {roleLabel} Options
              </h3>
              <button
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Close menu"
                className="text-[#55595F] hover:text-[#0B0B0C] p-2 rounded-full bg-black/5"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mb-5 font-sans">
              {navItems.map(({ label, to, icon: Icon }) => (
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
    </div>
  )
}

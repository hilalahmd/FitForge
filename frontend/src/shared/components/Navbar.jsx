import { useState, useEffect, useRef } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Menu, X, User, LogOut, Settings, CalendarDays, Bot, Sparkles, Salad, Search, Tag } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { homePathFor } from '../utils/navigation'
import Button from './Button'
import NotificationDropdown from './NotificationDropdown'

const PUBLIC_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Find Coach', to: '/trainers' },
  { label: 'Plans', to: '/plans' },
  { label: 'Diet AI', to: '/free-diet-plan' },
]

// Main client pages (top bar).
const CLIENT_LINKS = [
  { label: 'Today', to: '/dashboard' },
  { label: 'Plan', to: '/dashboard/plans' },
  { label: 'Nutrition', to: '/dashboard/nutrition' },
  { label: 'Food AI', to: '/dashboard/food-ai' },
  { label: 'Progress', to: '/dashboard/progress' },
  { label: 'Coach', to: '/dashboard/coach' },
  { label: 'Chat', to: '/dashboard/chat' },
]

// Everything else a client can open (account menu + mobile drawer).
const CLIENT_MENU = [
  { label: 'My Profile', to: '/dashboard/profile', icon: User },
  { label: 'Settings', to: '/dashboard/settings', icon: Settings },
  { label: 'Schedule', to: '/dashboard/schedule', icon: CalendarDays },
  { label: 'AI Assistant', to: '/dashboard/ai', icon: Bot },
  { label: 'Transformation Preview', to: '/transform-preview', icon: Sparkles },
  { label: 'Diet Plan Generator', to: '/free-diet-plan', icon: Salad },
  { label: 'Find a Coach', to: '/trainers', icon: Search },
  { label: 'Plans & Pricing', to: '/plans', icon: Tag },
]

const COACH_MENU = [{ label: 'My Profile', to: '/trainer/profile', icon: User }]

/** Account-menu links per role (admins and managers have no profile or settings page). */
const menuLinksFor = (role) => {
  if (role === 'user') return CLIENT_MENU
  if (role === 'trainer' || role === 'wellness_coach') return COACH_MENU
  return []
}

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)

  const location = useLocation()
  const navigate = useNavigate()
  const { user, role, logout } = useAuth()
  const [profileOpen, setProfileOpen] = useState(false)
  const profileDropdownRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target)) {
        setProfileOpen(false)
      }
    }
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setProfileOpen(false)
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  // Reset the menus when the page changes (state adjusted during render, not in an effect).
  const [lastPath, setLastPath] = useState(location.pathname)
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname)
    setHidden(false)
    setMenuOpen(false)
    setProfileOpen(false)
  }

  useEffect(() => {
    let lastScrollY = window.scrollY

    const handleScroll = () => {
      if (window.location.pathname === '/' || window.location.pathname === '/plans') return

      const currentScrollY = window.scrollY
      if (currentScrollY > lastScrollY && currentScrollY > 80) {
        setHidden(true)
      } else {
        setHidden(false)
      }
      lastScrollY = currentScrollY
      setScrolled(currentScrollY > 24)
    }

    const handleSlideChange = (e) => {
      if (e.detail?.slideIndex > 0) {
        setHidden(true)
      } else {
        setHidden(false)
      }
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('landingSlideChange', handleSlideChange)
    handleScroll()

    return () => {
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('landingSlideChange', handleSlideChange)
    }
  }, [])

  const isDashboard = location.pathname.startsWith('/dashboard') || location.pathname.startsWith('/admin') || location.pathname.startsWith('/trainer') || location.pathname.startsWith('/manager')
  const isClient = Boolean(user && role === 'user')
  const navLinks = isClient ? CLIENT_LINKS : PUBLIC_LINKS
  const menuLinks = user ? menuLinksFor(role) : []
  const dashboardPath = homePathFor(user)
  // Seven client links need more room than the four public ones.
  const wide = isClient ? 'xl' : 'lg'

  const handleLogout = async () => {
    setProfileOpen(false)
    setMenuOpen(false)
    await logout()
    navigate('/')
  }

  return (
    <header
      className={`fixed top-0 w-full z-nav transition-all duration-300 ease-editorial ${
        hidden ? '-translate-y-full' : 'translate-y-0'
      } ${
        scrolled || isDashboard
          ? 'bg-white/85 backdrop-blur-xl border-b border-black/10 shadow-[0_4px_20px_rgba(11,11,12,0.04)]'
          : 'bg-transparent border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className={`flex items-center justify-between transition-all duration-300 ${scrolled ? 'h-16' : 'h-20'}`}>
          {/* Brand Logo */}
          <div className="relative">
            <Link
              to="/"
              className="text-2xl font-black tracking-[-0.04em] font-syne text-[#0B0B0C] select-none hover:opacity-85 transition-opacity"
            >
              FITFORGE
            </Link>
          </div>

          {/* Center: Editorial Nav Links with '+' Separator */}
          <div className={`hidden ${wide === 'xl' ? 'xl:flex' : 'lg:flex'} items-center justify-center absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2`}>
            <nav
              aria-label="Main navigation"
              className={`flex items-center justify-center gap-4 px-6 py-2 rounded-full transition-all duration-200 ${
                scrolled
                  ? 'bg-black/5 text-[#0B0B0C]'
                  : 'bg-white/85 backdrop-blur-md border border-white/70 shadow-[0_2px_12px_rgba(11,11,12,0.06)] text-[#0B0B0C]'
              }`}
            >
              {navLinks.map(({ label, to }, index, arr) => (
                <div key={to} className="flex items-center gap-4">
                  <NavLink
                    to={to}
                    end={to === '/dashboard' || to === '/'}
                    className={({ isActive }) =>
                      `text-[12px] tracking-[0.12em] font-sans uppercase transition-colors font-bold ${
                        isActive ? 'text-[#111111]' : 'text-[#111111]/70 hover:text-[#111111]'
                      }`
                    }
                  >
                    {label}
                  </NavLink>
                  {index < arr.length - 1 && (
                    <span aria-hidden="true" className="text-[12px] select-none font-bold text-black/20">+</span>
                  )}
                </div>
              ))}
            </nav>
          </div>

          {/* Right: Notifications / Actions / Account / Mobile menu */}
          <div className="flex items-center justify-end gap-2 sm:gap-3 flex-1">
            {user && <NotificationDropdown />}

            <div className="hidden md:flex items-center gap-3">
              {user ? (
                <>
                  <button
                    onClick={() => navigate(dashboardPath)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[12px] font-bold uppercase tracking-[0.15em] font-sans text-[#111111] hover:opacity-75 transition-opacity cursor-pointer"
                  >
                    Dashboard
                  </button>

                  {/* Account Dropdown */}
                  <div className="relative" ref={profileDropdownRef}>
                    <button
                      onClick={() => setProfileOpen(!profileOpen)}
                      aria-label="Account menu"
                      aria-haspopup="menu"
                      aria-expanded={profileOpen}
                      className="flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-full transition-colors cursor-pointer bg-black/5 hover:bg-black/10 border border-black/10 text-[#111111]"
                    >
                      <User size={18} aria-hidden="true" />
                    </button>

                    {profileOpen && (
                      <div className="absolute top-[125%] right-0 w-64 rounded-[20px] glass-l3 border border-white/80 shadow-[0_16px_40px_rgba(11,11,12,0.12)] p-2 z-dropdown animate-in fade-in duration-200 [mix-blend-mode:normal] text-[#0B0B0C]">
                        <div className="px-4 py-3 border-b border-black/10 mb-1">
                          <p className="font-bold text-sm text-[#0B0B0C] font-sans truncate">
                            {user?.name || 'User'}
                          </p>
                          <p className="text-xs text-[#55595F] font-sans truncate">
                            {user?.email}
                          </p>
                        </div>

                        {menuLinks.map(({ label, to, icon: Icon }) => (
                          <Link
                            key={to}
                            to={to}
                            onClick={() => setProfileOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-[#2A2D31] hover:bg-black/5 hover:text-[#0B0B0C] transition-colors"
                          >
                            <Icon size={15} aria-hidden="true" /> {label}
                          </Link>
                        ))}

                        {menuLinks.length > 0 && <div className="h-px my-1 bg-black/10" />}

                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-[#B42318] hover:bg-red-500/10 transition-colors cursor-pointer"
                        >
                          <LogOut size={15} aria-hidden="true" /> Sign Out
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <Link
                    to="/auth/login"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[12px] font-bold uppercase tracking-[0.15em] font-sans text-[#111111] hover:opacity-75 transition-colors"
                  >
                    Log In
                  </Link>

                  <Button
                    onClick={() => navigate('/auth/register')}
                    variant="primary"
                    size="sm"
                  >
                    Get Started
                  </Button>
                </>
              )}
            </div>

            {/* Mobile / tablet menu button (shown whenever the centre links are hidden) */}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className={`${wide === 'xl' ? 'xl:hidden' : 'lg:hidden'} p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-black/5 hover:bg-black/10 text-[#0B0B0C] transition-colors cursor-pointer`}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <>
          <div
            className={`${wide === 'xl' ? 'xl:hidden' : 'lg:hidden'} fixed inset-0 top-[100%] bg-black/40 backdrop-blur-sm z-40 animate-in fade-in`}
            onClick={() => setMenuOpen(false)}
          />
          <nav
            aria-label="Menu"
            className={`${wide === 'xl' ? 'xl:hidden' : 'lg:hidden'} absolute top-full left-0 w-full max-h-[calc(100dvh-5rem)] overflow-y-auto p-6 flex flex-col gap-1 glass-l3 border-b border-black/10 shadow-2xl z-50 animate-in slide-in-from-top-2`}
          >
            {navLinks.map(({ label, to }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/dashboard' || to === '/'}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `text-sm font-bold uppercase tracking-widest py-2.5 min-h-[44px] flex items-center font-sans transition-colors ${
                    isActive ? 'text-[#0B0B0C] font-black' : 'text-[#55595F] hover:text-[#0B0B0C]'
                  }`
                }
              >
                {label}
              </NavLink>
            ))}

            {menuLinks.length > 0 && (
              <>
                <div className="h-px bg-black/10 my-2" />
                {menuLinks.map(({ label, to, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `text-xs font-bold uppercase tracking-widest py-2 min-h-[44px] flex items-center gap-2.5 font-sans transition-colors ${
                        isActive ? 'text-[#0B0B0C]' : 'text-[#55595F] hover:text-[#0B0B0C]'
                      }`
                    }
                  >
                    <Icon size={15} aria-hidden="true" /> {label}
                  </NavLink>
                ))}
              </>
            )}

            <div className="h-px bg-black/10 my-2" />

            {user ? (
              <div className="flex flex-col gap-2">
                <Button
                  onClick={() => {
                    setMenuOpen(false)
                    navigate(dashboardPath)
                  }}
                  variant="primary"
                  size="md"
                  fullWidth
                >
                  Go to Dashboard
                </Button>
                <Button
                  onClick={handleLogout}
                  variant="ghost"
                  size="sm"
                  fullWidth
                >
                  Sign Out
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                <Button
                  onClick={() => {
                    setMenuOpen(false)
                    navigate('/auth/login')
                  }}
                  variant="secondary"
                  size="md"
                  fullWidth
                >
                  Log In
                </Button>
                <Button
                  onClick={() => {
                    setMenuOpen(false)
                    navigate('/auth/register')
                  }}
                  variant="primary"
                  size="md"
                  fullWidth
                >
                  Get Started
                </Button>
              </div>
            )}
          </nav>
        </>
      )}
    </header>
  )
}

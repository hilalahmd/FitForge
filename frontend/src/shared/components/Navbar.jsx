import { useState, useEffect, useRef } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Menu, X, User, LogOut } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Button from './Button'

const getNavLinks = (user, role) => {
  if (user && role === 'user') {
    return [
      { label: 'Home', to: '/' },
      { label: 'Today', to: '/dashboard' },
      { label: 'Plan', to: '/dashboard/plans' },
      { label: 'Coach', to: '/dashboard/coach' },
      { label: 'Nutrition', to: '/dashboard/nutrition' },
      { label: 'Food AI', to: '/dashboard/food-ai' },
      { label: 'Progress', to: '/dashboard/progress' }
    ]
  }

  return [
    { label: 'Home', to: '/' },
    { label: 'Find Coach', to: '/trainers' },
    { label: 'Plans', to: '/plans' },
    { label: 'Diet AI', to: '/free-diet-plan' },
  ]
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
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    setHidden(false)
    setMenuOpen(false)
  }, [location.pathname])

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

  const isHome = location.pathname === '/' || location.pathname === '/trainers' || location.pathname === '/plans'
  const isDashboard = location.pathname.startsWith('/dashboard') || location.pathname.startsWith('/admin') || location.pathname.startsWith('/trainer') || location.pathname.startsWith('/manager')
  const navLinks = getNavLinks(user, role)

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
              className="text-2xl font-black tracking-[-0.04em] font-['Syne'] text-[#0B0B0C] select-none hover:opacity-85 transition-opacity"
            >
              FITFORGE
            </Link>
          </div>

          {/* Center: Editorial Nav Links with '+' Separator */}
          <div className="hidden lg:flex items-center justify-center absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2">
            <nav className={`flex items-center justify-center gap-6 px-6 py-2 rounded-full transition-all duration-200 ${
              scrolled
                ? 'bg-black/5 text-[#0B0B0C]'
                : 'bg-white/85 backdrop-blur-md border border-white/70 shadow-[0_2px_12px_rgba(11,11,12,0.06)] text-[#0B0B0C]'
            }`}>
              {navLinks.map(({ label, to }, index, arr) => (
                <div key={to} className="flex items-center gap-6">
                  <NavLink
                    to={to}
                    end={to === '/dashboard' || to === '/'}
                    className={({ isActive }) =>
                      `text-[10px] tracking-[0.15em] font-['Inter_Tight'] uppercase transition-colors font-bold ${
                        isActive ? 'text-[#111111]' : 'text-[#111111]/70 hover:text-[#111111]'
                      }`
                    }
                  >
                    {label}
                  </NavLink>
                  {index < arr.length - 1 && (
                    <span className="text-[10px] select-none font-bold text-black/20">+</span>
                  )}
                </div>
              ))}
            </nav>
          </div>

          {/* Right: Actions / Auth / Profile */}
          <div className="hidden md:flex items-center justify-end gap-5 flex-1">
            {user ? (
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    const dashboardUrl =
                      role === 'admin'
                        ? '/admin'
                        : role === 'manager'
                        ? '/manager/dashboard'
                        : role === 'user'
                        ? '/dashboard'
                        : '/trainer/dashboard'
                    navigate(dashboardUrl)
                  }}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[11px] font-bold uppercase tracking-[0.15em] font-['Inter_Tight'] text-[#111111] hover:opacity-75 transition-opacity cursor-pointer"
                >
                  Dashboard
                </button>

                {/* Profile Avatar Dropdown */}
                <div className="relative" ref={profileDropdownRef}>
                  <button
                    onClick={() => setProfileOpen(!profileOpen)}
                    aria-label="User profile menu"
                    className={`flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-full transition-colors cursor-pointer ${
                      !scrolled
                        ? 'bg-black/5 hover:bg-black/10 border border-black/10 text-[#111111]'
                        : 'bg-black/5 hover:bg-black/10 border border-black/10 text-[#111111]'
                    }`}
                  >
                    <User size={18} />
                  </button>

                  {profileOpen && (
                    <div className="absolute top-[125%] right-0 w-60 rounded-[20px] glass-l3 border border-white/80 shadow-[0_16px_40px_rgba(11,11,12,0.12)] p-2 z-dropdown animate-in fade-in duration-200 [mix-blend-mode:normal] text-[#0B0B0C]">
                      <div className="px-4 py-3 border-b border-black/10 mb-1">
                        <p className="font-bold text-sm text-[#0B0B0C] font-['Inter_Tight'] truncate">
                          {user?.name || 'User'}
                        </p>
                        <p className="text-xs text-[#55595F] font-['Inter_Tight'] truncate">
                          {user?.email}
                        </p>
                      </div>

                      <Link
                        to={
                          role === 'trainer' || role === 'wellness_coach'
                            ? '/trainer/profile'
                            : role === 'admin'
                            ? '/admin'
                            : '/dashboard/profile'
                        }
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-[#2A2D31] hover:bg-black/5 hover:text-[#0B0B0C] transition-colors"
                      >
                        <User size={15} /> My Profile
                      </Link>

                      <div className="h-px my-1 bg-black/10" />

                      <button
                        onClick={async () => {
                          setProfileOpen(false)
                          await logout()
                          navigate('/')
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-[#B42318] hover:bg-red-500/10 transition-colors cursor-pointer"
                      >
                        <LogOut size={15} /> Sign Out
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <Link
                  to="/auth/login"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[11px] font-bold uppercase tracking-[0.15em] font-['Inter_Tight'] text-[#111111] hover:opacity-75 transition-colors"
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
              </div>
            )}
          </div>

          {/* Mobile Menu Hamburger */}
          <div className="ml-auto md:hidden flex items-center gap-2">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-black/5 hover:bg-black/10 text-[#0B0B0C] transition-colors cursor-pointer"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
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
            className="md:hidden fixed inset-0 top-[100%] bg-black/40 backdrop-blur-sm z-40 animate-in fade-in"
            onClick={() => setMenuOpen(false)}
          />
          <div className="md:hidden absolute top-full left-0 w-full p-6 flex flex-col gap-3 glass-l3 border-b border-black/10 shadow-2xl z-50 animate-in slide-in-from-top-2">
            {navLinks.map(({ label, to }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `text-sm font-bold uppercase tracking-widest py-2.5 min-h-[44px] flex items-center font-['Inter_Tight'] transition-colors ${
                    isActive ? 'text-[#0B0B0C] font-black' : 'text-[#55595F] hover:text-[#0B0B0C]'
                  }`
                }
              >
                {label}
              </NavLink>
            ))}

            <div className="h-px bg-black/10 my-2" />

            {user ? (
              <div className="flex flex-col gap-2">
                <Button
                  onClick={() => {
                    setMenuOpen(false)
                    navigate(role === 'admin' ? '/admin' : role === 'manager' ? '/manager/dashboard' : role === 'user' ? '/dashboard' : '/trainer/dashboard')
                  }}
                  variant="primary"
                  size="md"
                  fullWidth
                >
                  Go to Dashboard
                </Button>
                <Button
                  onClick={async () => {
                    setMenuOpen(false)
                    await logout()
                    navigate('/')
                  }}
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
          </div>
        </>
      )}
    </header>
  )
}

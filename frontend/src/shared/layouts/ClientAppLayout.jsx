import { Outlet, Link, useLocation } from 'react-router-dom'
import { Bot } from 'lucide-react'
import { motion } from 'framer-motion'
import Navbar from '../components/Navbar'

export default function ClientAppLayout() {
  const location = useLocation()
  const isDashboardHero = location.pathname === '/dashboard'
  // The floating assistant button would cover the message box / call controls on these screens.
  const hideFab = /^\/dashboard\/(ai|chat|video)(\/|$)/.test(location.pathname)

  return (
    <div className="flex flex-col min-h-[100dvh] h-[100dvh] overflow-hidden text-ink-950 font-sans selection:bg-ink-950 selection:text-white relative bg-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 z-[999] px-4 py-2 bg-ink-950 text-white rounded-pill text-xs font-bold uppercase tracking-wider shadow-lg"
      >
        Skip to content
      </a>
      {/* ── Athlete Hero Image — Only on /dashboard hero per Hard Rule 5 ── */}
      {isDashboardHero && (
        <div 
          className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none flex items-end justify-end" 
          aria-hidden="true"
        >
          {/* Directional contrast scrim so text on left has 100% readability */}
          <div 
            className="absolute inset-0 pointer-events-none z-10"
            style={{
              background: 'linear-gradient(to right, rgb(var(--canvas-scrim-rgb)) 0%, rgb(var(--canvas-scrim-rgb) / 0.92) 44%, rgb(var(--canvas-scrim-rgb) / 0.3) 78%, rgb(var(--canvas-scrim-rgb) / 0.6) 100%)'
            }}
          />
          <div className="h-[75%] sm:h-[85%] lg:h-[92%] w-auto max-w-[56%] flex items-end justify-end pr-2 md:pr-8 pointer-events-none">
            <img 
              src="/images/hero/hero-athlete-cutout.webp" 
              alt="" 
              loading="eager"
              decoding="async"
              className="h-full w-auto object-contain object-bottom pointer-events-none select-none opacity-50 lg:opacity-75"
            />
          </div>
        </div>
      )}

      {/* ── Top Editorial Navigation ── */}
      <Navbar />

      {/* ── Main Dashboard & Client Pages Container ── */}
      <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto relative w-full pt-20 z-10 focus:outline-none">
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

      {/* ── Floating AI assistant button (hidden where it would cover controls) ── */}
      {!hideFab && (
      <Link
        to="/dashboard/ai"
        aria-label="Ask FitForge AI"
        className="fixed bottom-6 right-6 z-fab flex items-center justify-center w-14 h-14 rounded-full bg-ink-950 text-white shadow-elevated hover:scale-105 active:scale-95 transition-all duration-200 group"
        title="Ask FitForge AI"
      >
        <div className="absolute inset-0 rounded-full bg-black motion-safe:animate-ping opacity-15 pointer-events-none" aria-hidden="true" />
        <Bot
          size={22}
          strokeWidth={2}
          className="relative z-10 group-hover:rotate-12 transition-transform duration-200"
          aria-hidden="true"
        />
      </Link>
      )}
    </div>
  )
}

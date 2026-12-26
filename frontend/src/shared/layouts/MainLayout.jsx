import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'

export default function MainLayout() {
  const location = useLocation()

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [location.pathname])

  const isHome = location.pathname === '/' || location.pathname === '/trainers' || location.pathname === '/plans'

  return (
    <div className="flex flex-col min-h-screen text-ink-950 font-sans selection:bg-ink-950 selection:text-white">
      {/* Accessible skip link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 z-[999] px-4 py-2 bg-ink-950 text-white rounded-pill text-xs font-bold uppercase tracking-wider shadow-lg"
      >
        Skip to content
      </a>

      <Navbar />

      <main id="main-content" className={`flex-1 ${!isHome ? 'pt-20' : ''}`}>
        {isHome ? (
          <div className="w-full">
            <Outlet />
          </div>
        ) : (
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }}
            className="w-full"
          >
            <Outlet />
          </motion.div>
        )}
      </main>

      {!isHome && <Footer />}
    </div>
  )
}

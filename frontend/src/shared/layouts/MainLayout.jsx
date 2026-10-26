import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'

export default function MainLayout() {
  const location = useLocation()

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [location.pathname])

  // On the home page, trainers page, and plans page, content flows under the transparent navbar
  const isHome = location.pathname === '/' || location.pathname === '/trainers' || location.pathname === '/plans'

  return (
    <div className="flex flex-col min-h-screen bg-canvas text-[#0B0B0C] font-['Inter_Tight'] selection:bg-[#0B0B0C] selection:text-white">
      {/* Accessible skip link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 z-[999] px-4 py-2 bg-[#0B0B0C] text-white rounded-full text-xs font-bold uppercase tracking-wider shadow-lg"
      >
        Skip to content
      </a>

      <Navbar />

      <main id="main-content" className={`flex-1 ${!isHome ? 'pt-20' : ''}`}>
        <Outlet />
      </main>

      {!isHome && <Footer />}
    </div>
  )
}

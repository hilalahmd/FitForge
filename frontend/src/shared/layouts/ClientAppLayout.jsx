import { Outlet, Link, useLocation } from 'react-router-dom'
import { Bot } from 'lucide-react'
import Navbar from '../components/Navbar'

export default function ClientAppLayout() {
  const location = useLocation()
  const isDashboardHero = location.pathname === '/dashboard'

  return (
    <div className="flex flex-col min-h-[100dvh] h-[100dvh] overflow-hidden text-[#0B0B0C] font-['Inter_Tight'] selection:bg-[#0B0B0C] selection:text-white relative bg-canvas">
      {/* ── Athlete Hero Image — Only on /dashboard hero per Hard Rule 5 ── */}
      {isDashboardHero && (
        <div 
          className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none" 
          aria-hidden="true"
        >
          <img 
            src="/images/hero/hero-athlete-cutout.png" 
            alt="" 
            loading="eager"
            decoding="async"
            className="w-full h-full object-cover scale-105 origin-center pointer-events-none"
            style={{ objectPosition: '60% center' }}
          />
        </div>
      )}

      {/* ── Top Editorial Navigation ── */}
      <Navbar />

      {/* ── Main Dashboard & Client Pages Container (Plan, Coach, Nutrition, Food AI, Progress) ── */}
      <main className="flex-1 overflow-y-auto relative w-full pt-20 z-10">
        <Outlet />
      </main>

      {/* ── Floating AI Robot FAB ── */}
      <Link
        to="/dashboard/ai"
        aria-label="Ask FitForge AI"
        className="fixed bottom-6 right-6 z-fab flex items-center justify-center w-14 h-14 rounded-full bg-[#0B0B0C] text-white shadow-[0_12px_32px_rgba(11,11,12,0.3)] hover:scale-105 active:scale-95 transition-all duration-200 group"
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

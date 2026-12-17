import { Outlet, Link, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'

export default function AuthLayout() {
  const location = useLocation()

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-4 py-12 text-[#0B0B0C] font-['Inter_Tight'] selection:bg-[#0B0B0C] selection:text-white">
      <div className="w-full max-w-md relative z-10">
        {/* Brand Wordmark & Meta Header */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-block hover:opacity-85 transition-opacity">
            <span className="text-3xl sm:text-4xl font-black tracking-[-0.04em] text-[#0B0B0C] font-['Syne'] uppercase">
              FITFORGE
            </span>
          </Link>
          <p className="mt-2 text-[11px] text-[#55595F] tracking-[0.24em] uppercase font-bold font-['Inter_Tight']">
            CONNECT · TRAIN · TRANSFORM
          </p>
        </div>

        {/* Centered Frosted-Glass L3 Card with Framer Motion Page Transition */}
        <div className="glass-l3 border border-white/80 shadow-elevated rounded-[28px] p-6 sm:p-10 relative overflow-hidden">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }}
          >
            <Outlet />
          </motion.div>
        </div>
      </div>
    </div>
  )
}

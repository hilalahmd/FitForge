import { Outlet, Link } from 'react-router-dom'

export default function AuthLayout() {
  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-4 py-12 text-[#0B0B0C] font-['Inter_Tight'] selection:bg-[#0B0B0C] selection:text-white">
      <div className="w-full max-w-md relative z-10 animate-in fade-in duration-300">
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

        {/* Centered Frosted-Glass L3 Card */}
        <div className="glass-l3 border border-white/80 shadow-[0_24px_64px_rgba(11,11,12,0.14)] rounded-[28px] p-6 sm:p-10 relative overflow-hidden">
          <Outlet />
        </div>
      </div>
    </div>
  )
}

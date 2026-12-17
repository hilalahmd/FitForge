import { Link } from 'react-router-dom'
import { Lock } from 'lucide-react'

/** Upgrade prompt shown in place of a paid feature. */
export default function PlanRequiredNotice({
  title = 'Part of a coaching plan',
  message = 'This feature needs an active coaching plan.',
  className = ''
}) {
  return (
    <div className={`glass-l2 rounded-[24px] p-8 text-center flex flex-col items-center ${className}`} role="status">
      <div className="w-14 h-14 rounded-full bg-ink-950 text-white flex items-center justify-center mb-4" aria-hidden="true">
        <Lock size={22} />
      </div>
      <h2 className="text-xl font-bold text-ink-950 mb-2">{title}</h2>
      <p className="text-sm text-ink-500 max-w-sm mb-6 leading-relaxed">{message}</p>
      <Link
        to="/plans"
        className="inline-flex items-center justify-center h-11 px-6 rounded-full bg-[#0B0B0C] text-white text-xs font-bold uppercase tracking-[0.14em] hover:bg-[#2A2D31] transition-colors"
      >
        See plans
      </Link>
    </div>
  )
}

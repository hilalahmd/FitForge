import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'
import { useState, useEffect } from 'react'

export default function Toast({ message, type = 'success', duration = 3500, onClose }) {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const t = setTimeout(() => {
      setVisible(false)
      onClose?.()
    }, duration)
    return () => clearTimeout(t)
  }, [duration, onClose])

  if (!visible) return null

  const icons = {
    success: <CheckCircle2 size={18} className="text-status-success shrink-0" />,
    error:   <AlertCircle size={18} className="text-status-danger shrink-0" />,
    warning: <AlertCircle size={18} className="text-status-warning shrink-0" />,
    info:    <Info size={18} className="text-white shrink-0" />
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-toast flex items-center gap-3 px-5 py-3 rounded-pill bg-ink-950 text-white border border-white/20 shadow-elevated backdrop-blur-xl animate-in slide-in-from-bottom-3 duration-200"
    >
      {icons[type] || icons.info}
      <span className="text-[13px] font-medium font-sans pr-2">{message}</span>
      <button
        onClick={() => { setVisible(false); onClose?.() }}
        aria-label="Dismiss notification"
        className="text-white/60 hover:text-white transition-colors cursor-pointer"
      >
        <X size={14} />
      </button>
    </div>
  )
}

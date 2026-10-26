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
    success: <CheckCircle2 size={18} className="text-[#067647] shrink-0" />,
    error:   <AlertCircle size={18} className="text-[#B42318] shrink-0" />,
    warning: <AlertCircle size={18} className="text-[#93370D] shrink-0" />,
    info:    <Info size={18} className="text-white shrink-0" />
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-toast flex items-center gap-3 px-5 py-3 rounded-full bg-[#0B0B0C] text-white border border-white/20 shadow-[0_12px_32px_rgba(11,11,12,0.35)] backdrop-blur-xl animate-in slide-in-from-bottom-3 duration-200"
    >
      {icons[type] || icons.info}
      <span className="text-[13px] font-medium font-['Inter_Tight'] pr-2">{message}</span>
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

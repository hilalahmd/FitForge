import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'

export default function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  size = 'md',
  className = ''
}) {
  const modalRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }

    document.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  const sizes = {
    sm: 'md:max-w-md',
    md: 'md:max-w-xl',
    lg: 'md:max-w-2xl',
    xl: 'md:max-w-4xl',
    full: 'md:max-w-6xl'
  }

  return (
    <div
      className="fixed inset-0 z-modal flex items-end md:items-center justify-center p-0 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? 'modal-title' : undefined}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-300 animate-in fade-in"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal / Mobile Bottom Sheet */}
      <div
        ref={modalRef}
        className={`
          relative w-full ${sizes[size] || sizes.md}
          bg-[rgba(255,255,255,0.92)] backdrop-blur-[32px]
          border border-[rgba(255,255,255,0.7)]
          shadow-[0_24px_64px_rgba(11,11,12,0.18)]
          rounded-t-[28px] md:rounded-[28px]
          max-h-[90dvh] flex flex-col
          overflow-hidden z-10
          animate-in slide-in-from-bottom-8 md:slide-in-from-bottom-4 duration-300
          ${className}
        `}
      >
        {/* Mobile Drag Handle */}
        <div className="md:hidden flex justify-center pt-3 pb-1" aria-hidden="true">
          <div className="w-10 h-1 rounded-full bg-black/20" />
        </div>

        {/* Header */}
        {title && (
          <div className="flex items-center justify-between px-6 py-4 md:py-5 border-b border-black/10 shrink-0">
            <div>
              <h3
                id="modal-title"
                className="text-lg md:text-xl font-bold font-['Inter_Tight'] text-[#0B0B0C] tracking-tight"
              >
                {title}
              </h3>
              {subtitle && (
                <p className="text-xs text-[#55595F] mt-0.5">{subtitle}</p>
              )}
            </div>
            <button
              onClick={onClose}
              aria-label="Close dialog"
              className="flex items-center justify-center w-8 h-8 rounded-full bg-black/5 hover:bg-black/10 text-[#2A2D31] transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto overscroll-contain flex-1 text-[#0B0B0C]">
          {children}
        </div>
      </div>
    </div>
  )
}

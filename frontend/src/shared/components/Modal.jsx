import { X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'

/** Open modals, innermost last: only the top one reacts to Escape and Tab. */
const openStack = []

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
  const titleId = useId()

  // Keep the latest onClose without re-running the focus effect on every render.
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose }, [onClose])

  // Escape closes; Tab stays inside the dialog; focus moves in on open and returns on close.
  useEffect(() => {
    if (!isOpen) return undefined
    const token = {}
    openStack.push(token)
    const isTop = () => openStack[openStack.length - 1] === token
    const previouslyFocused = document.activeElement
    const focusables = () => [...(modalRef.current?.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ) || [])].filter(el => el.offsetParent !== null || el === document.activeElement)

    // Focus the first field (or autofocus element) if focus is not already inside.
    const t = setTimeout(() => {
      if (!modalRef.current || modalRef.current.contains(document.activeElement)) return
      const auto = modalRef.current.querySelector('[autofocus], input, select, textarea')
      ;(auto || focusables()[0] || modalRef.current).focus()
    }, 0)

    const handleKeyDown = (e) => {
      if (!isTop() || e.defaultPrevented) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onCloseRef.current?.()
      } else if (e.key === 'Tab') {
        const items = focusables()
        if (!items.length) return
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      clearTimeout(t)
      openStack.splice(openStack.indexOf(token), 1)
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = prevOverflow
      previouslyFocused?.focus?.()
    }
  }, [isOpen])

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
      aria-labelledby={title ? titleId : undefined}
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
        tabIndex={-1}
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
                id={titleId}
                className="text-lg md:text-xl font-bold font-sans text-[#0B0B0C] tracking-tight"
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

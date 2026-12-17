import { createContext, useContext, useState, useCallback, useEffect, useRef, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle2, AlertCircle, Info, X, AlertTriangle, ShieldAlert } from 'lucide-react'

const ToastContext = createContext(null)

export const useToast = () => useContext(ToastContext)

export const useConfirm = () => {
  const ctx = useContext(ToastContext)
  return ctx?.confirm || (() => Promise.resolve(false))
}

export let globalToast = null

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([])
  const [confirmDialog, setConfirmDialog] = useState(null)

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const addToast = useCallback((message, type = 'info') => {
    const id = Math.random().toString(36).substring(2, 9)
    setToasts((prev) => [...prev, { id, message, type }])

    setTimeout(() => {
      removeToast(id)
    }, 4000)
  }, [removeToast])

  // Stable across renders, so pages can use it in effect and socket dependency lists.
  const toast = useMemo(() => ({
    success: (msg) => addToast(msg, 'success'),
    error: (msg) => addToast(msg, 'error'),
    info: (msg) => addToast(msg, 'info'),
    warning: (msg) => addToast(msg, 'warning')
  }), [addToast])

  // ── Premium Promise-Based Confirmation Dialog ──
  const confirm = useCallback(({
    title = 'Confirm Action',
    message = 'Are you sure you want to proceed?',
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    type = 'danger'
  } = {}) => {
    return new Promise((resolve) => {
      setConfirmDialog({
        title,
        message,
        confirmText,
        cancelText,
        type,
        resolve: (value) => {
          setConfirmDialog(null)
          resolve(value)
        }
      })
    })
  }, [])

  // Confirm dialog keyboard rules: Cancel has focus when it opens, Escape cancels,
  // Enter only activates the focused button (it never confirms by itself), Tab stays inside,
  // and focus returns to where it was when the dialog closes.
  const cancelRef = useRef(null)
  const dialogRef = useRef(null)
  useEffect(() => {
    if (!confirmDialog) return undefined
    const previouslyFocused = document.activeElement
    cancelRef.current?.focus()

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        confirmDialog.resolve(false)
      } else if (e.key === 'Tab' && dialogRef.current) {
        e.stopImmediatePropagation()
        const items = [...dialogRef.current.querySelectorAll('button')]
        const i = items.indexOf(document.activeElement)
        e.preventDefault()
        const next = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : (i + 1) % items.length
        items[next]?.focus()
      }
    }

    // Capture phase on window runs before the Modal listeners on document.
    window.addEventListener('keydown', handleKeyDown, true)
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true)
      previouslyFocused?.focus?.()
    }
  }, [confirmDialog])

  useEffect(() => {
    globalToast = toast

    // Intercept native browser alert calls and convert to editorial toasts
    window.alert = (msg) => {
      if (typeof msg === 'string') {
        const lower = msg.toLowerCase()
        if (lower.includes('error') || lower.includes('fail') || lower.includes('invalid') || lower.includes('required')) {
          toast.error(msg)
        } else if (lower.includes('success') || lower.includes('thank') || lower.includes('saved')) {
          toast.success(msg)
        } else if (lower.includes('warn') || lower.includes('caution')) {
          toast.warning(msg)
        } else {
          toast.info(msg)
        }
      } else {
        toast.info(String(msg))
      }
    }
  }, [toast])

  const icons = {
    success: <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />,
    error:   <AlertCircle size={16} className="text-rose-400 shrink-0" />,
    warning: <AlertTriangle size={16} className="text-amber-400 shrink-0" />,
    info:    <Info size={16} className="text-sky-400 shrink-0" />
  }

  const contextValue = useMemo(() => ({ ...toast, toast, confirm }), [toast, confirm])

  return (
    <ToastContext.Provider value={contextValue}>
      {children}

      {/* ── 1. Production-Grade Editorial Toast Notifications ── */}
      <div
        className="fixed top-6 left-1/2 -translate-x-1/2 z-[9999] flex flex-col items-center gap-2 pointer-events-none max-w-[92vw]"
        aria-live="polite"
        role="region"
      >
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: -24, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.94, transition: { duration: 0.15 } }}
              layout
              className="pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-[#0B0B0C]/95 text-white border border-white/15 shadow-[0_16px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl"
            >
              {icons[t.type] || icons.info}
              <p className="text-xs font-semibold font-sans leading-tight select-none tracking-tight">
                {t.message}
              </p>
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                aria-label="Close notification"
                className="ml-1 text-white/50 hover:text-white transition-colors cursor-pointer shrink-0 p-0.5 rounded-full hover:bg-white/10"
              >
                <X size={13} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* ── 2. Production-Grade Custom Confirmation Modal ── */}
      <AnimatePresence>
        {confirmDialog && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => confirmDialog.resolve(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />

            {/* Modal Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              transition={{ type: 'spring', damping: 26, stiffness: 340 }}
              ref={dialogRef}
              className="relative w-full max-w-sm bg-white border border-black/10 rounded-[24px] p-6 sm:p-7 shadow-[0_24px_64px_rgba(11,11,12,0.25)] text-ink-950"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-dialog-title"
              aria-describedby="confirm-dialog-desc"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
                      confirmDialog.type === 'danger' ? 'bg-[#FEF3F2] text-[#B42318]' : 'bg-black/5 text-ink-950'
                    }`}
                    aria-hidden="true"
                  >
                    {confirmDialog.type === 'danger' ? <ShieldAlert size={22} strokeWidth={2.2} /> : <AlertTriangle size={22} strokeWidth={2.2} />}
                  </div>

                  <button
                    type="button"
                    onClick={() => confirmDialog.resolve(false)}
                    className="p-2 rounded-full text-[#55595F] hover:text-ink-950 hover:bg-black/5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-950"
                    aria-label="Close"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <h3 id="confirm-dialog-title" className="text-lg font-black font-syne tracking-tight uppercase">
                    {confirmDialog.title}
                  </h3>
                  <p id="confirm-dialog-desc" className="text-sm text-[#3F4247] leading-relaxed">
                    {confirmDialog.message}
                  </p>
                </div>

                <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
                  <button
                    ref={cancelRef}
                    type="button"
                    onClick={() => confirmDialog.resolve(false)}
                    className="px-5 py-2.5 min-h-[44px] rounded-full text-xs font-bold uppercase tracking-wider text-ink-950 bg-white border border-black/15 hover:bg-black/5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-ink-950"
                  >
                    {confirmDialog.cancelText}
                  </button>

                  <button
                    type="button"
                    onClick={() => confirmDialog.resolve(true)}
                    className={`px-5 py-2.5 min-h-[44px] rounded-full text-xs font-bold uppercase tracking-wider text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                      confirmDialog.type === 'danger'
                        ? 'bg-[#B42318] hover:bg-[#912018] focus-visible:ring-[#B42318]'
                        : 'bg-ink-950 hover:bg-[#2A2D31] focus-visible:ring-ink-950'
                    }`}
                  >
                    {confirmDialog.confirmText}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </ToastContext.Provider>
  )
}

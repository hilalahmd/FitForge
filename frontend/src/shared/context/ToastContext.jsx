import React, { createContext, useContext, useState, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

export const useToast = () => useContext(ToastContext)

export let globalToast = null

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([])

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

  const toast = {
    success: (msg) => addToast(msg, 'success'),
    error: (msg) => addToast(msg, 'error'),
    info: (msg) => addToast(msg, 'info'),
    warning: (msg) => addToast(msg, 'warning')
  }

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
  }, [addToast])

  const icons = {
    success: <CheckCircle2 size={18} className="text-[#067647] shrink-0" />,
    error:   <AlertCircle size={18} className="text-[#B42318] shrink-0" />,
    warning: <AlertCircle size={18} className="text-[#93370D] shrink-0" />,
    info:    <Info size={18} className="text-white shrink-0" />
  }

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        className="fixed top-6 left-1/2 -translate-x-1/2 z-toast flex flex-col items-center gap-2.5 pointer-events-none max-w-[90vw]"
        aria-live="polite"
        role="region"
      >
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95, transition: { duration: 0.15 } }}
              layout
              className="pointer-events-auto flex items-center gap-3 px-5 py-3 rounded-full bg-[#0B0B0C] text-white border border-white/20 shadow-[0_16px_40px_rgba(11,11,12,0.35)] backdrop-blur-xl"
            >
              {icons[t.type] || icons.info}
              <p className="text-[13px] font-medium font-['Inter_Tight'] leading-tight select-none">
                {t.message}
              </p>
              <button
                onClick={() => removeToast(t.id)}
                aria-label="Close notification"
                className="ml-2 text-white/60 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <X size={14} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

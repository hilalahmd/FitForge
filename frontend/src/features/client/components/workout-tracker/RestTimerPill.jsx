import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Timer, X, Plus } from 'lucide-react'

export default function RestTimerPill({ initialSeconds = 60, onComplete, onClose }) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds)
  const [totalSeconds, setTotalSeconds] = useState(initialSeconds)

  useEffect(() => {
    setSecondsLeft(initialSeconds)
    setTotalSeconds(initialSeconds)
  }, [initialSeconds])

  useEffect(() => {
    if (secondsLeft <= 0) {
      if (onComplete) onComplete()
      return
    }

    const timer = setInterval(() => {
      setSecondsLeft(prev => prev - 1)
    }, 1000)

    return () => clearInterval(timer)
  }, [secondsLeft, onComplete])

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60)
    const rem = secs % 60
    return `${mins}:${rem < 10 ? '0' : ''}${rem}`
  }

  const addTime = (secs) => {
    setSecondsLeft(prev => prev + secs)
    setTotalSeconds(prev => prev + secs)
  }

  const progress = totalSeconds > 0 ? (secondsLeft / totalSeconds) * 100 : 0

  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 30, scale: 0.95 }}
      className="fixed bottom-6 right-6 z-50 flex items-center gap-3 bg-black text-white px-5 py-3 rounded-full shadow-2xl border border-zinc-800"
    >
      <Timer size={16} className="text-zinc-400 animate-pulse" />

      <div className="flex flex-col">
        <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Rest Timer</span>
        <span className="text-sm font-black font-['Syne'] tabular-nums leading-none text-white">
          {secondsLeft > 0 ? formatTime(secondsLeft) : 'Ready!'}
        </span>
      </div>

      <div className="w-14 h-1 bg-zinc-800 rounded-full overflow-hidden mx-1">
        <div 
          className="h-full bg-white transition-all duration-1000 ease-linear rounded-full"
          style={{ width: `${progress}%` }}
        />
      </div>

      <button
        onClick={() => addTime(30)}
        className="px-2 py-0.5 text-[10px] font-bold bg-zinc-800 hover:bg-zinc-700 text-white rounded-full transition-colors flex items-center gap-0.5 cursor-pointer"
        title="Add 30 seconds"
      >
        <Plus size={10} /> 30s
      </button>

      <button
        onClick={onClose}
        className="p-1 text-zinc-400 hover:text-white rounded-full transition-colors cursor-pointer"
        title="Close"
      >
        <X size={13} />
      </button>
    </motion.div>
  )
}

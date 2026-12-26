import { useState, useRef, useCallback } from 'react'

/**
 * Illustrative before/after comparison (marketing artwork, not user data).
 * Drag, click, touch, or use the arrow keys to move the divider.
 */
export default function BeforeAfterSlider({
  beforeImage = '/images/athlete-chubby.webp',
  afterImage = '/images/athlete-fit.webp',
  beforeLabel = 'Initial',
  afterLabel = 'Target'
}) {
  const [position, setPosition] = useState(50) // 0 to 100
  const containerRef = useRef(null)
  const dragging = useRef(false)

  const handleMove = useCallback((clientX) => {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const x = Math.max(0, Math.min(clientX - rect.left, rect.width))
    setPosition((x / rect.width) * 100)
  }, [])

  const onKeyDown = (e) => {
    const step = e.shiftKey ? 10 : 2
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setPosition(p => Math.max(0, p - step)) }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setPosition(p => Math.min(100, p + step)) }
    else if (e.key === 'Home') { e.preventDefault(); setPosition(0) }
    else if (e.key === 'End') { e.preventDefault(); setPosition(100) }
  }

  return (
    <div
      ref={containerRef}
      role="slider"
      tabIndex={0}
      aria-label={`Comparison slider: ${beforeLabel} versus ${afterLabel}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(position)}
      aria-valuetext={`${Math.round(position)}% ${beforeLabel.toLowerCase()} image shown`}
      className="relative w-full h-[390px] sm:h-[440px] md:h-[480px] bg-black rounded-tile sm:rounded-3xl overflow-hidden group shadow-elevated select-none cursor-ew-resize border border-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 touch-pan-y"
      onKeyDown={onKeyDown}
      onPointerDown={(e) => { dragging.current = true; handleMove(e.clientX) }}
      onPointerMove={(e) => { if (dragging.current || e.pointerType === 'mouse') handleMove(e.clientX) }}
      onPointerUp={() => { dragging.current = false }}
      onPointerLeave={() => { dragging.current = false }}
    >
      {/* 1. AFTER LAYER (base layer) */}
      <div className="absolute inset-0 flex items-center justify-center bg-black overflow-hidden z-0">
        <img
          src={afterImage}
          alt={`${afterLabel} illustration`}
          draggable={false}
          decoding="async"
          className="w-full h-full object-cover object-top filter grayscale contrast-115"
        />
        <div className="absolute top-4 right-4 glass-l3 px-3.5 py-1.5 rounded-pill text-[10px] font-bold uppercase tracking-[0.16em] text-ink-950 border border-glass-border shadow-subtle">
          {afterLabel}
        </div>
      </div>

      {/* 2. BEFORE LAYER (clipped) */}
      <div
        className="absolute inset-0 flex items-center justify-center bg-black overflow-hidden transition-none z-10"
        style={{ clipPath: `polygon(0 0, ${position}% 0, ${position}% 100%, 0 100%)` }}
      >
        <img
          src={beforeImage}
          alt={`${beforeLabel} illustration`}
          draggable={false}
          decoding="async"
          className="w-full h-full object-cover object-top filter grayscale contrast-105"
        />
        <div className="absolute top-4 left-4 glass-l3 px-3.5 py-1.5 rounded-pill text-[10px] font-bold uppercase tracking-[0.16em] text-ink-950 border border-glass-border shadow-subtle">
          {beforeLabel}
        </div>
      </div>

      {/* 3. Divider line & handle */}
      <div
        className="absolute top-0 bottom-0 z-20 w-0.5 bg-white pointer-events-none shadow-[0_0_12px_rgba(255,255,255,0.7)]"
        style={{ left: `${position}%` }}
        aria-hidden="true"
      >
        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-ink-950 border-2 border-white flex items-center justify-center shadow-[0_0_24px_rgba(255,255,255,0.9)] text-white text-xs font-bold transition-transform group-hover:scale-110">
          ⇄
        </div>
      </div>
    </div>
  )
}

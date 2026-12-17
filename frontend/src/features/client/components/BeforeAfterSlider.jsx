import React, { useState, useRef, useCallback } from 'react'

export default function BeforeAfterSlider({
  beforeImage = '/images/athlete-chubby.png',
  afterImage = '/images/athlete-fit.png'
}) {
  const [position, setPosition] = useState(50) // 0 to 100
  const containerRef = useRef(null)

  const handleMove = useCallback((clientX) => {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const x = Math.max(0, Math.min(clientX - rect.left, rect.width))
    const percentage = (x / rect.width) * 100
    setPosition(percentage)
  }, [])

  const onMouseMove = useCallback((e) => {
    handleMove(e.clientX)
  }, [handleMove])

  const onTouchMove = useCallback((e) => {
    handleMove(e.touches[0].clientX)
  }, [handleMove])

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[390px] sm:h-[440px] md:h-[480px] bg-black rounded-[22px] sm:rounded-[24px] overflow-hidden group shadow-elevated select-none cursor-ew-resize border border-white/20"
      onClick={(e) => handleMove(e.clientX)}
      onMouseMove={onMouseMove}
      onTouchMove={onTouchMove}
      onTouchStart={(e) => {
        handleMove(e.touches[0].clientX)
      }}
    >
      {/* 1. AFTER LAYER (Fit Body - Base Layer) */}
      <div className="absolute inset-0 flex items-center justify-center bg-black overflow-hidden z-0">
        <img
          src={afterImage}
          alt="After Workout Transformation"
          className="w-full h-full object-cover object-top filter grayscale contrast-115"
        />
        <div className="absolute top-4 right-4 glass-l3 px-3.5 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-[0.16em] text-[#0B0B0C] border border-white/80 shadow-subtle">
          Target
        </div>
      </div>

      {/* 2. BEFORE LAYER (Clipped Layer) */}
      <div
        className="absolute inset-0 flex items-center justify-center bg-black overflow-hidden transition-none z-10"
        style={{ clipPath: `polygon(0 0, ${position}% 0, ${position}% 100%, 0 100%)` }}
      >
        <img
          src={beforeImage}
          alt="Before Workout Transformation"
          className="w-full h-full object-cover object-top filter grayscale contrast-105"
        />
        <div className="absolute top-4 left-4 glass-l3 px-3.5 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-[0.16em] text-[#0B0B0C] border border-white/80 shadow-subtle">
          Initial
        </div>
      </div>

      {/* 3. Divider Line & Glowing Handle */}
      <div
        className="absolute top-0 bottom-0 z-20 w-0.5 bg-white pointer-events-none shadow-[0_0_12px_rgba(255,255,255,0.7)]"
        style={{ left: `${position}%` }}
      >
        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-[#0B0B0C] border-2 border-white flex items-center justify-center shadow-[0_0_24px_rgba(255,255,255,0.9)] text-white text-xs font-bold transition-transform group-hover:scale-110">
          ⇄
        </div>
      </div>
    </div>
  )
}

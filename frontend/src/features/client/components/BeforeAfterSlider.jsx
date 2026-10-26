import React, { useState, useRef, useEffect, useCallback } from 'react'

export default function BeforeAfterSlider({
  beforeImage = '/images/athlete-chubby.png',
  afterImage = '/images/athlete-fit.png'
}) {
  const [position, setPosition] = useState(50) // 0 to 100
  const [isHovering, setIsHovering] = useState(false)
  const containerRef = useRef(null)

  // Continuous smooth auto-swapping animation when cursor is NOT over the image
  useEffect(() => {
    if (isHovering) return

    let animationFrameId
    let startTime = null

    const animate = (timestamp) => {
      if (!startTime) startTime = timestamp
      const elapsed = timestamp - startTime
      const pos = 50 + 35 * Math.sin(elapsed * 0.0006)
      setPosition(pos)
      animationFrameId = requestAnimationFrame(animate)
    }

    animationFrameId = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(animationFrameId)
  }, [isHovering])

  const handleMove = useCallback((clientX) => {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const x = Math.max(0, Math.min(clientX - rect.left, rect.width))
    const percentage = (x / rect.width) * 100
    setPosition(percentage)
  }, [])

  const onMouseMove = useCallback((e) => {
    setIsHovering(true)
    handleMove(e.clientX)
  }, [handleMove])

  const onTouchMove = useCallback((e) => {
    setIsHovering(true)
    handleMove(e.touches[0].clientX)
  }, [handleMove])

  const onMouseLeave = useCallback(() => {
    setIsHovering(false)
  }, [])

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[460px] md:h-[520px] bg-black rounded-[24px] overflow-hidden group shadow-[0_20px_48px_rgba(11,11,12,0.18)] select-none cursor-ew-resize border border-white/20"
      onMouseMove={onMouseMove}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={onMouseLeave}
      onTouchMove={onTouchMove}
      onTouchStart={(e) => {
        setIsHovering(true)
        handleMove(e.touches[0].clientX)
      }}
      onTouchEnd={() => setIsHovering(false)}
    >
      {/* 1. AFTER LAYER (Fit Body - Base Layer) */}
      <div className="absolute inset-0 flex items-center justify-center bg-black overflow-hidden z-0">
        <img
          src={afterImage}
          alt="After Workout Transformation"
          className="w-full h-full object-cover object-top filter grayscale contrast-115"
        />
        <div className="absolute top-4 right-4 bg-black/70 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider text-white border border-white/20">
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
        <div className="absolute top-4 left-4 bg-black/70 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider text-white border border-white/20">
          Initial
        </div>
      </div>

      {/* 3. Divider Line & Handle */}
      <div
        className="absolute top-0 bottom-0 z-20 w-0.5 bg-white/90 pointer-events-none"
        style={{ left: `${position}%` }}
      >
        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[#0B0B0C] border-2 border-white flex items-center justify-center shadow-lg text-white text-[10px] font-bold">
          ⇄
        </div>
      </div>
    </div>
  )
}

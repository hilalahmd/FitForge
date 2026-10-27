import React from 'react'

/**
 * AdaptiveText
 * Dual-layer pixel-synchronized text component.
 * Base Layer: Dark (#111111) text visible on grey background.
 * Overlay Layer: Vivid Orange (var(--accent, #FF5A00)) masked exactly by the athlete cutout.
 */
export default function AdaptiveText({
  children,
  className = '',
  as: Component = 'div',
  maskSrc = '/images/hero/hero-full-bleed-athlete.jpg', // Replace with transparent cutout PNG once generated
  style = {},
  ...props
}) {
  const maskStyle = {
    WebkitMaskImage: `url(${maskSrc})`,
    maskImage: `url(${maskSrc})`,
    WebkitMaskSize: 'cover',
    maskSize: 'cover',
    WebkitMaskPosition: '60% center',
    maskPosition: '60% center',
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
  }

  return (
    <Component className={`relative inline-block ${className}`} style={style} {...props}>
      {/* 1. Base Layer (Real accessible text, solid #111111) */}
      <span className="text-[#111111] select-none">
        {children}
      </span>

      {/* 2. Overlay Layer (Pixel-synchronized Vivid Orange #FF5A00 clipped by athlete mask) */}
      <span
        aria-hidden="true"
        className="absolute inset-0 text-[var(--accent,#FF5A00)] select-none pointer-events-none"
        style={maskStyle}
      >
        {children}
      </span>
    </Component>
  )
}

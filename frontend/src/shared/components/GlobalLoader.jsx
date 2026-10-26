import React from 'react'

export default function GlobalLoader() {
  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-4">
      <div className="relative flex items-center justify-center">
        {/* Soft blur glow */}
        <div className="absolute inset-0 bg-black/5 blur-xl rounded-full" />
        {/* Editorial Monochrome Spinner */}
        <div className="w-12 h-12 border-3 border-black/10 border-t-[#0B0B0C] rounded-full animate-spin relative z-10" />
      </div>
      <p className="mt-4 text-xs font-bold text-[#55595F] tracking-[0.2em] uppercase font-['Inter_Tight'] animate-pulse">
        Loading...
      </p>
    </div>
  )
}

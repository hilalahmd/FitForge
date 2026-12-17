export default function GlobalLoader({ label = 'Loading' }) {
  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-4" role="status" aria-live="polite">
      <div className="relative flex items-center justify-center">
        <div className="absolute inset-0 bg-black/5 blur-xl rounded-full" aria-hidden="true" />
        <div className="w-12 h-12 border-[3px] border-black/10 border-t-[#0B0B0C] rounded-full animate-spin relative z-10 motion-reduce:animate-none" aria-hidden="true" />
      </div>
      <p className="mt-4 text-xs font-bold text-[#55595F] tracking-[0.2em] uppercase font-sans">
        {label}…
      </p>
    </div>
  )
}

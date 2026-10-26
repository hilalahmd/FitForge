export default function Badge({ label, variant = 'default', children, className = '' }) {
  const content = label || children

  const variants = {
    default:  'bg-black/5 border border-black/10 text-[#2A2D31]',
    active:   'bg-[#0B0B0C] border border-[#0B0B0C] text-white',
    success:  'bg-[#067647]/10 border border-[#067647]/30 text-[#067647]',
    warning:  'bg-[#93370D]/10 border border-[#93370D]/30 text-[#93370D]',
    danger:   'bg-[#B42318]/10 border border-[#B42318]/30 text-[#B42318]',
    outline:  'bg-transparent border border-black/20 text-[#2A2D31]',
    inactive: 'bg-black/5 border border-black/5 text-[#9EA3A9]',
    glass:    'bg-white/60 border border-white/80 text-[#0B0B0C] backdrop-blur-sm'
  }

  return (
    <span
      className={`
        inline-flex items-center px-2.5 py-0.5 rounded-full
        text-[10px] font-bold tracking-[0.14em] uppercase
        font-['Inter_Tight'] select-none
        ${variants[variant] || variants.default} ${className}
      `}
    >
      {content}
    </span>
  )
}

export default function Avatar({ src, name = '', size = 'md', className = '' }) {
  const sizes = {
    xs:  'w-6 h-6 text-[9px]',
    sm:  'w-8 h-8 text-xs',
    md:  'w-10 h-10 text-sm',
    lg:  'w-14 h-14 text-base',
    xl:  'w-20 h-20 text-xl'
  }

  const initials = name
    .trim()
    .split(/\s+/)
    .map(w => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return src ? (
    <img
      src={src}
      alt={name || 'Avatar'}
      loading="lazy"
      className={`${sizes[size] || sizes.md} rounded-full object-cover border border-black/10 shadow-xs shrink-0 ${className}`}
    />
  ) : (
    <div
      aria-label={name || 'Avatar'}
      className={`
        ${sizes[size] || sizes.md} rounded-full flex items-center justify-center
        bg-[#0B0B0C] border border-white/20 text-white font-bold font-['Inter_Tight']
        shadow-xs shrink-0 select-none
        ${className}
      `}
    >
      {initials || '?'}
    </div>
  )
}

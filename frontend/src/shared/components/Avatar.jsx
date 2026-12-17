/**
 * Avatar: photo, or initials on a black circle when no photo is given.
 * @param {string} [src] image URL
 * @param {string} [name=''] used for initials and the accessible name
 * @param {'xs'|'sm'|'md'|'lg'|'xl'} [size='md']
 * @param {string} [className]
 */
export default function Avatar({ src, name = '', size = 'md', className = '' }) {
  const sizes = {
    xs:  'w-6 h-6 text-[12px]',
    sm:  'w-8 h-8 text-xs',
    md:  'w-10 h-10 text-sm',
    lg:  'w-14 h-14 text-base',
    xl:  'w-20 h-20 text-xl'
  }

  const initials = String(name || '')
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
      role="img"
      aria-label={name || 'Avatar'}
      className={`
        ${sizes[size] || sizes.md} rounded-full flex items-center justify-center leading-none
        bg-[#0B0B0C] border border-white/20 text-white font-bold font-sans
        shadow-xs shrink-0 select-none
        ${className}
      `}
    >
      <span aria-hidden="true">{initials || '?'}</span>
    </div>
  )
}

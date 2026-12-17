/**
 * Badge: small uppercase chip.
 * @param {React.ReactNode} [label] badge text
 * @param {React.ReactNode} [text] alias for label
 * @param {React.ReactNode} [children] used when label/text are absent
 * @param {'default'|'neutral'|'active'|'success'|'warning'|'danger'|'error'|'outline'|'inactive'|'glass'} [variant='default']
 * @param {string} [className]
 */
export default function Badge({ label, text, variant = 'default', children, className = '' }) {
  const content = label ?? text ?? children

  const variants = {
    default:  'bg-black/5 border border-black/10 text-[#2A2D31]',
    active:   'bg-[#0B0B0C] border border-[#0B0B0C] text-white',
    success:  'bg-status-success/10 border border-status-success/30 text-status-success',
    warning:  'bg-status-warning/10 border border-status-warning/30 text-status-warning',
    danger:   'bg-status-danger/10 border border-status-danger/30 text-status-danger',
    outline:  'bg-transparent border border-black/20 text-[#2A2D31]',
    inactive: 'bg-black/5 border border-black/5 text-[#55595F]',
    glass:    'bg-white/60 border border-white/80 text-[#0B0B0C] backdrop-blur-sm'
  }
  const aliases = { neutral: 'default', error: 'danger' }
  const key = aliases[variant] || variant

  return (
    <span
      className={`
        inline-flex items-center px-2.5 py-0.5 rounded-full
        text-[12px] leading-tight font-bold tracking-[0.12em] uppercase
        font-sans select-none
        ${variants[key] || variants.default} ${className}
      `}
    >
      {content}
    </span>
  )
}

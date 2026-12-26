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
    default:  'bg-black/5 border border-black/10 text-ink-700',
    active:   'bg-ink-950 border border-ink-950 text-white',
    success:  'bg-status-success/10 border border-status-success/30 text-status-success',
    warning:  'bg-status-warning/10 border border-status-warning/30 text-status-warning',
    danger:   'bg-status-danger/10 border border-status-danger/30 text-status-danger',
    outline:  'bg-transparent border border-black/20 text-ink-700',
    inactive: 'bg-black/5 border border-black/5 text-ink-500',
    glass:    'bg-white/60 border border-glass-border text-ink-950 backdrop-blur-sm'
  }
  const aliases = { neutral: 'default', error: 'danger' }
  const key = aliases[variant] || variant

  return (
    <span
      className={`
        inline-flex items-center px-2.5 py-0.5 rounded-pill
        text-[12px] leading-tight font-bold tracking-[0.12em] uppercase
        font-sans select-none
        ${variants[key] || variants.default} ${className}
      `}
    >
      {content}
    </span>
  )
}

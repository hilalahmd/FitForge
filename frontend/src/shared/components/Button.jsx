import { Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'

/**
 * Button: pill button.
 * @param {'primary'|'secondary'|'ghost'|'tertiary'|'danger'|'glass'} [variant='primary']
 * @param {'xs'|'sm'|'md'|'lg'|'xl'} [size='md']
 * @param {boolean} [loading=false] shows a spinner, disables the button, sets aria-busy
 * @param {boolean} [disabled=false]
 * @param {(e: React.MouseEvent) => void} [onClick]
 * @param {React.ReactNode} children
 * @param {boolean} [fullWidth=false]
 * @param {'button'|'submit'|'reset'} [type='button']
 * @param {string} [className]
 * @param {string} [to] renders a router link styled as a button (use for navigation, not actions)
 * @param {...any} rest forwarded to the <button>. Icon-only buttons must pass `aria-label`.
 */
export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  onClick,
  children,
  fullWidth = false,
  type = 'button',
  className = '',
  to,
  ...props
}) {
  const base = `
    inline-flex items-center justify-center font-sans font-bold
    uppercase tracking-[0.12em] transition-all duration-200 cursor-pointer
    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-950 focus-visible:ring-offset-2
    disabled:opacity-40 disabled:pointer-events-none disabled:cursor-not-allowed
    rounded-pill select-none
  `

  const variants = {
    primary: `
      bg-ink-950 text-white border border-transparent
      shadow-button
      hover:bg-ink-700 hover:shadow-button-hover
      active:scale-[0.98]
    `,
    secondary: `
      bg-white/70 hover:bg-white text-ink-950
      border border-glass-border
      shadow-sm hover:shadow-md
      active:scale-[0.98]
    `,
    ghost: `
      bg-transparent text-ink-700 hover:text-ink-950
      hover:bg-black/5 underline-offset-4
      active:scale-[0.98]
    `,
    tertiary: `
      bg-transparent text-ink-700 hover:text-ink-950
      underline underline-offset-4
    `,
    danger: `
      bg-status-danger/10 border border-status-danger/30 text-status-danger
      hover:bg-status-danger/15 hover:border-status-danger/40
      active:scale-[0.98]
    `,
    glass: `
      bg-white/40 hover:bg-white/70 text-ink-950
      border border-glass-border backdrop-blur-lg
      active:scale-[0.98]
    `
  }

  const sizes = {
    xs: 'text-[12px] px-3 py-1.5 min-h-[32px]',
    sm: 'text-[12px] px-4 py-2 min-h-[40px]',
    md: 'text-[12px] px-6 py-3 min-h-[48px]',
    lg: 'text-[13px] px-8 py-3.5 min-h-[52px]',
    xl: 'text-[14px] px-10 py-4 min-h-[56px]'
  }

  const classes = `${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${fullWidth ? 'w-full' : ''} ${className}`

  if (to) {
    return (
      <Link to={to} onClick={onClick} className={classes} {...props}>
        {children}
      </Link>
    )
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={classes}
      {...props}
    >
      {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  )
}

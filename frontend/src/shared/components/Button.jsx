import { Loader2 } from 'lucide-react'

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
  ...props
}) {
  const base = `
    inline-flex items-center justify-center font-['Inter_Tight'] font-bold
    uppercase tracking-[0.12em] transition-all duration-200 cursor-pointer
    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2
    disabled:opacity-40 disabled:pointer-events-none disabled:cursor-not-allowed
    rounded-full select-none
  `

  const variants = {
    primary: `
      bg-[#0B0B0C] text-white border border-transparent
      shadow-[0_4px_16px_rgba(11,11,12,0.18)]
      hover:bg-[#2A2D31] hover:shadow-[0_6px_20px_rgba(11,11,12,0.25)]
      active:scale-[0.98]
    `,
    secondary: `
      bg-white/70 hover:bg-white text-[#0B0B0C]
      border border-white/80 backdrop-blur-md
      shadow-sm hover:shadow-md
      active:scale-[0.98]
    `,
    ghost: `
      bg-transparent text-[#2A2D31] hover:text-[#0B0B0C]
      hover:bg-black/5 underline-offset-4
      active:scale-[0.98]
    `,
    tertiary: `
      bg-transparent text-[#2A2D31] hover:text-[#0B0B0C]
      underline underline-offset-4
    `,
    danger: `
      bg-red-500/10 border border-red-500/30 text-[#B42318]
      hover:bg-red-500/15 hover:border-red-500/40
      active:scale-[0.98]
    `,
    glass: `
      bg-white/40 hover:bg-white/70 text-[#0B0B0C]
      border border-white/60 backdrop-blur-lg
      active:scale-[0.98]
    `
  }

  const sizes = {
    xs: 'text-[10px] px-3 py-1.5 min-h-[32px]',
    sm: 'text-[11px] px-4 py-2 min-h-[40px]',
    md: 'text-[12px] px-6 py-3 min-h-[48px]',
    lg: 'text-[13px] px-8 py-3.5 min-h-[52px]',
    xl: 'text-[14px] px-10 py-4 min-h-[56px]'
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin shrink-0" />}
      {children}
    </button>
  )
}

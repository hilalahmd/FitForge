export default function Card({
  children,
  className = '',
  padding = 'md',
  variant = 'l2',
  hover = false,
  as: Component = 'div',
  ...props
}) {
  const paddings = {
    none: 'p-0',
    xs:   'p-3',
    sm:   'p-4',
    md:   'p-5 sm:p-6',
    lg:   'p-6 sm:p-8',
    xl:   'p-8 sm:p-10'
  }

  const variants = {
    l1: 'glass-l1 rounded-[24px]',
    l2: 'glass-l2 rounded-[24px] shadow-card',
    l3: 'glass-l3 rounded-[28px]',
    dark: 'glass-dark rounded-[24px]',
    dense: 'bg-white/85 border border-black/10 rounded-[20px] shadow-sm',
    flat: 'bg-white/50 border border-white/60 rounded-[20px]'
  }

  const hoverClass = hover
    ? 'card-hover-lift cursor-pointer'
    : 'transition-all duration-200'

  return (
    <Component
      className={`
        ${variants[variant] || variants.l2}
        ${paddings[padding] || paddings.md}
        ${hoverClass}
        ${className}
      `}
      {...props}
    >
      {children}
    </Component>
  )
}

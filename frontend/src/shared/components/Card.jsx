/**
 * Card: glass surface container.
 * @param {React.ReactNode} children
 * @param {'none'|'xs'|'sm'|'md'|'lg'|'xl'} [padding] inner padding. When omitted it is
 *   'md', unless `className` already sets padding (p-*, px-*, py-*, incl. responsive
 *   prefixes), in which case the card adds none so the caller's padding wins.
 * @param {'l1'|'l2'|'l3'|'dark'|'dense'|'flat'|'glass-l1'|'glass-l2'|'glass-l3'|'glass-dark'} [variant='l2']
 *   surface level; the `glass-` prefixed names are aliases.
 * @param {boolean} [hover=false] lift on hover (adds cursor-pointer)
 * @param {string|React.ElementType} [as='div']
 * @param {string} [className] extra classes; a `shadow-*` class replaces the variant shadow
 * @param {...any} rest forwarded to the root element
 */
export default function Card({
  children,
  className = '',
  padding,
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
    l2: 'glass-l2 rounded-[24px]',
    l3: 'glass-l3 rounded-[28px]',
    dark: 'glass-dark rounded-[24px]',
    dense: 'bg-white/85 border border-black/10 rounded-[20px]',
    flat: 'bg-white/50 border border-white/60 rounded-[20px]'
  }
  const defaultShadows = { l2: 'shadow-card', dense: 'shadow-sm' }

  const variantKey = String(variant).replace(/^glass-/, '')
  const resolvedVariant = variants[variantKey] ? variantKey : 'l2'

  const classTokens = className.split(/\s+/).filter(Boolean)
  const callerSetsPadding = classTokens.some((c) => /^(?:[a-z0-9-]+:)*p[xy]?-/.test(c))
  const callerSetsShadow = classTokens.some((c) => /^(?:[a-z0-9-]+:)*shadow(?:-|$)/.test(c))

  const resolvedPadding = padding ?? (callerSetsPadding ? null : 'md')
  const paddingClass = resolvedPadding ? (paddings[resolvedPadding] || paddings.md) : ''
  const shadowClass = callerSetsShadow ? '' : (defaultShadows[resolvedVariant] || '')

  const hoverClass = hover
    ? 'card-hover-lift cursor-pointer'
    : 'transition-all duration-200'

  return (
    <Component
      className={`
        ${variants[resolvedVariant]}
        ${shadowClass}
        ${paddingClass}
        ${hoverClass}
        ${className}
      `}
      {...props}
    >
      {children}
    </Component>
  )
}

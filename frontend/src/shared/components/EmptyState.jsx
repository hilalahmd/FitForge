import { isValidElement } from 'react'
import { Sparkles } from 'lucide-react'
import Button from './Button'

/**
 * EmptyState: centred placeholder for empty lists/sections.
 * @param {React.ElementType|React.ReactElement} [icon=Sparkles] icon component or element
 * @param {React.ReactNode} [title='Nothing here yet']
 * @param {React.ReactNode} [description] single explanatory line (pass null to hide)
 * @param {React.ReactNode} [actionLabel] CTA text (needs onAction or actionHref)
 * @param {() => void} [onAction] CTA click handler (renders a Button)
 * @param {string} [actionHref] CTA link (renders an <a>)
 * @param {React.ReactNode} [children] custom content instead of the CTA
 * @param {string} [className]
 */
export default function EmptyState({
  icon: Icon = Sparkles,
  title = 'Nothing here yet',
  description = 'There are no records or items to display at this moment.',
  actionLabel,
  onAction,
  actionHref,
  children,
  className = ''
}) {
  const iconNode = isValidElement(Icon) ? Icon : Icon ? <Icon size={24} strokeWidth={2} /> : null

  return (
    <div className={`flex flex-col items-center justify-center text-center p-8 sm:p-12 ${className}`}>
      {/* Icon Chip */}
      {iconNode && (
        <div
          aria-hidden="true"
          className="w-14 h-14 rounded-full bg-black/5 border border-black/10 flex items-center justify-center text-[#0B0B0C] mb-4 shadow-xs"
        >
          {iconNode}
        </div>
      )}

      {/* Bold Title */}
      <h3 className="text-xl sm:text-2xl font-bold font-sans text-[#0B0B0C] tracking-tight mb-2">
        {title}
      </h3>

      {/* Single Description Line */}
      {description && (
        <p className="text-sm text-[#55595F] font-sans max-w-md mb-6 leading-relaxed">
          {description}
        </p>
      )}

      {/* Custom Children or Primary Action CTA */}
      {children ? (
        children
      ) : actionLabel && (onAction || actionHref) ? (
        actionHref ? (
          <a
            href={actionHref}
            className="inline-flex items-center justify-center h-12 px-6 rounded-full bg-[#0B0B0C] text-white text-xs font-bold uppercase tracking-[0.14em] font-sans shadow-sm hover:bg-[#2A2D31] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B0B0C] focus-visible:ring-offset-2"
          >
            {actionLabel}
          </a>
        ) : (
          <Button onClick={onAction} variant="primary" size="md">
            {actionLabel}
          </Button>
        )
      ) : null}
    </div>
  )
}

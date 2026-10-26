import { Sparkles } from 'lucide-react'
import Button from './Button'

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
  return (
    <div className={`flex flex-col items-center justify-center text-center p-8 sm:p-12 ${className}`}>
      {/* Icon Chip */}
      <div className="w-14 h-14 rounded-full bg-black/5 border border-black/10 flex items-center justify-center text-[#0B0B0C] mb-4 shadow-xs">
        <Icon size={24} strokeWidth={2} />
      </div>

      {/* Bold Title */}
      <h3 className="text-xl sm:text-2xl font-bold font-['Inter_Tight'] text-[#0B0B0C] tracking-tight mb-2">
        {title}
      </h3>

      {/* Single Description Line */}
      {description && (
        <p className="text-sm text-[#55595F] font-['Inter_Tight'] max-w-md mb-6 leading-relaxed">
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
            className="inline-flex items-center justify-center h-12 px-6 rounded-full bg-[#0B0B0C] text-white text-xs font-bold uppercase tracking-[0.14em] font-['Inter_Tight'] shadow-sm hover:bg-[#2A2D31] transition-colors"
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

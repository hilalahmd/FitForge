import { AlertCircle } from 'lucide-react'
import EmptyState from '../../../shared/components/EmptyState'
import { errorMessage } from '../../../shared/utils/api'

/** Error state for a data view, with a Retry button. */
export default function ErrorPanel({ error, title = 'Could not load this', onRetry, className = '' }) {
  return (
    <div role="alert" className={`w-full rounded-[24px] glass-l2 border border-white/60 ${className}`}>
      <EmptyState
        icon={AlertCircle}
        title={title}
        description={errorMessage(error)}
        actionLabel={onRetry ? 'Retry' : undefined}
        onAction={onRetry}
      />
    </div>
  )
}

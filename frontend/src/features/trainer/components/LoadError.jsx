import { Link } from 'react-router-dom'
import { AlertCircle } from 'lucide-react'
import Button from '../../../shared/components/Button'
import { errorMessage } from '../../../shared/utils/api'
import { coachStatusAction, isCoachStatusError } from '../utils/coach'

/**
 * Error state for a coach data view: the API's message, a Retry button, and for
 * `TRAINER_*` status errors a link to where the coach can fix it.
 */
export default function LoadError({ error, onRetry, title = 'Could not load this', className = '' }) {
  if (!error) return null
  const statusError = isCoachStatusError(error)
  const action = coachStatusAction(error)

  return (
    <div role="alert" className={`glass-l2 rounded-panel p-8 text-center space-y-4 ${className}`}>
      <div className="w-12 h-12 rounded-full bg-black/5 mx-auto flex items-center justify-center text-status-danger">
        <AlertCircle size={22} aria-hidden="true" />
      </div>
      <div>
        <h2 className="text-base font-bold text-ink-950">{statusError ? 'Coach account not active' : title}</h2>
        <p className="text-sm text-ink-500 mt-1">{errorMessage(error)}</p>
      </div>
      <div className="flex items-center justify-center gap-3">
        {action && (
          <Link to={action.to} className="btn-secondary text-xs py-2 px-4">
            {action.label}
          </Link>
        )}
        {onRetry && !statusError && (
          <Button variant="primary" size="sm" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
    </div>
  )
}

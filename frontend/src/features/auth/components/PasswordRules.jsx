import { Check, Circle } from 'lucide-react'
import { PASSWORD_RULES } from './authHelpers'

/** Live checklist of the server's password rule. */
export default function PasswordRules({ password = '', className = '' }) {
  return (
    <ul className={`grid grid-cols-2 gap-x-3 gap-y-1 px-1 ${className}`} aria-label="Password requirements">
      {PASSWORD_RULES.map((rule) => {
        const ok = rule.test(password)
        return (
          <li
            key={rule.id}
            className={`flex items-center gap-1.5 text-[11px] font-semibold ${ok ? 'text-status-success' : 'text-ink-500'}`}
          >
            {ok ? <Check size={12} strokeWidth={3} aria-hidden="true" /> : <Circle size={10} aria-hidden="true" />}
            <span>{rule.label}</span>
            <span className="sr-only">{ok ? '(done)' : '(missing)'}</span>
          </li>
        )
      })}
    </ul>
  )
}

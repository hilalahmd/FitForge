import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { KeyRound, LogOut } from 'lucide-react'
import { useAuth } from '../../shared/context/AuthContext'
import { useToast, useConfirm } from '../../shared/context/ToastContext'
import Button from '../../shared/components/Button'
import Card from '../../shared/components/Card'
import { PasswordInput, PasswordStrengthBar } from '../../shared/components/Input'
import { PageHeader } from '../../shared/components/EditorialPrimitives'

/** Same rule as the server (backend/middleware/validate.js#password). */
const passwordProblem = (p) => {
  if (p.length < 8 || p.length > 128) return 'Use 8 to 128 characters.'
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/\d/.test(p)) return 'Include an upper-case letter, a lower-case letter and a digit.'
  return ''
}

/**
 * Account security for coaches, admins and managers: change password, sign out everywhere.
 * (Clients have the same controls in /dashboard/settings.)
 */
export default function AccountSecurityPage() {
  const { user, changePassword, logoutAll } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [repeat, setRepeat] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const isGoogleOnly = user?.authProvider === 'google'

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!current) errs.current = 'Enter your current password.'
    const p = passwordProblem(next)
    if (p) errs.next = p
    else if (next === current) errs.next = 'Choose a password you have not used here.'
    if (repeat !== next) errs.repeat = 'The passwords do not match.'
    setErrors(errs)
    if (Object.keys(errs).length) return

    setBusy(true)
    const r = await changePassword(current, next)
    setBusy(false)
    if (r.success) {
      toast.success(r.message || 'Password changed')
      setCurrent(''); setNext(''); setRepeat('')
    } else {
      setErrors({
        current: r.errors?.currentPassword,
        next: r.errors?.newPassword,
        form: r.errors ? undefined : r.message
      })
    }
  }

  const signOutEverywhere = async () => {
    const ok = await confirm({
      title: 'Sign out on all devices?',
      message: 'Every session, including this one, will end. You will need to sign in again.',
      confirmText: 'Sign out everywhere',
      type: 'danger'
    })
    if (!ok) return
    await logoutAll()
    navigate('/', { replace: true })
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <PageHeader title="Account security" subtitle={user?.email} />

      <Card className="p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-5">
          <KeyRound size={20} aria-hidden="true" />
          <h2 className="text-lg font-bold tracking-tight">Change password</h2>
        </div>
        {isGoogleOnly && (
          <p className="text-sm text-[#55595F] mb-4">
            You signed up with Google, so there is no password yet. Use "Forgot password" on the sign-in page to set one.
          </p>
        )}
        <form onSubmit={submit} className="space-y-4" noValidate>
          <PasswordInput label="Current password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} error={errors.current} required />
          <div className="space-y-2">
            <PasswordInput
              label="New password"
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              error={errors.next}
              helperText="8 to 128 characters with an upper-case letter, a lower-case letter and a digit."
              required
            />
            {next && <PasswordStrengthBar password={next} />}
          </div>
          <PasswordInput label="Repeat new password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} error={errors.repeat} required />
          {errors.form && <p role="alert" className="text-sm font-medium text-[#B42318]">{errors.form}</p>}
          <p className="text-xs text-[#55595F]">Changing your password signs you out on your other devices.</p>
          <div className="flex justify-end">
            <Button type="submit" loading={busy}>Update password</Button>
          </div>
        </form>
      </Card>

      <Card className="p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-3">
          <LogOut size={20} aria-hidden="true" />
          <h2 className="text-lg font-bold tracking-tight">Sessions</h2>
        </div>
        <p className="text-sm text-[#55595F] mb-5">
          Lost a device or signed in somewhere you don't trust? End every session at once.
        </p>
        <Button variant="danger" onClick={signOutEverywhere}>Sign out on all devices</Button>
      </Card>
    </div>
  )
}

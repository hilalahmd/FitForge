import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Shield, Bell, CreditCard, LogOut } from 'lucide-react'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { useAuth } from '../../../shared/context/AuthContext'
import { useToast, useConfirm } from '../../../shared/context/ToastContext'
import { requestNotificationPermission } from '../../../shared/context/SocketContext'
import { PageHeader } from '../../../shared/components/EditorialPrimitives'
import Button from '../../../shared/components/Button'
import { PasswordInput } from '../../../shared/components/Input'

const CARD = 'bg-white/75 backdrop-blur-md border border-glass-border shadow-sm rounded-3xl p-6 md:p-8 space-y-6'

const PREF_ITEMS = [
  { key: 'email', title: 'Email', desc: 'Account and coaching updates by email.' },
  { key: 'push', title: 'Browser notifications', desc: 'Pop-up alerts in this browser while FitForge is open in another tab.' },
  { key: 'sessionReminders', title: 'Session reminders', desc: 'Reminders before your booked sessions.' },
  { key: 'messages', title: 'Messages', desc: 'Tell me when my coach sends a chat message.' }
]
// Defaults match the server model.
const DEFAULT_PREFS = { push: false, email: true, sessionReminders: true, messages: true }

const PLAN_LABEL = {
  free: 'Free',
  wellness: 'Wellness Coaching',
  personal_training: 'Personal Training'
}
const PLAN_INCLUDES = {
  free: 'Free diet plan generator (3 a month), workout log and progress tracking.',
  wellness: 'Coach chat, Food AI and the AI assistant, plus everything in Free.',
  personal_training: 'Session booking and live video with your coach, plus everything in Wellness Coaching.'
}

const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/

const prefsFrom = (user) => ({ ...DEFAULT_PREFS, ...(user?.notificationPrefs || {}) })

function Switch({ id, checked, onChange, disabled, labelledBy, describedBy }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 rounded-full shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-950 focus-visible:ring-offset-2 ${
        checked ? 'bg-ink-950' : 'bg-black/15'
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`}
      />
    </button>
  )
}

export default function ClientSettingsPage() {
  const navigate = useNavigate()
  const { user, refreshUser, changePassword, logoutAll } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const [activeTab, setActiveTab] = useState('notifications')

  // ── Notification preferences ──
  const [prefs, setPrefs] = useState(() => prefsFrom(user))
  const [prefsSource, setPrefsSource] = useState(user?.notificationPrefs)
  const [savingPref, setSavingPref] = useState(null)
  const [pushNote, setPushNote] = useState('')

  // Keep the switches in step when the session user changes (e.g. after refreshUser).
  if (user?.notificationPrefs !== prefsSource) {
    setPrefsSource(user?.notificationPrefs)
    setPrefs(prefsFrom(user))
  }

  const savePref = async (key, value) => {
    setPushNote('')
    if (key === 'push' && value) {
      const permission = await requestNotificationPermission()
      if (permission !== 'granted') {
        setPushNote(
          permission === 'unsupported'
            ? "This browser doesn't support notifications."
            : 'Notifications are blocked for this site. Allow them in your browser settings, then try again.'
        )
        return
      }
    }
    const previous = prefs[key]
    setPrefs(prev => ({ ...prev, [key]: value }))
    setSavingPref(key)
    try {
      await apiClient.put('/users/notification-prefs', { [key]: value })
      await refreshUser()
      toast.success('Notification setting saved.')
    } catch (err) {
      setPrefs(prev => ({ ...prev, [key]: previous }))
      toast.error(errorMessage(err, 'Could not save that setting.'))
    } finally {
      setSavingPref(null)
    }
  }

  // ── Password ──
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwErrors, setPwErrors] = useState({})
  const [pwLoading, setPwLoading] = useState(false)
  const [logoutLoading, setLogoutLoading] = useState(false)

  const handleUpdatePassword = async (e) => {
    e.preventDefault()
    const errors = {}
    if (!currentPassword) errors.current = 'Enter your current password.'
    if (!PASSWORD_RULE.test(newPassword)) errors.next = 'Use 8 to 128 characters with an uppercase letter, a lowercase letter and a number.'
    else if (newPassword === currentPassword) errors.next = 'Choose a password different from your current one.'
    if (confirmPassword !== newPassword) errors.confirm = "The passwords don't match."
    setPwErrors(errors)
    if (Object.keys(errors).length) return

    setPwLoading(true)
    const result = await changePassword(currentPassword, newPassword)
    setPwLoading(false)
    if (result?.success === false) {
      setPwErrors({ form: result.message || 'Could not change your password.' })
      return
    }
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    toast.success('Password changed. Your other devices have been signed out.')
  }

  const handleLogoutAll = async () => {
    const ok = await confirm({
      title: 'Sign out everywhere?',
      message: 'This signs you out on every device, including this one.',
      confirmText: 'Sign out everywhere'
    })
    if (!ok) return
    setLogoutLoading(true)
    const result = await logoutAll()
    setLogoutLoading(false)
    if (result?.success === false) {
      toast.error(result.message || 'Could not sign out of all devices.')
      return
    }
    navigate('/auth/login', { replace: true })
  }

  // ── Subscription ──
  const tier = user?.subscriptionTier || 'free'
  const expiresAt = user?.subscriptionExpiresAt ? new Date(user.subscriptionExpiresAt) : null
  const isGoogle = user?.authProvider === 'google'

  const tabs = [
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'subscription', label: 'Subscription', icon: CreditCard }
  ]

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20 pt-2">
      <PageHeader eyebrow="Your account" title="Settings" subtitle="Notifications, password and your plan." />

      <div className="flex border-b border-black/10 gap-6 overflow-x-auto" role="tablist" aria-label="Settings sections">
        {tabs.map(tab => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`settings-tab-${tab.id}`}
              aria-selected={isActive}
              aria-controls={`settings-panel-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`pb-3 text-xs font-bold uppercase tracking-wider transition-colors relative whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                isActive ? 'text-ink-950' : 'text-ink-500 hover:text-ink-950'
              }`}
            >
              <Icon size={14} aria-hidden="true" />
              <span>{tab.label}</span>
              {isActive && <span className="absolute bottom-0 left-0 w-full h-0.5 bg-ink-950 rounded-full" aria-hidden="true" />}
            </button>
          )
        })}
      </div>

      {activeTab === 'notifications' && (
        <section id="settings-panel-notifications" role="tabpanel" aria-labelledby="settings-tab-notifications" className={CARD}>
          <div className="border-b border-black/10 pb-4">
            <h2 className="text-base font-bold text-ink-950">Notifications</h2>
            <p className="text-xs text-ink-500 mt-0.5">Each switch saves as soon as you change it.</p>
          </div>

          <ul className="space-y-1">
            {PREF_ITEMS.map(item => (
              <li key={item.key} className="flex items-center justify-between gap-6 py-3.5 border-b border-black/10 last:border-0">
                <div>
                  <p id={`pref-${item.key}-label`} className="font-bold text-sm text-ink-950">{item.title}</p>
                  <p id={`pref-${item.key}-desc`} className="text-xs text-ink-500 mt-0.5">{item.desc}</p>
                  {item.key === 'push' && pushNote && (
                    <p className="text-xs font-semibold text-status-danger mt-1" role="alert">{pushNote}</p>
                  )}
                </div>
                <Switch
                  id={`pref-${item.key}`}
                  checked={Boolean(prefs[item.key])}
                  onChange={(v) => savePref(item.key, v)}
                  disabled={savingPref !== null}
                  labelledBy={`pref-${item.key}-label`}
                  describedBy={`pref-${item.key}-desc`}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {activeTab === 'security' && (
        <div id="settings-panel-security" role="tabpanel" aria-labelledby="settings-tab-security" className="space-y-6">
          <form onSubmit={handleUpdatePassword} className={CARD} noValidate aria-labelledby="pw-title">
            <div className="border-b border-black/10 pb-4">
              <h2 id="pw-title" className="text-base font-bold text-ink-950">Change password</h2>
              <p className="text-xs text-ink-500 mt-0.5">Changing your password signs you out on your other devices.</p>
            </div>

            {isGoogle && (
              <p className="text-sm text-ink-700 bg-black/[0.03] border border-black/10 rounded-2xl p-4">
                You sign in with Google, so you may not have a FitForge password yet. To create one, use{' '}
                <Link to="/auth/forgot-password" className="font-bold underline underline-offset-4">Forgot password</Link>.
              </p>
            )}

            <div className="space-y-4 max-w-md">
              <PasswordInput
                label="Current password"
                value={currentPassword}
                onChange={e => { setCurrentPassword(e.target.value); setPwErrors({}) }}
                autoComplete="current-password"
                error={pwErrors.current}
              />
              <PasswordInput
                label="New password"
                value={newPassword}
                onChange={e => { setNewPassword(e.target.value); setPwErrors({}) }}
                autoComplete="new-password"
                error={pwErrors.next}
                helperText="8 to 128 characters, with an uppercase letter, a lowercase letter and a number."
              />
              <PasswordInput
                label="Confirm new password"
                value={confirmPassword}
                onChange={e => { setConfirmPassword(e.target.value); setPwErrors({}) }}
                autoComplete="new-password"
                error={pwErrors.confirm}
              />
              {pwErrors.form && <p className="text-sm font-semibold text-status-danger" role="alert">{pwErrors.form}</p>}
              <Button type="submit" loading={pwLoading}>Change password</Button>
            </div>
          </form>

          <section className={CARD} aria-labelledby="sessions-title">
            <div>
              <h2 id="sessions-title" className="text-base font-bold text-ink-950">Signed-in devices</h2>
              <p className="text-xs text-ink-500 mt-0.5">
                If you think someone else is signed in to your account, sign out everywhere and then change your password.
              </p>
            </div>
            <Button variant="danger" onClick={handleLogoutAll} loading={logoutLoading}>
              <LogOut size={14} className="mr-1.5" aria-hidden="true" /> Sign out of all devices
            </Button>
          </section>
        </div>
      )}

      {activeTab === 'subscription' && (
        <section id="settings-panel-subscription" role="tabpanel" aria-labelledby="settings-tab-subscription" className={CARD}>
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 border-b border-black/10 pb-4">
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-ink-500 mb-1">Current plan</p>
              <h2 className="text-xl font-bold text-ink-950">{PLAN_LABEL[tier] || tier}</h2>
            </div>
            {tier !== 'free' && expiresAt && (
              <div className="sm:text-right">
                <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-ink-500">Active until</p>
                <p className="text-sm font-bold text-ink-950 mt-0.5">
                  {expiresAt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
              </div>
            )}
          </div>

          <p className="text-sm text-ink-700">{PLAN_INCLUDES[tier] || ''}</p>
          {tier !== 'free' && (
            <p className="text-xs text-ink-500">
              Plans don't renew automatically. Buy another month from the plans page before the date above to keep your access.
            </p>
          )}

          <Link
            to="/plans"
            className="inline-flex items-center justify-center h-11 px-6 rounded-pill bg-ink-950 text-white text-xs font-bold uppercase tracking-[0.12em] hover:bg-ink-700 transition-colors"
          >
            {tier === 'free' ? 'See plans' : 'Change or extend plan'}
          </Link>
        </section>
      )}
    </div>
  )
}

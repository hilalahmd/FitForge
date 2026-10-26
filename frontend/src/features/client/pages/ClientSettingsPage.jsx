import { useState } from 'react'
import API from '../../../shared/utils/api'
import { Loader2, CheckCircle2, AlertCircle, Shield, Bell, CreditCard } from 'lucide-react'
import { PageHeader, LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'

export default function ClientSettingsPage() {
  const [activeTab, setActiveTab] = useState('notifications')

  // ── Password Change State ─────────────────────────────────────────────
  const [currentPassword,  setCurrentPassword]  = useState('')
  const [newPassword,      setNewPassword]      = useState('')
  const [confirmPassword,  setConfirmPassword]  = useState('')
  const [pwLoading,        setPwLoading]        = useState(false)
  const [pwError,          setPwError]          = useState('')
  const [pwSuccess,        setPwSuccess]        = useState('')

  const handleUpdatePassword = async () => {
    setPwError('')
    setPwSuccess('')

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPwError('All three fields are required.')
      return
    }
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPwError('New passwords do not match.')
      return
    }

    setPwLoading(true)
    try {
      const res = await fetch(`${API}/auth/reset-password`, {
        method:  'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ currentPassword, newPassword })
      })
      const data = await res.json()
      if (res.ok) {
        setPwSuccess('Password updated successfully.')
        setCurrentPassword('')
        setNewPassword('')
        setConfirmPassword('')
      } else {
        setPwError(data?.message || 'Failed to update password.')
      }
    } catch {
      setPwError('Network error. Please try again.')
    } finally {
      setPwLoading(false)
    }
  }

  const tabs = [
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security',      label: 'Security & Access', icon: Shield },
    { id: 'subscription',  label: 'Subscription', icon: CreditCard },
  ]

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20 pt-2">
      <PageHeader
        eyebrow="PREFERENCES & SECURITY"
        title="Settings"
        callout="Configure privacy, alerts, and access controls"
        action={<MetaCorner section="CLIENT ACCOUNT" counter="CONFIG" />}
      />

      {/* Tabs */}
      <div className="flex border-b border-line gap-6 overflow-x-auto">
        {tabs.map(tab => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`pb-3 text-xs font-bold uppercase tracking-wider transition-colors relative whitespace-nowrap flex items-center gap-2 ${
                isActive ? 'text-ink-950' : 'text-ink-500 hover:text-ink-950'
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
              {isActive && (
                <span className="absolute bottom-0 left-0 w-full h-0.5 bg-ink-950 rounded-full" />
              )}
            </button>
          )
        })}
      </div>

      <div>
        {/* ── NOTIFICATIONS TAB ── */}
        {activeTab === 'notifications' && (
          <div className="glass-l2 rounded-panel p-6 md:p-8 space-y-6">
            <div className="border-b border-line pb-4">
              <h2 className="text-base font-bold text-ink-950">Notification Preferences</h2>
              <p className="text-xs text-ink-500 mt-0.5">Control how and when you receive coaching alerts.</p>
            </div>

            <div className="space-y-3">
              {[
                { title: 'Email Notifications',  desc: 'Receive daily summaries and training updates via email.' },
                { title: 'SMS Notifications',    desc: 'Get SMS alerts for upcoming live workout sessions.' },
                { title: 'Push Notifications',   desc: 'Allow browser push notifications for real-time coach alerts.' },
                { title: 'Workout Reminders',    desc: 'Remind me 1 hour before scheduled workout slots.' },
                { title: 'Coach Messages',       desc: 'Notify me when my coach sends a direct chat message.' },
                { title: 'Plan Updates',         desc: 'Notify me when my coach updates my diet or workout routine.' },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between py-3.5 border-b border-line last:border-0">
                  <div className="pr-6">
                    <p className="font-bold text-xs text-ink-950">{item.title}</p>
                    <p className="text-xs text-ink-500 mt-0.5">{item.desc}</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input type="checkbox" className="sr-only peer" defaultChecked={i % 2 === 0} />
                    <div className="w-10 h-6 bg-black/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-ink-950"></div>
                  </label>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-line flex justify-end">
              <button className="btn-primary text-xs py-2 px-4">
                Save Preferences
              </button>
            </div>
          </div>
        )}

        {/* ── SECURITY TAB ── */}
        {activeTab === 'security' && (
          <div className="space-y-6">
            <div className="glass-l2 rounded-panel p-6 md:p-8 space-y-6">
              <div className="border-b border-line pb-4">
                <h2 className="text-base font-bold text-ink-950">Change Password</h2>
                <p className="text-xs text-ink-500 mt-0.5">Keep your account safe with a strong passphrase.</p>
              </div>

              <div className="space-y-4 max-w-md">
                <div>
                  <label className="eyebrow block mb-1 text-ink-700">Current Password</label>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={currentPassword}
                    onChange={e => { setCurrentPassword(e.target.value); setPwError(''); setPwSuccess('') }}
                    className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
                    autoComplete="current-password"
                  />
                </div>

                <div>
                  <label className="eyebrow block mb-1 text-ink-700">New Password</label>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={newPassword}
                    onChange={e => { setNewPassword(e.target.value); setPwError(''); setPwSuccess('') }}
                    className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
                    autoComplete="new-password"
                  />
                  <p className="text-[11px] text-ink-500 mt-1">Minimum 8 characters with at least one number.</p>
                </div>

                <div>
                  <label className="eyebrow block mb-1 text-ink-700">Confirm New Password</label>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={e => { setConfirmPassword(e.target.value); setPwError(''); setPwSuccess('') }}
                    className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
                    autoComplete="new-password"
                  />
                </div>

                {pwError && (
                  <div className="flex items-center gap-2 text-[#B42318] text-xs bg-red-50 border border-danger/20 rounded-tile px-3 py-2">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>{pwError}</span>
                  </div>
                )}
                {pwSuccess && (
                  <div className="flex items-center gap-2 text-[#067647] text-xs bg-emerald-50 border border-success/20 rounded-tile px-3 py-2">
                    <CheckCircle2 size={14} className="shrink-0" />
                    <span>{pwSuccess}</span>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    onClick={handleUpdatePassword}
                    disabled={pwLoading}
                    className="btn-primary text-xs py-2 px-4 flex items-center gap-2"
                  >
                    {pwLoading && <Loader2 size={13} className="animate-spin" />}
                    <span>{pwLoading ? 'Updating…' : 'Update Password'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Active Sessions */}
            <div className="glass-l1 rounded-panel p-6 space-y-4">
              <h3 className="text-sm font-bold text-ink-950 uppercase tracking-wider border-b border-line pb-3">
                Active Devices
              </h3>
              <div className="space-y-3">
                <div className="glass-tile p-4 rounded-tile flex items-center justify-between">
                  <div>
                    <p className="font-bold text-xs text-ink-950">Current Browser • Windows 11</p>
                    <p className="text-[11px] text-ink-500 mt-0.5">Kochi, India · Active Session</p>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-[#067647] border border-success/20">
                    Active Now
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── SUBSCRIPTION TAB ── */}
        {activeTab === 'subscription' && (
          <div className="space-y-6">
            <div className="glass-l2 rounded-panel p-6 md:p-8 space-y-6">
              <div className="flex justify-between items-start border-b border-line pb-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-ink-950 text-white mb-2 inline-block">
                    ACTIVE
                  </span>
                  <h2 className="text-xl font-bold text-ink-950 font-display">Wellness Coaching Plan</h2>
                  <p className="text-xs text-ink-500 mt-0.5">₹999 / month</p>
                </div>
                <div className="text-right">
                  <span className="eyebrow text-ink-500">NEXT BILLING</span>
                  <p className="text-xs font-bold text-ink-950 mt-0.5">Nov 15, 2026</p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-ink-500">AI Diet Generations</span>
                  <span className="text-ink-950 font-bold">Unlimited</span>
                </div>
                <div className="h-1.5 bg-black/5 rounded-full overflow-hidden">
                  <div className="h-full bg-ink-950 rounded-full w-1/4" />
                </div>
              </div>

              <p className="text-xs text-ink-500 pt-2">
                To upgrade to live 1-on-1 video sessions or adjust your plan, visit the plans catalog or contact support.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

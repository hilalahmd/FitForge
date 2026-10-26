const fs = require('fs');
const path = require('path');

// 1. Rewrite ClientSettingsPage.jsx
const settingsPath = path.resolve('frontend/src/features/client/pages/ClientSettingsPage.jsx');
const settingsContent = `import { useState } from 'react'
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
      const res = await fetch(\`\${API}/auth/reset-password\`, {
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
              className={\`pb-3 text-xs font-bold uppercase tracking-wider transition-colors relative whitespace-nowrap flex items-center gap-2 \${
                isActive ? 'text-ink-950' : 'text-ink-500 hover:text-ink-950'
              }\`}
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
`;

fs.writeFileSync(settingsPath, settingsContent, 'utf8');
console.log('ClientSettingsPage rewritten successfully!');

// 2. Rewrite ClientProfilePage.jsx
const profilePath = path.resolve('frontend/src/features/client/pages/ClientProfilePage.jsx');
const profileContent = `import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Dumbbell, Upload, Check, AlertCircle } from 'lucide-react'
import API from '../../../shared/utils/api'
import { useAuth } from '../../../shared/context/AuthContext'
import { PageHeader, LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'

export default function ClientProfilePage() {
  const { user, setUser } = useAuth()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [avatarLoading, setAvatarLoading] = useState(false)
  const fileInputRef = useRef(null)

  const [profile, setProfile] = useState({
    name: '',
    email: '',
    preferredLanguage: 'English',
    languagesSpoken: 'English',
    avatar: '',
    bio: ''
  })

  const [metrics, setMetrics] = useState({
    height: '',
    weight: '',
    age: '',
    gender: 'Male',
    activityLevel: 'Sedentary',
    goal: 'Weight Loss'
  })

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true)
        const res = await fetch(\`\${API}/users/profile\`, {
          credentials: 'include'
        })
        if (!res.ok) throw new Error('Failed to load profile')
        const data = await res.json()

        setProfile({
          name: data.profile.name,
          email: data.profile.email,
          preferredLanguage: data.profile.preferredLanguage,
          languagesSpoken: data.profile.languagesSpoken ? data.profile.languagesSpoken.join(', ') : '',
          avatar: data.profile.avatar || '',
          bio: data.bio || ''
        })

        setMetrics({
          height: data.bodyMetrics?.height || '',
          weight: data.bodyMetrics?.weight || '',
          age: data.bodyMetrics?.age || '',
          gender: data.bodyMetrics?.gender || 'Male',
          activityLevel: data.bodyMetrics?.activityLevel || 'Sedentary',
          goal: data.bodyMetrics?.goal || 'Weight Loss'
        })
      } catch (err) {
        setMessage(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [])

  const saveProfile = async () => {
    try {
      setSaving(true)
      const res = await fetch(\`\${API}/users/profile\`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: profile.name,
          preferredLanguage: profile.preferredLanguage,
          bio: profile.bio
        })
      })
      if (!res.ok) throw new Error('Failed to save profile')
      setMessage('Profile saved successfully')
      setTimeout(() => setMessage(''), 3000)
    } catch (err) {
      setMessage(err.message)
    } finally {
      setSaving(false)
    }
  }

  const saveMetrics = async () => {
    try {
      setSaving(true)
      const res = await fetch(\`\${API}/users/body-metrics\`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(metrics)
      })
      if (!res.ok) throw new Error('Failed to save body metrics')
      setMessage('Metrics saved successfully')
      setTimeout(() => setMessage(''), 3000)
    } catch (err) {
      setMessage(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const formData = new FormData()
    formData.append('profileImage', file)

    try {
      setAvatarLoading(true)
      const res = await fetch(\`\${API}/users/profile-image\`, {
        method: 'POST',
        credentials: 'include',
        body: formData
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Avatar upload failed')

      setProfile(prev => ({ ...prev, avatar: data.avatar || data.imageUrl }))
      setMessage('Avatar updated successfully')
      setTimeout(() => setMessage(''), 3000)
    } catch (err) {
      setMessage(err.message)
    } finally {
      setAvatarLoading(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20 pt-2">
      <PageHeader
        eyebrow="CLIENT IDENTITY"
        title="Account Profile"
        callout="Athletic metrics & biographical details"
        action={<MetaCorner section="ATHLETE BIODATA" counter="EDIT" />}
      />

      {message && (
        <div className="flex items-center gap-2 p-3 rounded-tile bg-white/80 border border-black/10 text-xs font-semibold text-ink-950">
          <Check size={14} />
          <span>{message}</span>
        </div>
      )}

      {/* ── Personal Details ── */}
      <div className="glass-l2 rounded-panel p-6 md:p-8 space-y-6">
        <h2 className="text-base font-bold text-ink-950 border-b border-line pb-3">
          Personal Information
        </h2>

        {/* Avatar Upload */}
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 rounded-full bg-ink-950 text-white flex items-center justify-center text-2xl font-bold font-display overflow-hidden border border-black/10 shrink-0">
            {profile.avatar ? (
              <img src={profile.avatar} alt={profile.name} className="w-full h-full object-cover" />
            ) : (
              (profile.name || 'U').charAt(0).toUpperCase()
            )}
          </div>

          <div className="space-y-1.5">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleAvatarUpload}
              accept="image/jpeg, image/png, image/webp"
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={avatarLoading}
              className="btn-secondary text-xs py-2 px-3.5"
            >
              <Upload size={13} className="mr-1.5" />
              {avatarLoading ? 'Uploading...' : 'Change Photo'}
            </button>
            <p className="text-[11px] text-ink-500">JPG, PNG or WebP under 5MB</p>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-5 pt-2">
          <div>
            <label className="eyebrow block mb-1 text-ink-700">Full Name</label>
            <input
              type="text"
              value={profile.name}
              onChange={e => setProfile({ ...profile, name: e.target.value })}
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
            />
          </div>

          <div>
            <label className="eyebrow block mb-1 text-ink-700">Email Address</label>
            <input
              type="email"
              value={profile.email}
              readOnly
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-black/5 border border-black/10 text-ink-500 cursor-not-allowed"
            />
          </div>

          <div>
            <label className="eyebrow block mb-1 text-ink-700">Language Preference</label>
            <select
              value={profile.preferredLanguage}
              onChange={e => setProfile({ ...profile, preferredLanguage: e.target.value })}
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
            >
              <option>English</option>
              <option>Malayalam</option>
              <option>Hindi</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="eyebrow block mb-1 text-ink-700">Bio</label>
            <textarea
              rows={3}
              placeholder="Tell your coach about your routine, schedule, and lifestyle..."
              value={profile.bio}
              onChange={e => setProfile({ ...profile, bio: e.target.value })}
              className="w-full p-3 rounded-control text-xs font-medium bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20 resize-none"
            />
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-line">
          <button
            onClick={saveProfile}
            disabled={saving}
            className="btn-primary text-xs py-2 px-4"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </div>

      {/* ── Body Metrics & Goals ── */}
      <div className="glass-l2 rounded-panel p-6 md:p-8 space-y-6">
        <h2 className="text-base font-bold text-ink-950 border-b border-line pb-3">
          Body Metrics & Goals
        </h2>

        <div className="grid md:grid-cols-3 gap-5">
          <div>
            <label className="eyebrow block mb-1 text-ink-700">Height (cm)</label>
            <input
              type="number"
              value={metrics.height}
              onChange={e => setMetrics({ ...metrics, height: e.target.value })}
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
            />
          </div>

          <div>
            <label className="eyebrow block mb-1 text-ink-700">Weight (kg)</label>
            <input
              type="number"
              value={metrics.weight}
              onChange={e => setMetrics({ ...metrics, weight: e.target.value })}
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
            />
          </div>

          <div>
            <label className="eyebrow block mb-1 text-ink-700">Age</label>
            <input
              type="number"
              value={metrics.age}
              onChange={e => setMetrics({ ...metrics, age: e.target.value })}
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
            />
          </div>

          <div>
            <label className="eyebrow block mb-1 text-ink-700">Gender</label>
            <select
              value={metrics.gender}
              onChange={e => setMetrics({ ...metrics, gender: e.target.value })}
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
            >
              <option>Male</option>
              <option>Female</option>
              <option>Other</option>
            </select>
          </div>

          <div>
            <label className="eyebrow block mb-1 text-ink-700">Activity Level</label>
            <select
              value={metrics.activityLevel}
              onChange={e => setMetrics({ ...metrics, activityLevel: e.target.value })}
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
            >
              <option>Sedentary</option>
              <option>Lightly Active</option>
              <option>Moderately Active</option>
              <option>Very Active</option>
            </select>
          </div>

          <div>
            <label className="eyebrow block mb-1 text-ink-700">Primary Goal</label>
            <select
              value={metrics.goal}
              onChange={e => setMetrics({ ...metrics, goal: e.target.value })}
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
            >
              <option>Weight Loss</option>
              <option>Muscle Gain</option>
              <option>Maintenance</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-line">
          <button
            onClick={saveMetrics}
            disabled={saving}
            className="btn-primary text-xs py-2 px-4"
          >
            {saving ? 'Saving...' : 'Save Metrics'}
          </button>
        </div>
      </div>

      {/* Coach recruitment callout */}
      <div className="glass-l1 rounded-panel p-6 flex flex-col sm:flex-row items-center justify-between gap-5 border border-black/10">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-ink-950 text-white flex items-center justify-center shrink-0">
            <Dumbbell size={20} />
          </div>
          <div>
            <h3 className="text-base font-bold text-ink-950">Are you a fitness professional?</h3>
            <p className="text-xs text-ink-500 mt-0.5">
              Join FitForge as a certified trainer or wellness coach to expand your roster.
            </p>
          </div>
        </div>

        <Link
          to="/auth/trainer-register"
          className="btn-primary text-xs py-2.5 px-4 shrink-0 w-full sm:w-auto text-center"
        >
          Register as Coach <ArrowRight size={13} className="ml-1 inline" />
        </Link>
      </div>
    </div>
  )
}
`;

fs.writeFileSync(profilePath, profileContent, 'utf8');
console.log('ClientProfilePage rewritten successfully!');

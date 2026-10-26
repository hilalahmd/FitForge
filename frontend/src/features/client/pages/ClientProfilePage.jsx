import { useState, useEffect, useRef } from 'react'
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
        const res = await fetch(`${API}/users/profile`, {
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
      const res = await fetch(`${API}/users/profile`, {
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
      const res = await fetch(`${API}/users/body-metrics`, {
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
      const res = await fetch(`${API}/users/profile-image`, {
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

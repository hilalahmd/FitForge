import { useState, useEffect, useRef, useCallback } from 'react'
import { Upload, AlertCircle } from 'lucide-react'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { useAuth } from '../../../shared/context/AuthContext'
import { useToast } from '../../../shared/context/ToastContext'
import { PageHeader } from '../../../shared/components/EditorialPrimitives'
import Avatar from '../../../shared/components/Avatar'
import Button from '../../../shared/components/Button'
import { Input, Select, Textarea } from '../../../shared/components/Input'
import { SkeletonCard } from '../../../shared/components/Skeleton'

const CARD = 'bg-white/75 backdrop-blur-md border border-glass-border shadow-sm rounded-3xl p-6 md:p-8 space-y-6'
const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const AVATAR_MAX_BYTES = 5 * 1024 * 1024

const LANGUAGES = ['English', 'Hindi', 'Malayalam', 'Tamil', 'Telugu', 'Kannada', 'Bengali', 'Marathi', 'Arabic', 'Spanish', 'French', 'German']
const ACTIVITY_LEVELS = [
  { value: 'Sedentary', label: 'Sedentary (little or no exercise)' },
  { value: 'Lightly active', label: 'Lightly active (1–3 days a week)' },
  { value: 'Moderately active', label: 'Moderately active (3–5 days a week)' },
  { value: 'Very active', label: 'Very active (6–7 days a week)' }
]
const GOALS = [
  { value: 'loss', label: 'Lose fat' },
  { value: 'gain', label: 'Build muscle' },
  { value: 'maintain', label: 'Maintain' }
]

// Ranges match PUT /users/body-metrics.
const METRIC_FIELDS = [
  { key: 'height', label: 'Height (cm)', min: 50, max: 260 },
  { key: 'weight', label: 'Weight (kg)', min: 20, max: 400, step: '0.1' },
  { key: 'goalWeight', label: 'Goal weight (kg)', min: 20, max: 400, step: '0.1' },
  { key: 'age', label: 'Age', min: 13, max: 110 },
  { key: 'calorieTarget', label: 'Daily calorie target (kcal)', min: 800, max: 8000 }
]
const MEASUREMENT_FIELDS = [
  { key: 'neck', label: 'Neck', min: 10, max: 100 },
  { key: 'waist', label: 'Waist', min: 30, max: 250 },
  { key: 'navel', label: 'Navel', min: 30, max: 250 },
  { key: 'arm', label: 'Arm', min: 10, max: 100 },
  { key: 'wrist', label: 'Wrist', min: 5, max: 40 },
  { key: 'hip', label: 'Hip', min: 30, max: 250 },
  { key: 'thigh', label: 'Thigh', min: 20, max: 150 }
]

const TIME_ZONES = (() => {
  try {
    return typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []
  } catch {
    return []
  }
})()

const asField = (v) => (v === null || v === undefined ? '' : String(v))

const profileForm = (u) => ({
  name: u?.name || '',
  bio: u?.bio || '',
  preferredLanguage: u?.preferredLanguage || '',
  languagesSpoken: (u?.languagesSpoken || []).join(', '),
  country: u?.country || '',
  timezone: u?.timezone || 'Asia/Kolkata'
})

const bodyForm = (u) => {
  const bm = u?.bodyMetrics || {}
  const m = u?.measurements || {}
  return {
    ...Object.fromEntries(METRIC_FIELDS.map(({ key }) => [key, asField(bm[key])])),
    gender: bm.gender ? String(bm.gender).toLowerCase() : '',
    activityLevel: bm.activityLevel || '',
    goal: bm.goal || '',
    measurements: Object.fromEntries(MEASUREMENT_FIELDS.map(({ key }) => [key, asField(m[key])]))
  }
}

function validateProfile(p) {
  const errors = {}
  const name = p.name.trim()
  if (name.length < 2 || name.length > 60) errors.name = 'Name must be 2 to 60 characters.'
  if (p.bio.length > 500) errors.bio = 'Keep your bio under 500 characters.'
  if (p.preferredLanguage.length > 30) errors.preferredLanguage = 'Too long.'
  const langs = p.languagesSpoken.split(',').map(s => s.trim()).filter(Boolean)
  if (langs.length > 10) errors.languagesSpoken = 'List up to 10 languages.'
  else if (langs.some(l => l.length > 30)) errors.languagesSpoken = 'Each language must be under 30 characters.'
  if (p.country.length > 60) errors.country = 'Keep this under 60 characters.'
  return { errors, langs }
}

/** Builds a PUT /users/body-metrics body with only the fields that changed. Empty means remove. */
function buildBodyPayload(form, original) {
  const errors = {}
  const bodyMetrics = {}
  const measurements = {}
  const num = (raw) => (raw === '' ? null : Number(raw))

  for (const { key, label, min, max } of METRIC_FIELDS) {
    if (form[key] === original[key]) continue
    const v = num(form[key])
    if (v !== null && (!Number.isFinite(v) || v < min || v > max)) errors[key] = `${label.replace(/ \(.*\)/, '')} must be between ${min} and ${max}.`
    else bodyMetrics[key] = v
  }
  for (const key of ['gender', 'activityLevel', 'goal']) {
    if (form[key] !== original[key]) bodyMetrics[key] = form[key] || null
  }
  for (const { key, label, min, max } of MEASUREMENT_FIELDS) {
    if (form.measurements[key] === original.measurements[key]) continue
    const v = num(form.measurements[key])
    if (v !== null && (!Number.isFinite(v) || v < min || v > max)) errors[`m_${key}`] = `${label} must be between ${min} and ${max} cm.`
    else measurements[key] = v
  }

  const payload = {}
  if (Object.keys(bodyMetrics).length) payload.bodyMetrics = bodyMetrics
  if (Object.keys(measurements).length) payload.measurements = measurements
  return { errors, payload }
}

export default function ClientProfilePage() {
  const { refreshUser } = useAuth()
  const toast = useToast()
  const fileInputRef = useRef(null)

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [account, setAccount] = useState(null)

  const [profile, setProfile] = useState(profileForm(null))
  const [profileErrors, setProfileErrors] = useState({})
  const [savingProfile, setSavingProfile] = useState(false)

  const [body, setBody] = useState(bodyForm(null))
  const [bodyErrors, setBodyErrors] = useState({})
  const [savingBody, setSavingBody] = useState(false)

  const [avatarLoading, setAvatarLoading] = useState(false)
  const [avatarError, setAvatarError] = useState('')

  const applyAccount = useCallback((u) => {
    setAccount(u)
    setProfile(profileForm(u))
    setBody(bodyForm(u))
    setLoadError('')
    setLoading(false)
  }, [])

  const applyLoadError = useCallback((err) => {
    setLoadError(errorMessage(err, 'Could not load your profile.'))
    setLoading(false)
  }, [])

  useEffect(() => {
    let alive = true
    apiClient.get('/users/profile').then(
      ({ data }) => { if (alive) applyAccount(data.user) },
      (err) => { if (alive) applyLoadError(err) }
    )
    return () => { alive = false }
  }, [applyAccount, applyLoadError])

  const retryLoad = () => {
    setLoading(true)
    setLoadError('')
    apiClient.get('/users/profile').then(({ data }) => applyAccount(data.user), applyLoadError)
  }

  const setProfileField = (key) => (e) => {
    const value = e.target.value
    setProfile(prev => ({ ...prev, [key]: value }))
    setProfileErrors(prev => ({ ...prev, [key]: undefined }))
  }
  const setBodyField = (key) => (e) => {
    const value = e.target.value
    setBody(prev => ({ ...prev, [key]: value }))
    setBodyErrors(prev => ({ ...prev, [key]: undefined }))
  }
  const setMeasurement = (key) => (e) => {
    const value = e.target.value
    setBody(prev => ({ ...prev, measurements: { ...prev.measurements, [key]: value } }))
    setBodyErrors(prev => ({ ...prev, [`m_${key}`]: undefined }))
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    const { errors, langs } = validateProfile(profile)
    setProfileErrors(errors)
    if (Object.keys(errors).length) return
    const payload = {
      name: profile.name.trim(),
      bio: profile.bio.trim(),
      preferredLanguage: profile.preferredLanguage.trim(),
      languagesSpoken: langs,
      country: profile.country.trim()
    }
    if (profile.timezone) payload.timezone = profile.timezone
    try {
      setSavingProfile(true)
      const { data } = await apiClient.put('/users/profile', payload)
      applyAccount(data.user)
      await refreshUser()
      toast.success('Profile saved.')
    } catch (err) {
      toast.error(errorMessage(err, 'Could not save your profile.'))
    } finally {
      setSavingProfile(false)
    }
  }

  const saveBody = async (e) => {
    e.preventDefault()
    const { errors, payload } = buildBodyPayload(body, bodyForm(account))
    setBodyErrors(errors)
    if (Object.keys(errors).length) return
    if (!Object.keys(payload).length) {
      toast.info('Nothing has changed.')
      return
    }
    try {
      setSavingBody(true)
      const { data } = await apiClient.put('/users/body-metrics', payload)
      applyAccount(data.user)
      await refreshUser()
      toast.success('Body metrics saved.')
    } catch (err) {
      toast.error(errorMessage(err, 'Could not save your body metrics.'))
    } finally {
      setSavingBody(false)
    }
  }

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0]
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (!file) return
    setAvatarError('')
    if (!AVATAR_TYPES.includes(file.type)) { setAvatarError('Choose a JPG, PNG or WebP image.'); return }
    if (file.size > AVATAR_MAX_BYTES) { setAvatarError('That image is over 5 MB. Choose a smaller one.'); return }

    const formData = new FormData()
    formData.append('avatar', file)
    try {
      setAvatarLoading(true)
      const { data } = await apiClient.post('/users/avatar', formData)
      applyAccount(data.user)
      await refreshUser()
      toast.success('Photo updated.')
    } catch (err) {
      setAvatarError(errorMessage(err, 'Could not upload the photo.'))
    } finally {
      setAvatarLoading(false)
    }
  }

  const languageOptions = profile.preferredLanguage && !LANGUAGES.includes(profile.preferredLanguage)
    ? [profile.preferredLanguage, ...LANGUAGES]
    : LANGUAGES
  const timeZoneOptions = TIME_ZONES.length && !TIME_ZONES.includes(profile.timezone)
    ? [profile.timezone, ...TIME_ZONES]
    : TIME_ZONES

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20 pt-2">
      <PageHeader eyebrow="Your account" title="Profile" subtitle="Your details, body metrics and measurements. Your coach can see these." />

      {loading ? (
        <div className="space-y-6" aria-busy="true" aria-label="Loading profile">
          <SkeletonCard lines={6} />
          <SkeletonCard lines={6} />
        </div>
      ) : loadError ? (
        <div className={`${CARD} text-center`} role="alert">
          <AlertCircle size={28} className="mx-auto text-status-danger" aria-hidden="true" />
          <p className="text-sm font-semibold text-ink-950">{loadError}</p>
          <Button onClick={retryLoad}>Retry</Button>
        </div>
      ) : (
        <>
          {/* ── Personal details ── */}
          <form onSubmit={saveProfile} className={CARD} noValidate aria-labelledby="profile-personal-title">
            <h2 id="profile-personal-title" className="text-base font-bold text-ink-950 border-b border-black/10 pb-3">Personal details</h2>

            <div className="flex items-center gap-5">
              <Avatar src={account?.avatar} name={account?.name} size="xl" />
              <div className="space-y-1.5">
                <input
                  id="profile-avatar"
                  aria-label="Upload a new profile photo"
                  type="file"
                  ref={fileInputRef}
                  onChange={handleAvatarUpload}
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                />
                <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()} loading={avatarLoading}>
                  <Upload size={13} className="mr-1.5" aria-hidden="true" /> Change photo
                </Button>
                <p className="text-xs text-ink-500">JPG, PNG or WebP, up to 5 MB.</p>
                {avatarError && <p className="text-xs font-semibold text-status-danger" role="alert">{avatarError}</p>}
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-5">
              <Input label="Full name" value={profile.name} onChange={setProfileField('name')} maxLength={60} error={profileErrors.name} autoComplete="name" />
              <Input label="Email" type="email" value={account?.email || ''} readOnly disabled helperText="Contact support to change your email." />
              <Select label="Preferred language" value={profile.preferredLanguage} onChange={setProfileField('preferredLanguage')} error={profileErrors.preferredLanguage}>
                <option value="">Not set</option>
                {languageOptions.map(l => <option key={l} value={l}>{l}</option>)}
              </Select>
              <Input
                label="Languages you speak"
                value={profile.languagesSpoken}
                onChange={setProfileField('languagesSpoken')}
                placeholder="English, Hindi"
                helperText="Separate with commas. Helps match you with a coach."
                error={profileErrors.languagesSpoken}
              />
              <Input label="Country" value={profile.country} onChange={setProfileField('country')} maxLength={60} error={profileErrors.country} autoComplete="country-name" />
              {timeZoneOptions.length ? (
                <Select label="Time zone" value={profile.timezone} onChange={setProfileField('timezone')} helperText="Used for your daily logs and session times.">
                  {timeZoneOptions.map(tz => <option key={tz} value={tz}>{tz.replace(/_/g, ' ')}</option>)}
                </Select>
              ) : (
                <Input label="Time zone" value={profile.timezone} onChange={setProfileField('timezone')} helperText="For example Asia/Kolkata." />
              )}
              <div className="md:col-span-2">
                <Textarea
                  label="Bio"
                  rows={3}
                  maxLength={500}
                  placeholder="Tell your coach about your routine, schedule and lifestyle."
                  value={profile.bio}
                  onChange={setProfileField('bio')}
                  error={profileErrors.bio}
                  helperText={`${profile.bio.length} / 500`}
                />
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-black/10">
              <Button type="submit" loading={savingProfile}>Save details</Button>
            </div>
          </form>

          {/* ── Body metrics & measurements ── */}
          <form onSubmit={saveBody} className={CARD} noValidate aria-labelledby="profile-body-title">
            <div className="border-b border-black/10 pb-3">
              <h2 id="profile-body-title" className="text-base font-bold text-ink-950">Body metrics and goal</h2>
              <p className="text-xs text-ink-500 mt-1">Used to estimate your daily calories when you don't have a coach's target. Clear a field to remove it.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-5">
              {METRIC_FIELDS.map(f => (
                <Input
                  key={f.key}
                  label={f.label}
                  type="number"
                  inputMode="decimal"
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={body[f.key]}
                  onChange={setBodyField(f.key)}
                  error={bodyErrors[f.key]}
                />
              ))}
              <Select label="Sex (for calorie estimates)" value={body.gender} onChange={setBodyField('gender')}>
                <option value="">Not set</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </Select>
              <Select label="Activity level" value={body.activityLevel} onChange={setBodyField('activityLevel')}>
                <option value="">Not set</option>
                {body.activityLevel && !ACTIVITY_LEVELS.some(a => a.value === body.activityLevel) && (
                  <option value={body.activityLevel}>{body.activityLevel}</option>
                )}
                {ACTIVITY_LEVELS.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
              </Select>
              <Select label="Goal" value={body.goal} onChange={setBodyField('goal')}>
                <option value="">Not set</option>
                {body.goal && !GOALS.some(g => g.value === body.goal) && <option value={body.goal}>{body.goal}</option>}
                {GOALS.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
              </Select>
            </div>

            <fieldset className="space-y-3">
              <legend className="text-sm font-bold text-ink-950">Measurements (cm)</legend>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {MEASUREMENT_FIELDS.map(f => (
                  <Input
                    key={f.key}
                    label={f.label}
                    type="number"
                    inputMode="decimal"
                    min={f.min}
                    max={f.max}
                    step="0.1"
                    value={body.measurements[f.key]}
                    onChange={setMeasurement(f.key)}
                    error={bodyErrors[`m_${f.key}`]}
                  />
                ))}
              </div>
            </fieldset>

            <div className="flex justify-end pt-3 border-t border-black/10">
              <Button type="submit" loading={savingBody}>Save body metrics</Button>
            </div>
          </form>
        </>
      )}
    </div>
  )
}

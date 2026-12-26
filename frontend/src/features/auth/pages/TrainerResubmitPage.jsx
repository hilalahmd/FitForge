import { useState, useEffect } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Check, AlertCircle } from 'lucide-react'
import { useAuth } from '../../../shared/context/AuthContext'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { homePathFor } from '../../../shared/utils/navigation'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import { SkeletonCard } from '../../../shared/components/Skeleton'
import { Input, Textarea } from '../../../shared/components/Input'
import { LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'
import UploadPicker from '../components/UploadPicker'
import {
  serverFieldErrors, PLAN_MINIMUM_INR, COACH_SPECIALTIES, COACH_LANGUAGES, MAX_CERTIFICATES
} from '../components/authHelpers'

const COACH_ROLES = ['trainer', 'wellness_coach']

const loadProfile = async () => {
  const { data } = await apiClient.get('/trainers/me/profile')
  return data.data || null
}

function ChipGroup({ legend, options, selected, onToggle, error }) {
  return (
    <fieldset>
      <legend className="text-[11px] font-bold uppercase tracking-wider text-ink-500 block mb-2">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const active = selected.includes(o)
          return (
            <button
              key={o}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(o)}
              className={`px-3 py-1.5 rounded-pill text-xs font-semibold transition-all cursor-pointer border ${
                active ? 'bg-ink-950 text-white border-ink-950' : 'bg-white/60 hover:bg-white text-ink-700 border-line'
              }`}
            >
              {o}
            </button>
          )
        })}
      </div>
      {error && <p className="text-xs font-medium text-status-danger mt-1.5" role="alert">{error}</p>}
    </fieldset>
  )
}

export default function TrainerResubmitPage() {
  const { user, refreshUser, logout } = useAuth()
  const navigate = useNavigate()
  const isCoach = Boolean(user && COACH_ROLES.includes(user.role))
  const canResubmit = isCoach && user.trainerStatus === 'rejected'

  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [profile, setProfile] = useState(null)

  const [bio, setBio] = useState('')
  const [experience, setExperience] = useState('')
  const [wellnessPrice, setWellnessPrice] = useState('')
  const [personalPrice, setPersonalPrice] = useState('')
  const [specialties, setSpecialties] = useState([])
  const [languages, setLanguages] = useState([])
  const [certificates, setCertificates] = useState([])
  const [photo, setPhoto] = useState([])

  const [errors, setErrors] = useState({})
  const [errorMsg, setErrorMsg] = useState('')

  const applyProfile = (p) => {
    setProfile(p)
    if (!p) return
    setBio(p.bio || '')
    setExperience(p.experience != null ? String(p.experience) : '')
    setSpecialties(Array.isArray(p.specialties) ? p.specialties : [])
    setLanguages(Array.isArray(p.languagesSpoken) ? p.languagesSpoken : [])
    setWellnessPrice(p.rawPricing?.wellnessMonthly ? String(p.rawPricing.wellnessMonthly) : '')
    setPersonalPrice(p.rawPricing?.personalTrainingMonthly ? String(p.rawPricing.personalTrainingMonthly) : '')
  }

  useEffect(() => {
    if (!canResubmit) return undefined
    let cancelled = false
    loadProfile()
      .then((p) => { if (!cancelled) applyProfile(p) })
      .catch((err) => { if (!cancelled) setLoadError(errorMessage(err)) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [canResubmit])

  const retryLoad = async () => {
    setLoading(true)
    setLoadError('')
    try {
      applyProfile(await loadProfile())
    } catch (err) {
      setLoadError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  if (!user) return <Navigate to="/auth/trainer-login" replace />
  if (!done && !canResubmit) return <Navigate to={homePathFor(user)} replace />

  const coachRole = user.role
  const rejectionReason = user.rejectionReason || profile?.rejectionReason || ''
  const specialtyOptions = [...new Set([...COACH_SPECIALTIES, ...specialties])]
  const languageOptions = [...new Set([...COACH_LANGUAGES, ...languages])]

  const toggle = (setter, key) => (value) => {
    setter(prev => prev.includes(value) ? prev.filter(x => x !== value) : [...prev, value])
    setErrors(p => ({ ...p, [key]: '' }))
  }

  const validate = () => {
    const errs = {}
    if (bio.trim().length > 1500) errs.bio = 'Keep the bio under 1500 characters.'
    if (bio.trim().length > 0 && bio.trim().length < 30) errs.bio = 'Write at least 30 characters.'
    if (experience !== '') {
      const n = Number(experience)
      if (!Number.isInteger(n) || n < 0 || n > 60) errs.experience = 'Enter whole years between 0 and 60.'
    }
    if (wellnessPrice !== '') {
      const n = Number(wellnessPrice)
      if (!Number.isInteger(n) || n < PLAN_MINIMUM_INR.wellness || n > 100000) errs.wellnessPrice = `Enter ₹${PLAN_MINIMUM_INR.wellness} to ₹100000.`
    }
    if (coachRole === 'trainer' && personalPrice !== '') {
      const n = Number(personalPrice)
      if (!Number.isInteger(n) || n < PLAN_MINIMUM_INR.personal_training || n > 100000) errs.personalPrice = `Enter ₹${PLAN_MINIMUM_INR.personal_training} to ₹100000.`
    }
    if (specialties.length < 1) errs.specialties = 'Pick at least one specialty.'
    if (specialties.length > 12) errs.specialties = 'Pick up to 12 specialties.'
    if (languages.length > 10) errs.languagesSpoken = 'Pick up to 10 languages.'
    return errs
  }

  const handleResubmit = async (e) => {
    e?.preventDefault()
    if (submitting) return
    setErrorMsg('')
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length) return

    setSubmitting(true)
    try {
      const fd = new FormData()
      // Never send an empty bio: '' would clear it on the server.
      if (bio.trim()) fd.append('bio', bio.trim())
      if (experience !== '') fd.append('experience', String(Number(experience)))
      specialties.forEach(s => fd.append('specialties', s))
      languages.forEach(l => fd.append('languagesSpoken', l))
      if (wellnessPrice !== '') fd.append('wellnessPrice', String(Number(wellnessPrice)))
      if (coachRole === 'trainer' && personalPrice !== '') fd.append('personalPrice', String(Number(personalPrice)))
      // New certificates replace the old list; none sent keeps the current ones.
      certificates.forEach(f => fd.append('certifications', f))
      if (photo[0]) fd.append('profilePhoto', photo[0])

      await apiClient.put('/trainers/resubmit', fd)
      setDone(true)
      await refreshUser()
    } catch (err) {
      setErrors(serverFieldErrors(err?.data))
      setErrorMsg(errorMessage(err))
      if (err?.status === 409 || err?.status === 404) await refreshUser()
    } finally {
      setSubmitting(false)
    }
  }

  const handleSignOut = async () => {
    await logout()
    navigate('/')
  }

  if (done) {
    return (
      <div className="min-h-screen bg-canvas-gradient text-ink-950 font-editorial flex items-center justify-center p-6 relative">
        <Card variant="glass-l3" className="max-w-md w-full p-8 sm:p-12 text-center shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-ink-950 text-white flex items-center justify-center mx-auto mb-6 shadow-md">
            <Check size={28} strokeWidth={3} aria-hidden="true" />
          </div>
          <span className="text-[11px] font-mono uppercase tracking-widest text-ink-500 block mb-1">
            BACK IN REVIEW
          </span>
          <h1 className="text-3xl font-black font-syne uppercase text-ink-950 mb-3 tracking-tight">
            Application Resubmitted.
          </h1>
          <p className="text-sm text-ink-500 font-medium mb-8 leading-relaxed" role="status">
            Thanks. Your updated application is waiting for review again. You will get a notification when it has been reviewed.
          </p>
          <Button variant="primary" fullWidth onClick={() => navigate('/trainer/dashboard', { replace: true })}>
            Go to Coach Area
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-canvas-gradient text-ink-950 font-editorial flex flex-col justify-between p-6 sm:p-10 relative">
      <div className="max-w-2xl mx-auto w-full pt-8 pb-12">
        <div className="mb-6 flex justify-between items-center gap-4">
          <Link to="/" className="text-2xl font-black font-syne text-ink-950">
            FITFORGE
          </Link>
          <MetaCorner leftText="ADMISSIONS REVIEW" rightText="UPDATE APPLICATION" />
        </div>

        <Card variant="glass-l3" className="p-6 sm:p-10 shadow-2xl space-y-6">
          <div>
            <div className="flex items-center justify-between mb-2 gap-3">
              <span className="text-[11px] font-mono uppercase tracking-widest text-ink-500">
                APPLICATION RESUBMISSION
              </span>
              <LabelBox text="STATUS: CHANGES REQUESTED" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black font-syne uppercase text-ink-950 tracking-tight">
              Update Your Application
            </h1>
            <p className="text-xs text-ink-500 mt-1">
              Address the review feedback below, then send your application for review again.
            </p>
          </div>

          {rejectionReason && (
            <div className="bg-status-danger/10 border border-status-danger/30 text-status-danger p-4 rounded-xl flex items-start gap-3 shadow-sm">
              <AlertCircle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider mb-1">Review feedback</h2>
                <p className="text-xs font-medium leading-relaxed">{rejectionReason}</p>
              </div>
            </div>
          )}

          {loading ? (
            <SkeletonCard lines={6} />
          ) : (
            <>
              {loadError && (
                <div role="alert" className="bg-status-danger/10 border border-status-danger/30 text-status-danger p-4 rounded-xl flex items-center justify-between gap-3 text-xs font-semibold">
                  <span>We could not load your current application: {loadError}</span>
                  <Button size="sm" variant="secondary" onClick={retryLoad}>Retry</Button>
                </div>
              )}

              {errorMsg && (
                <div role="alert" className="bg-status-danger/10 border border-status-danger/25 text-status-danger p-4 rounded-xl flex items-center gap-3 shadow-sm text-xs font-semibold">
                  <AlertCircle size={18} className="shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleResubmit} className="space-y-5" noValidate>
                <Input
                  label="Years of Experience"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={60}
                  placeholder="e.g. 5"
                  value={experience}
                  onChange={e => { setExperience(e.target.value); setErrors(p => ({ ...p, experience: '' })) }}
                  error={errors.experience}
                />

                <div className={`grid gap-3 ${coachRole === 'trainer' ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  <Input
                    label="Wellness plan (₹/month)"
                    type="number"
                    inputMode="numeric"
                    min={PLAN_MINIMUM_INR.wellness}
                    placeholder={String(PLAN_MINIMUM_INR.wellness)}
                    value={wellnessPrice}
                    onChange={e => { setWellnessPrice(e.target.value); setErrors(p => ({ ...p, wellnessPrice: '' })) }}
                    error={errors.wellnessPrice}
                  />
                  {coachRole === 'trainer' && (
                    <Input
                      label="Personal Training (₹/month)"
                      type="number"
                      inputMode="numeric"
                      min={PLAN_MINIMUM_INR.personal_training}
                      placeholder={String(PLAN_MINIMUM_INR.personal_training)}
                      value={personalPrice}
                      onChange={e => { setPersonalPrice(e.target.value); setErrors(p => ({ ...p, personalPrice: '' })) }}
                      error={errors.personalPrice}
                    />
                  )}
                </div>

                <Textarea
                  label="Bio & Qualifications"
                  rows={5}
                  maxLength={1500}
                  placeholder="Your background, qualifications and approach..."
                  value={bio}
                  onChange={e => { setBio(e.target.value); setErrors(p => ({ ...p, bio: '' })) }}
                  error={errors.bio}
                  helperText={`${bio.trim().length} / 1500 characters`}
                />

                <ChipGroup
                  legend="Specialties"
                  options={specialtyOptions}
                  selected={specialties}
                  onToggle={toggle(setSpecialties, 'specialties')}
                  error={errors.specialties}
                />

                <ChipGroup
                  legend="Coaching Languages"
                  options={languageOptions}
                  selected={languages}
                  onToggle={toggle(setLanguages, 'languagesSpoken')}
                  error={errors.languagesSpoken}
                />

                <div className="space-y-1.5">
                  <UploadPicker
                    label="New Certificates (optional)"
                    files={certificates}
                    setFiles={setCertificates}
                    max={MAX_CERTIFICATES}
                    kind="document"
                    error={errors.certifications}
                  />
                  <p className="text-[11px] text-ink-500">
                    {profile?.certifications?.length
                      ? `You have ${profile.certifications.length} certificate${profile.certifications.length === 1 ? '' : 's'} on file. `
                      : ''}
                    New uploads replace the certificates on file; upload none to keep them.
                  </p>
                </div>

                <UploadPicker
                  label="New Profile Photo (optional)"
                  files={photo}
                  setFiles={setPhoto}
                  max={1}
                  kind="image"
                  error={errors.profilePhoto}
                />

                <div className="pt-4 flex gap-3">
                  <Button type="button" variant="secondary" onClick={handleSignOut} className="flex-1">
                    Sign Out
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={submitting}
                    disabled={submitting}
                    className="flex-1"
                  >
                    Resubmit for Review
                  </Button>
                </div>
              </form>
            </>
          )}
        </Card>
      </div>

      <footer className="text-center text-[11px] text-ink-500 py-4">
        FITFORGE ATHLETIC PERFORMANCE · COACH RE-EVALUATION
      </footer>
    </div>
  )
}

import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Check, ArrowRight, Users, TrendingUp, MessageSquare, Video, AlertCircle } from 'lucide-react'
import { z } from 'zod'
import { useAuth } from '../../../shared/context/AuthContext'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { homePathFor } from '../../../shared/utils/navigation'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import { Input, PasswordInput, Textarea } from '../../../shared/components/Input'
import { EditorialHeadline, LabelBox, MetaCorner, PlusChip } from '../../../shared/components/EditorialPrimitives'
import OtpVerifyPanel from '../components/OtpVerifyPanel'
import PasswordRules from '../components/PasswordRules'
import UploadPicker from '../components/UploadPicker'
import {
  nameSchema, emailSchema, passwordSchema, zodFieldErrors, serverFieldErrors,
  PLAN_MINIMUM_INR, COACH_SPECIALTIES, COACH_LANGUAGES, MAX_CERTIFICATES, browserTimeZone
} from '../components/authHelpers'

const COACH_ROLES = ['trainer', 'wellness_coach']

const accountSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string().min(1, 'Please confirm your password.'),
}).refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match.', path: ['confirmPassword'] })

/** Checks the application fields the way POST /trainers/complete-registration does. */
const validateProfile = ({ bio, experience, wellnessPrice, personalPrice, specialties, languages, coachRole }) => {
  const errs = {}
  const bioLen = bio.trim().length
  if (bioLen < 30) errs.bio = 'Write at least 30 characters about your experience and approach.'
  else if (bioLen > 1500) errs.bio = 'Keep the bio under 1500 characters.'
  if (experience !== '') {
    const n = Number(experience)
    if (!Number.isInteger(n) || n < 0 || n > 60) errs.experience = 'Enter whole years between 0 and 60.'
  }
  if (wellnessPrice !== '') {
    const n = Number(wellnessPrice)
    if (!Number.isInteger(n) || n < PLAN_MINIMUM_INR.wellness || n > 100000) {
      errs.wellnessPrice = `Enter a whole amount from ₹${PLAN_MINIMUM_INR.wellness} to ₹100000.`
    }
  }
  if (coachRole === 'trainer' && personalPrice !== '') {
    const n = Number(personalPrice)
    if (!Number.isInteger(n) || n < PLAN_MINIMUM_INR.personal_training || n > 100000) {
      errs.personalPrice = `Enter a whole amount from ₹${PLAN_MINIMUM_INR.personal_training} to ₹100000.`
    }
  }
  if (specialties.length < 1) errs.specialties = 'Pick at least one specialty.'
  if (specialties.length > 12) errs.specialties = 'Pick up to 12 specialties.'
  if (languages.length > 10) errs.languagesSpoken = 'Pick up to 10 languages.'
  return errs
}

// ── Monochrome Step Indicator ───────────────────────────────────────────────
function StepIndicator({ current, total }) {
  return (
    <ol className="flex items-center justify-between mb-8 px-2" aria-label={`Step ${current} of ${total}`}>
      {Array.from({ length: total }, (_, i) => {
        const step = i + 1
        const isDone = step < current
        const isActive = step === current
        return (
          <li key={step} className="flex items-center flex-1 last:flex-none" aria-current={isActive ? 'step' : undefined}>
            <div
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 shrink-0 ${
                isDone
                  ? 'bg-ink-950 text-white'
                  : isActive
                  ? 'bg-white text-ink-950 border-2 border-ink-950 shadow-sm'
                  : 'bg-white/40 border border-line text-ink-300'
              }`}
            >
              {isDone ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : step}
            </div>
            {i < total - 1 && (
              <div
                className={`flex-1 h-0.5 mx-2 transition-all duration-300 ${
                  step < current ? 'bg-ink-950' : 'bg-line'
                }`}
              />
            )}
          </li>
        )
      })}
    </ol>
  )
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
                active
                  ? 'bg-ink-950 text-white border-ink-950'
                  : 'bg-white/60 hover:bg-white text-ink-700 border-line'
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

const ErrorBox = ({ children }) => (
  <div role="alert" className="p-3 rounded-xl bg-status-danger/10 border border-status-danger/30 text-status-danger text-xs font-semibold flex items-start gap-2">
    <AlertCircle size={15} className="shrink-0 mt-0.5" />
    <span>{children}</span>
  </div>
)

export default function TrainerRegisterPage() {
  const { registerCoach, user, refreshUser, logout } = useAuth()
  const navigate = useNavigate()

  const isCoach = Boolean(user && COACH_ROLES.includes(user.role))
  const needsApplication = isCoach && (!user.trainerStatus || user.trainerStatus === 'incomplete')

  const [stepState, setStep] = useState(1)
  // A verified coach without an application starts at the profile step.
  const step = needsApplication && stepState < 3 ? 3 : stepState
  const [done, setDone] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [generalError, setGeneralError] = useState('')

  // Step 1: account
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' })
  const [role, setRole] = useState('trainer')
  const [formErrors, setFormErrors] = useState({})
  const [pending, setPending] = useState({ userId: '', email: '' })
  const f = (k) => (e) => {
    setForm(p => ({ ...p, [k]: e.target.value }))
    setFormErrors(p => ({ ...p, [k]: '' }))
    setGeneralError('')
  }

  // Step 3: professional profile
  const [selectedSpecialties, setSelectedSpecialties] = useState([])
  const [selectedLanguages, setSelectedLanguages] = useState([])
  const [bio, setBio] = useState('')
  const [experience, setExperience] = useState('')
  const [wellnessPrice, setWellnessPrice] = useState('')
  const [personalPrice, setPersonalPrice] = useState('')
  const [profileErrors, setProfileErrors] = useState({})

  // Step 4: files
  const [photo, setPhoto] = useState([])
  const [certificates, setCertificates] = useState([])
  const [fileErrors, setFileErrors] = useState({})

  const coachRole = isCoach ? user.role : role

  // Already applied (pending / approved / rejected): the right place is the coach area or resubmit.
  if (!done && isCoach && !needsApplication) {
    return <Navigate to={homePathFor(user)} replace />
  }

  const toggle = (setter, clearKey) => (value) => {
    setter(prev => prev.includes(value) ? prev.filter(x => x !== value) : [...prev, value])
    setProfileErrors(p => ({ ...p, [clearKey]: '' }))
  }

  const handleRegister = async (e) => {
    e?.preventDefault()
    setFormErrors({})
    setGeneralError('')
    const parsed = accountSchema.safeParse(form)
    if (!parsed.success) {
      setFormErrors(zodFieldErrors(parsed.error))
      return
    }
    setSubmitting(true)
    const result = await registerCoach(parsed.data.name, parsed.data.email, parsed.data.password, role)
    setSubmitting(false)
    if (result.success && result.userId) {
      setPending({ userId: result.userId, email: result.email || parsed.data.email })
      setStep(2)
    } else {
      setFormErrors(serverFieldErrors(result))
      setGeneralError(result.message || 'Registration failed. Please check the form.')
    }
  }

  const goToDocuments = () => {
    const errs = validateProfile({
      bio, experience, wellnessPrice, personalPrice,
      specialties: selectedSpecialties, languages: selectedLanguages, coachRole
    })
    setProfileErrors(errs)
    if (Object.keys(errs).length === 0) setStep(4)
  }

  const handleFinalSubmit = async () => {
    if (submitting) return
    setGeneralError('')
    if (certificates.length < 1) {
      setFileErrors({ certifications: 'Upload at least one certificate.' })
      return
    }
    setFileErrors({})
    setSubmitting(true)
    try {
      const fd = new FormData()
      fd.append('bio', bio.trim())
      selectedSpecialties.forEach(s => fd.append('specialties', s))
      selectedLanguages.forEach(l => fd.append('languagesSpoken', l))
      if (experience !== '') fd.append('experience', String(Number(experience)))
      // Prices left empty default to the platform minimum on the server.
      if (wellnessPrice !== '') fd.append('wellnessPrice', String(Number(wellnessPrice)))
      if (coachRole === 'trainer' && personalPrice !== '') fd.append('personalPrice', String(Number(personalPrice)))
      if (photo[0]) fd.append('profilePhoto', photo[0])
      certificates.forEach(file => fd.append('certifications', file))

      await apiClient.post('/trainers/complete-registration', fd)
      setDone(true)
      await refreshUser()
    } catch (err) {
      if (err?.status === 409) {
        // Already applied: reload the account so the guard sends the coach to the right place.
        await refreshUser()
        return
      }
      const errs = serverFieldErrors(err?.data)
      if (errs.certifications || errs.profilePhoto) setFileErrors(errs)
      if (errs.bio || errs.specialties || errs.experience || errs.wellnessPrice || errs.personalPrice || errs.languagesSpoken) {
        setProfileErrors(errs)
        setStep(3)
      }
      setGeneralError(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleSignOut = async () => {
    await logout()
    navigate('/')
  }

  // Done State
  if (done) {
    return (
      <div className="min-h-screen bg-canvas-gradient text-ink-950 font-editorial flex items-center justify-center p-6 relative">
        <Card variant="glass-l3" className="max-w-md w-full p-8 sm:p-12 text-center shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-ink-950 text-white flex items-center justify-center mx-auto mb-6 shadow-md">
            <Check size={28} strokeWidth={3} aria-hidden="true" />
          </div>
          <span className="text-[11px] font-mono uppercase tracking-widest text-ink-500 block mb-1">
            APPLICATION UNDER REVIEW
          </span>
          <h1 className="text-3xl font-black font-syne uppercase text-ink-950 mb-3 tracking-tight">
            Application Received.
          </h1>
          <p className="text-sm text-ink-500 font-medium mb-8 leading-relaxed" role="status">
            We will review your application and certificates shortly. You can sign in at any time to check its status;
            you will also get a notification when it has been reviewed.
          </p>
          <Button variant="primary" fullWidth onClick={() => navigate('/trainer/dashboard', { replace: true })}>
            Go to Coach Area
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-canvas-gradient text-ink-950 font-editorial flex flex-col justify-between relative overflow-x-hidden">
      {/* ── Top Bar ── */}
      <header className="relative z-50 w-full pt-8 px-6 sm:px-12 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 group">
          <span className="text-2xl font-black tracking-tight text-ink-950 font-syne group-hover:opacity-80 transition-opacity">
            FITFORGE
          </span>
          <span className="text-ink-950 font-bold text-[10px] tracking-widest uppercase ml-2 border border-line px-2.5 py-0.5 rounded-pill bg-white/70 hidden sm:block shadow-sm">
            COACH ADMISSIONS
          </span>
        </Link>
        {isCoach ? (
          <button
            type="button"
            onClick={handleSignOut}
            className="text-xs font-bold text-ink-700 hover:text-ink-950 uppercase tracking-wider transition-colors border-b border-ink-950/20 hover:border-ink-950 pb-0.5 cursor-pointer"
          >
            Sign Out
          </button>
        ) : (
          <Link
            to="/auth/trainer-login"
            className="text-xs font-bold text-ink-700 hover:text-ink-950 uppercase tracking-wider transition-colors border-b border-ink-950/20 hover:border-ink-950 pb-0.5"
          >
            Coach Login &rarr;
          </Link>
        )}
      </header>

      {/* ── Main Layout ── */}
      <main className="flex-1 flex flex-col lg:flex-row items-center justify-center px-4 sm:px-8 py-10 z-10 relative max-w-7xl mx-auto w-full gap-12 lg:gap-16">

        {/* Left Column: Editorial Presentation */}
        <div className="w-full lg:w-1/2 flex flex-col items-center lg:items-start text-center lg:text-left">
          <div className="w-full max-w-lg mb-4">
            <MetaCorner leftText="COACH ONBOARDING" rightText={`STEP 0${step} / 04`} />
          </div>

          <div className="mb-4">
            <EditorialHeadline as="h1" size="display-l">
              Coach the<br />Next Generation.
            </EditorialHeadline>
          </div>

          <div className="flex flex-wrap gap-2 mb-6 justify-center lg:justify-start">
            <LabelBox text="CERTIFIED COACHES ONLY" />
            <LabelBox text="SET YOUR OWN PRICES" />
          </div>

          <p className="text-ink-500 text-sm sm:text-base font-medium max-w-md mb-8 leading-relaxed">
            Apply to coach on FitForge as a personal trainer or wellness coach. You set your monthly prices
            (from ₹{PLAN_MINIMUM_INR.wellness} for Wellness and ₹{PLAN_MINIMUM_INR.personal_training} for Personal Training);
            FitForge keeps a 5% commission.
          </p>

          <div className="flex flex-wrap gap-2.5 justify-center lg:justify-start max-w-lg">
            {[
              { icon: Users, text: 'Your Client Roster' },
              { icon: TrendingUp, text: 'Earnings & Payouts' },
              { icon: MessageSquare, text: 'Plans & Chat' },
              { icon: Video, text: 'Live Sessions (Trainers)' },
            ].map(({ icon: Icon, text }) => (
              <div
                key={text}
                className="inline-flex items-center gap-2 px-3.5 py-2 bg-white/70 backdrop-blur-md border border-line rounded-pill shadow-sm text-xs font-bold text-ink-700"
              >
                <PlusChip />
                <Icon size={14} className="text-ink-950" aria-hidden="true" />
                <span>{text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Multi-Step Card */}
        <div className="w-full lg:w-5/12 max-w-md relative z-10">
          <Card variant="glass-l3" className="p-6 sm:p-10 shadow-2xl">
            <StepIndicator current={step} total={4} />

            {/* STEP 1: Account */}
            {step === 1 && (
              <form className="space-y-4" onSubmit={handleRegister} noValidate>
                <div className="mb-4">
                  <h2 className="text-2xl font-black font-syne tracking-tight uppercase text-ink-950">
                    Coach Account
                  </h2>
                  <p className="text-xs text-ink-500 font-medium mt-1">
                    Choose your coaching track and create your sign-in.
                  </p>
                </div>

                <fieldset>
                  <legend className="text-[11px] font-bold uppercase tracking-wider text-ink-500 block mb-2">
                    Coaching Track
                  </legend>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'trainer', label: 'Personal Trainer' },
                      { id: 'wellness_coach', label: 'Wellness Coach' },
                    ].map(({ id, label }) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={role === id}
                        onClick={() => setRole(id)}
                        className={`py-3 px-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border ${
                          role === id
                            ? 'bg-ink-950 text-white border-ink-950 shadow-sm'
                            : 'bg-white/60 hover:bg-white text-ink-700 border-line'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-ink-500 mt-1.5">
                    {role === 'trainer'
                      ? 'Trainers offer Wellness and Personal Training plans, including live sessions.'
                      : 'Wellness coaches offer the Wellness plan (plans and chat, no live sessions).'}
                  </p>
                </fieldset>

                <Input
                  label="Full Name"
                  type="text"
                  autoComplete="name"
                  placeholder="Marcus Vance"
                  value={form.name}
                  onChange={f('name')}
                  error={formErrors.name}
                  maxLength={60}
                  required
                />

                <Input
                  label="Email"
                  type="email"
                  autoComplete="email"
                  placeholder="marcus@coach.com"
                  value={form.email}
                  onChange={f('email')}
                  error={formErrors.email}
                  required
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <PasswordInput
                    label="Password"
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={form.password}
                    onChange={f('password')}
                    error={formErrors.password}
                    maxLength={128}
                    required
                  />
                  <PasswordInput
                    label="Confirm"
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={form.confirmPassword}
                    onChange={f('confirmPassword')}
                    error={formErrors.confirmPassword}
                    maxLength={128}
                    required
                  />
                </div>
                <PasswordRules password={form.password} />

                {generalError && <ErrorBox>{generalError}</ErrorBox>}

                <div className="pt-2">
                  <Button type="submit" variant="primary" fullWidth loading={submitting} disabled={submitting}>
                    <span>Continue to Verification</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Button>
                </div>

                <div className="text-center pt-3 border-t border-line">
                  <p className="text-xs text-ink-500">
                    Existing coach?{' '}
                    <Link to="/auth/trainer-login" className="text-ink-950 font-bold hover:underline">
                      Coach Sign In
                    </Link>
                  </p>
                </div>
              </form>
            )}

            {/* STEP 2: OTP */}
            {step === 2 && (
              <div className="space-y-6">
                <div className="mb-2">
                  <h2 className="text-2xl font-black font-syne tracking-tight uppercase text-ink-950">
                    Verify Email
                  </h2>
                  <p className="text-xs text-ink-500 font-medium mt-1">
                    We emailed you a 6-digit code. It is valid for 10 minutes.
                  </p>
                </div>
                <OtpVerifyPanel
                  userId={pending.userId}
                  email={pending.email}
                  initialCooldown={60}
                  submitLabel="Verify & Continue"
                  onBack={() => setStep(1)}
                  onVerified={() => {
                    setStep(3)
                    // Store the coach's time zone (sign-up cannot send it); not critical if it fails.
                    const tz = browserTimeZone()
                    if (tz) apiClient.put('/users/profile', { timezone: tz }).catch(() => {})
                  }}
                />
              </div>
            )}

            {/* STEP 3: Professional Profile */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="mb-2">
                  <h2 className="text-2xl font-black font-syne tracking-tight uppercase text-ink-950">
                    Coaching Profile
                  </h2>
                  <p className="text-xs text-ink-500 font-medium mt-1">
                    This is what clients see on your public profile.
                  </p>
                </div>

                <Input
                  label="Years of Experience"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={60}
                  placeholder="5"
                  value={experience}
                  onChange={e => { setExperience(e.target.value); setProfileErrors(p => ({ ...p, experience: '' })) }}
                  error={profileErrors.experience}
                />

                <div className={`grid gap-3 ${coachRole === 'trainer' ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  <Input
                    label="Wellness plan (₹/month)"
                    type="number"
                    inputMode="numeric"
                    min={PLAN_MINIMUM_INR.wellness}
                    placeholder={String(PLAN_MINIMUM_INR.wellness)}
                    value={wellnessPrice}
                    onChange={e => { setWellnessPrice(e.target.value); setProfileErrors(p => ({ ...p, wellnessPrice: '' })) }}
                    error={profileErrors.wellnessPrice}
                  />
                  {coachRole === 'trainer' && (
                    <Input
                      label="Personal Training (₹/month)"
                      type="number"
                      inputMode="numeric"
                      min={PLAN_MINIMUM_INR.personal_training}
                      placeholder={String(PLAN_MINIMUM_INR.personal_training)}
                      value={personalPrice}
                      onChange={e => { setPersonalPrice(e.target.value); setProfileErrors(p => ({ ...p, personalPrice: '' })) }}
                      error={profileErrors.personalPrice}
                    />
                  )}
                </div>
                <p className="text-[11px] text-ink-500 -mt-2">Leave a price empty to use the platform minimum.</p>

                <Textarea
                  label="Professional Bio & Training Philosophy"
                  rows={4}
                  maxLength={1500}
                  placeholder="Describe your training approach, qualifications and the clients you work best with (30–1500 characters)."
                  value={bio}
                  onChange={e => { setBio(e.target.value); setProfileErrors(p => ({ ...p, bio: '' })) }}
                  error={profileErrors.bio}
                  helperText={`${bio.trim().length} / 1500 characters (minimum 30)`}
                  required
                />

                <ChipGroup
                  legend="Specialties (pick at least one)"
                  options={COACH_SPECIALTIES}
                  selected={selectedSpecialties}
                  onToggle={toggle(setSelectedSpecialties, 'specialties')}
                  error={profileErrors.specialties}
                />

                <ChipGroup
                  legend="Coaching Languages"
                  options={COACH_LANGUAGES}
                  selected={selectedLanguages}
                  onToggle={toggle(setSelectedLanguages, 'languagesSpoken')}
                  error={profileErrors.languagesSpoken}
                />

                {generalError && <ErrorBox>{generalError}</ErrorBox>}

                <div className="flex gap-3 pt-3">
                  <Button variant="primary" onClick={goToDocuments} fullWidth>
                    Continue to Documents
                  </Button>
                </div>
              </div>
            )}

            {/* STEP 4: Documents Upload */}
            {step === 4 && (
              <div className="space-y-5">
                <div className="mb-2">
                  <h2 className="text-2xl font-black font-syne tracking-tight uppercase text-ink-950">
                    Certifications
                  </h2>
                  <p className="text-xs text-ink-500 font-medium mt-1">
                    Upload proof of your credentials (for example NASM, ACE, ISSA or CSCS). At least one is required.
                  </p>
                </div>

                <UploadPicker
                  label="Certificates"
                  files={certificates}
                  setFiles={(next) => { setCertificates(next); setFileErrors(p => ({ ...p, certifications: '' })) }}
                  max={MAX_CERTIFICATES}
                  kind="document"
                  error={fileErrors.certifications}
                />

                <UploadPicker
                  label="Profile Photo (optional)"
                  files={photo}
                  setFiles={setPhoto}
                  max={1}
                  kind="image"
                  error={fileErrors.profilePhoto}
                />

                {generalError && <ErrorBox>{generalError}</ErrorBox>}

                <div className="flex gap-3 pt-2">
                  <Button variant="secondary" onClick={() => setStep(3)} className="flex-1" disabled={submitting}>
                    Back
                  </Button>
                  <Button
                    variant="primary"
                    onClick={handleFinalSubmit}
                    loading={submitting}
                    disabled={submitting}
                    className="flex-1"
                  >
                    Submit Application
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      </main>

      <footer className="relative z-10 py-6 px-6 text-center text-[11px] text-ink-500">
        FITFORGE ATHLETIC PERFORMANCE · COACH ADMISSIONS
      </footer>
    </div>
  )
}

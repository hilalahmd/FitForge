import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Check, Target, Dumbbell, Heart, ArrowRight, AlertCircle } from 'lucide-react'
import { z } from 'zod'
import { useAuth } from '../../../shared/context/AuthContext'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { homePathFor } from '../../../shared/utils/navigation'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import { Input, PasswordInput, Select } from '../../../shared/components/Input'
import { EditorialHeadline, LabelBox, MetaCorner, PlusChip } from '../../../shared/components/EditorialPrimitives'
import GoogleSignIn from '../components/GoogleSignIn'
import OtpVerifyPanel from '../components/OtpVerifyPanel'
import PasswordRules from '../components/PasswordRules'
import {
  nameSchema, emailSchema, passwordSchema, zodFieldErrors, serverFieldErrors,
  signInFailureMessage, redirectFrom, browserTimeZone
} from '../components/authHelpers'

// ── Step 1 schema (matches POST /auth/register) ─────────────────────────────
const accountSchema = z.object({
  fullName: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string().min(1, 'Please confirm your password.'),
}).refine(
  (data) => data.password === data.confirmPassword,
  { message: 'Passwords do not match.', path: ['confirmPassword'] }
)

// ── Body metrics (matches PUT /users/body-metrics ranges) ───────────────────
const optionalNumber = (min, max, label) =>
  z.union([
    z.literal(''),
    z.coerce.number({ message: `${label} must be a number.` })
      .min(min, `${label} must be between ${min} and ${max}.`)
      .max(max, `${label} must be between ${min} and ${max}.`)
  ])
const metricsSchema = z.object({
  height: optionalNumber(50, 260, 'Height'),
  weight: optionalNumber(20, 400, 'Weight'),
  age: optionalNumber(13, 110, 'Age'),
  gender: z.enum(['', 'male', 'female', 'other']),
  activityLevel: z.string().max(40),
})

// ── Step Indicator (Monochrome Editorial) ───────────────────────────────────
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

// Same values the profile page offers, so they show up there unchanged.
const GOALS = [
  { id: 'Weight Loss', label: 'Lose Weight',  icon: Target },
  { id: 'Muscle Gain', label: 'Build Muscle', icon: Dumbbell },
  { id: 'Maintenance', label: 'Stay Healthy', icon: Heart },
]
const ACTIVITY_LEVELS = [
  { value: '', label: 'Select baseline activity' },
  { value: 'Sedentary', label: 'Sedentary (desk work / low activity)' },
  { value: 'Lightly Active', label: 'Lightly Active (1–3 sessions / wk)' },
  { value: 'Moderately Active', label: 'Moderately Active (3–5 sessions / wk)' },
  { value: 'Very Active', label: 'Very Active (6+ intensive sessions)' },
]
const LANGUAGES = ['English', 'Hindi', 'Malayalam', 'Tamil', 'Kannada', 'Telugu']

const ErrorBox = ({ children }) => (
  <div role="alert" className="p-3 rounded-xl bg-status-danger/10 border border-status-danger/30 text-status-danger text-xs font-semibold flex items-start gap-2">
    <AlertCircle size={15} className="shrink-0 mt-0.5" />
    <span>{children}</span>
  </div>
)

export default function RegisterPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { register, googleAuth } = useAuth()
  const [step, setStep]     = useState(1)
  const [done, setDone]     = useState(null) // null | { saved: boolean }
  const [regError, setRegError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [busy, setBusy] = useState(false)

  // Step 1 → server
  const [form1, setForm1] = useState({ fullName: '', email: '', password: '', confirmPassword: '' })
  const [pending, setPending] = useState({ userId: '', email: '' })
  const [signedInUser, setSignedInUser] = useState(null)
  const [codeAlreadySent, setCodeAlreadySent] = useState('')

  // Step 3
  const [language, setLanguage]         = useState('')
  const [selectedGoal, setSelectedGoal] = useState('')

  // Step 4
  const [form3, setForm3] = useState({ height: '', weight: '', age: '', gender: '', activityLevel: '' })
  const [metricErrors, setMetricErrors] = useState({})
  const [saveError, setSaveError] = useState('')

  const redirect = redirectFrom(location.search)
  const finalDestination = () => redirect || homePathFor(signedInUser)

  const f1 = (k) => (e) => {
    setForm1(p => ({ ...p, [k]: e.target.value }))
    setRegError('')
    setFieldErrors(p => ({ ...p, [k]: '' }))
  }
  const f3 = (k) => (e) => {
    setForm3(p => ({ ...p, [k]: e.target.value }))
    setMetricErrors(p => ({ ...p, [k]: '' }))
  }

  const handleRegister = async (e) => {
    e?.preventDefault()
    setRegError('')
    setFieldErrors({})

    const parsed = accountSchema.safeParse(form1)
    if (!parsed.success) {
      setFieldErrors(zodFieldErrors(parsed.error))
      return
    }

    setBusy(true)
    const result = await register(parsed.data.fullName, parsed.data.email, parsed.data.password)
    setBusy(false)
    if (result.success && result.userId) {
      setPending({ userId: result.userId, email: result.email || parsed.data.email })
      setStep(2)
      return
    }
    const errs = serverFieldErrors(result)
    if (errs.name) errs.fullName = errs.name
    setFieldErrors(errs)
    setRegError(result.message || 'Registration failed. Please try again.')
    // 429 here means a code was sent less than a minute ago: let the user enter that code.
    setCodeAlreadySent(result.status === 429 ? parsed.data.email : '')
  }

  const handleGoogle = async (credential) => {
    setRegError('')
    setBusy(true)
    const result = await googleAuth(credential)
    setBusy(false)
    if (result.success && result.user) navigate(redirect || homePathFor(result.user), { replace: true })
    else setRegError(signInFailureMessage(result))
  }

  // After verify-otp the session is already active; no separate login is needed.
  const handleVerified = (user) => {
    setSignedInUser(user)
    setStep(3)
  }

  /** Saves what the user filled in (profile + body metrics) and finishes. */
  const handleFinish = async (includeMetrics = true) => {
    setSaveError('')
    const bodyMetrics = {}
    if (includeMetrics) {
      const parsed = metricsSchema.safeParse(form3)
      if (!parsed.success) {
        setMetricErrors(zodFieldErrors(parsed.error))
        return
      }
      const m = parsed.data
      if (m.height !== '') bodyMetrics.height = m.height
      if (m.weight !== '') bodyMetrics.weight = m.weight
      if (m.age !== '') bodyMetrics.age = m.age
      if (m.gender) bodyMetrics.gender = m.gender
      if (m.activityLevel) bodyMetrics.activityLevel = m.activityLevel
    }
    if (selectedGoal) bodyMetrics.goal = selectedGoal

    const profile = {}
    if (language) profile.preferredLanguage = language
    // Day-based logs (nutrition, progress) use the account's time zone.
    const tz = browserTimeZone()
    if (tz) profile.timezone = tz

    setBusy(true)
    try {
      if (Object.keys(profile).length) await apiClient.put('/users/profile', profile)
      if (Object.keys(bodyMetrics).length) await apiClient.put('/users/body-metrics', { bodyMetrics })
      setDone({ saved: Object.keys(bodyMetrics).length > 0 || Boolean(language) })
    } catch (err) {
      if (err?.data?.errors) setMetricErrors(serverFieldErrors(err.data))
      setSaveError(errorMessage(err))
    } finally {
      setBusy(false)
    }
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
            ACCOUNT CREATED
          </span>
          <h1 className="text-3xl font-black font-syne uppercase text-ink-950 mb-3 tracking-tight">
            Account Ready.
          </h1>
          <p className="text-sm text-ink-500 font-medium mb-8 leading-relaxed" role="status">
            {done.saved
              ? 'Welcome to FitForge. Your profile details are saved; you can change them any time in your profile.'
              : 'Welcome to FitForge. You can add your goals and body metrics later in your profile.'}
          </p>
          <Button
            variant="primary"
            fullWidth
            onClick={() => navigate(finalDestination(), { replace: true })}
          >
            <span>Continue</span>
            <ArrowRight size={16} aria-hidden="true" />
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
            MEMBER ONBOARDING
          </span>
        </Link>
        {step === 1 && (
          <Link
            to={`/auth/login${location.search}`}
            className="text-xs font-bold text-ink-700 hover:text-ink-950 uppercase tracking-wider transition-colors border-b border-ink-950/20 hover:border-ink-950 pb-0.5"
          >
            Sign In &rarr;
          </Link>
        )}
      </header>

      {/* ── Main Layout ── */}
      <main className="flex-1 flex flex-col lg:flex-row items-center justify-center px-4 sm:px-8 py-10 z-10 relative max-w-7xl mx-auto w-full gap-12 lg:gap-16">

        {/* Left Editorial Presentation */}
        <div className="w-full lg:w-1/2 flex flex-col items-center lg:items-start text-center lg:text-left">
          <div className="w-full max-w-lg mb-4">
            <MetaCorner leftText="REGISTRATION" rightText={`STEP 0${step} / 04`} />
          </div>

          <div className="mb-4">
            <EditorialHeadline as="h1" size="display-l">
              Precision Fitness<br />Begins Here.
            </EditorialHeadline>
          </div>

          <div className="flex flex-wrap gap-2 mb-6 justify-center lg:justify-start">
            <LabelBox text="TAILORED ONBOARDING" />
            <LabelBox text="CERTIFIED COACHES" />
          </div>

          <p className="text-ink-500 text-sm sm:text-base font-medium max-w-md mb-8 leading-relaxed">
            Create your account to track your workouts, meals and progress, and to work with a certified coach.
          </p>

          <div className="flex flex-wrap gap-2.5 justify-center lg:justify-start max-w-lg">
            {['Certified Coaches', 'Progress Tracking', 'Diet Plan Generator', 'Workout Log'].map((text) => (
              <span
                key={text}
                className="inline-flex items-center gap-2 px-3.5 py-2 bg-white/70 backdrop-blur-md border border-line rounded-pill shadow-sm text-xs font-bold text-ink-700"
              >
                <PlusChip />
                {text}
              </span>
            ))}
          </div>
        </div>

        {/* Right Form Container */}
        <div className="w-full lg:w-5/12 max-w-md relative z-10">
          <Card variant="glass-l3" className="p-6 sm:p-10 shadow-2xl">
            <StepIndicator current={step} total={4} />

            {/* STEP 1: Account Details */}
            {step === 1 && (
              <form className="space-y-4" onSubmit={handleRegister} noValidate>
                <div className="mb-6">
                  <h2 className="text-2xl font-black font-syne tracking-tight uppercase text-ink-950">
                    Account Details
                  </h2>
                  <p className="text-xs text-ink-500 font-medium mt-1">
                    Your name, email and a password.
                  </p>
                </div>

                <Input
                  label="Full Name"
                  type="text"
                  autoComplete="name"
                  placeholder="Alex Mercer"
                  value={form1.fullName}
                  onChange={f1('fullName')}
                  error={fieldErrors.fullName}
                  maxLength={60}
                  required
                />

                <Input
                  label="Email Address"
                  type="email"
                  autoComplete="email"
                  placeholder="alex@domain.com"
                  value={form1.email}
                  onChange={f1('email')}
                  error={fieldErrors.email}
                  required
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <PasswordInput
                    label="Password"
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={form1.password}
                    onChange={f1('password')}
                    error={fieldErrors.password}
                    maxLength={128}
                    required
                  />
                  <PasswordInput
                    label="Confirm"
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={form1.confirmPassword}
                    onChange={f1('confirmPassword')}
                    error={fieldErrors.confirmPassword}
                    maxLength={128}
                    required
                  />
                </div>
                <PasswordRules password={form1.password} />

                {regError && (
                  <ErrorBox>
                    {regError}
                    {/already/i.test(regError) && (
                      <> <Link to={`/auth/login${location.search}`} className="underline font-bold">Sign in instead</Link></>
                    )}
                    {codeAlreadySent && (
                      <> <Link
                        to="/auth/verify-email"
                        state={{ email: codeAlreadySent, codeSent: true, redirect: redirect || '' }}
                        className="underline font-bold"
                      >Enter the code we sent</Link></>
                    )}
                  </ErrorBox>
                )}

                <div className="pt-2">
                  <Button type="submit" variant="primary" fullWidth loading={busy} disabled={busy}>
                    <span>Continue to Verification</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Button>
                </div>

                <GoogleSignIn text="signup_with" onCredential={handleGoogle} onError={setRegError} />

                <div className="text-center space-y-1 pt-3 border-t border-line">
                  <p className="text-xs text-ink-500">
                    Already a member?{' '}
                    <Link to={`/auth/login${location.search}`} className="text-ink-950 font-bold hover:underline">
                      Sign in
                    </Link>
                  </p>
                  <p className="text-xs text-ink-500">
                    Are you a coach?{' '}
                    <Link to="/auth/trainer-register" className="text-ink-950 font-bold hover:underline">
                      Apply as Coach &rarr;
                    </Link>
                  </p>
                </div>
              </form>
            )}

            {/* STEP 2: OTP Verification */}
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
                  onVerified={handleVerified}
                />
              </div>
            )}

            {/* STEP 3: Goals */}
            {step === 3 && (
              <div className="space-y-6">
                <div className="mb-4">
                  <h2 className="text-2xl font-black font-syne tracking-tight uppercase text-ink-950">
                    Your Goals
                  </h2>
                  <p className="text-xs text-ink-500 font-medium mt-1">
                    Your email is verified and you are signed in. These details are optional.
                  </p>
                </div>

                <Select
                  label="Preferred Language"
                  value={language}
                  onChange={e => setLanguage(e.target.value)}
                  options={[{ value: '', label: 'Select preferred language' }, ...LANGUAGES.map(l => ({ value: l, label: l }))]}
                />

                <fieldset>
                  <legend className="text-[11px] font-bold uppercase tracking-wider text-ink-500 block mb-2">
                    Primary Fitness Goal
                  </legend>
                  <div className="grid grid-cols-3 gap-2.5">
                    {GOALS.map(({ id, label, icon: Icon }) => {
                      const active = selectedGoal === id
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setSelectedGoal(active ? '' : id)}
                          className={`p-3.5 rounded-2xl border flex flex-col items-center text-center gap-2 transition-all cursor-pointer ${
                            active
                              ? 'bg-ink-950 text-white border-ink-950 shadow-md'
                              : 'bg-white/60 hover:bg-white text-ink-700 border-line'
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center ${
                              active ? 'bg-white/20 text-white' : 'bg-black/5 text-ink-950'
                            }`}
                          >
                            <Icon size={16} aria-hidden="true" />
                          </div>
                          <span className="text-xs font-bold">{label}</span>
                        </button>
                      )
                    })}
                  </div>
                </fieldset>

                {saveError && <ErrorBox>{saveError}</ErrorBox>}

                <div className="flex gap-3 pt-4">
                  <Button variant="secondary" onClick={() => handleFinish(false)} className="flex-1" loading={busy} disabled={busy}>
                    Finish now
                  </Button>
                  <Button variant="primary" onClick={() => setStep(4)} className="flex-1">
                    Continue
                  </Button>
                </div>
              </div>
            )}

            {/* STEP 4: Body Metrics */}
            {step === 4 && (
              <div className="space-y-4">
                <div className="mb-4">
                  <h2 className="text-2xl font-black font-syne tracking-tight uppercase text-ink-950">
                    Physical Metrics
                  </h2>
                  <p className="text-xs text-ink-500 font-medium mt-1">
                    Optional. Used for your calorie targets and progress charts.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Height (cm)"
                    type="number"
                    inputMode="decimal"
                    min={50}
                    max={260}
                    placeholder="175"
                    value={form3.height}
                    onChange={f3('height')}
                    error={metricErrors.height}
                  />
                  <Input
                    label="Weight (kg)"
                    type="number"
                    inputMode="decimal"
                    min={20}
                    max={400}
                    placeholder="72"
                    value={form3.weight}
                    onChange={f3('weight')}
                    error={metricErrors.weight}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Age"
                    type="number"
                    inputMode="numeric"
                    min={13}
                    max={110}
                    placeholder="26"
                    value={form3.age}
                    onChange={f3('age')}
                    error={metricErrors.age}
                  />
                  <Select
                    label="Gender"
                    value={form3.gender}
                    onChange={f3('gender')}
                    error={metricErrors.gender}
                    options={[
                      { value: '', label: 'Select' },
                      { value: 'male', label: 'Male' },
                      { value: 'female', label: 'Female' },
                      { value: 'other', label: 'Other' },
                    ]}
                  />
                </div>

                <Select
                  label="Daily Activity Level"
                  value={form3.activityLevel}
                  onChange={f3('activityLevel')}
                  options={ACTIVITY_LEVELS}
                />

                {saveError && <ErrorBox>{saveError}</ErrorBox>}

                <div className="flex gap-3 pt-4">
                  <Button variant="secondary" onClick={() => setStep(3)} className="flex-1" disabled={busy}>
                    Back
                  </Button>
                  <Button variant="primary" onClick={() => handleFinish(true)} className="flex-1" loading={busy} disabled={busy}>
                    Save & Finish
                  </Button>
                </div>
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => handleFinish(false)}
                    disabled={busy}
                    className="text-xs text-ink-500 hover:text-ink-950 font-semibold underline cursor-pointer"
                  >
                    Skip body metrics
                  </button>
                </div>
              </div>
            )}
          </Card>
        </div>
      </main>

      <footer className="relative z-10 py-6 px-6 text-center text-[11px] text-ink-500">
        FITFORGE ATHLETIC PERFORMANCE · ALL RIGHTS RESERVED
      </footer>
    </div>
  )
}

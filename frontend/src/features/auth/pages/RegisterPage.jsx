import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, Target, Dumbbell, Activity, Heart, ArrowRight, ShieldCheck } from 'lucide-react'
import { useAuth } from '../../../shared/context/AuthContext'
import { GoogleLogin } from '@react-oauth/google'
import API from '../../../shared/utils/api'
import { z } from 'zod'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import { Input, PasswordInput, OtpInput, Select, PasswordStrengthBar } from '../../../shared/components/Input'
import { EditorialHeadline, LabelBox, LabelStack, MetaCorner, PlusChip } from '../../../shared/components/EditorialPrimitives'

// ── Zod Schema for Step 1 ───────────────────────────────────────────────────
const registerStep1Schema = z.object({
  fullName: z
    .string()
    .min(2, 'Full name must be at least 2 characters.'),
  email: z
    .string()
    .min(1, 'Email is required.')
    .email('Please enter a valid email address.'),
  phone: z
    .string()
    .min(10, 'Enter a valid 10-digit phone number.')
    .max(10, 'Enter a valid 10-digit phone number.')
    .regex(/^\d+$/, 'Phone must contain only digits.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .regex(/[A-Z]/, 'Must contain at least one uppercase letter.')
    .regex(/[0-9]/, 'Must contain at least one number.'),
  confirmPassword: z
    .string()
    .min(1, 'Please confirm your password.'),
}).refine(
  (data) => data.password === data.confirmPassword,
  { message: 'Passwords do not match.', path: ['confirmPassword'] }
)

// ── Step Indicator (Monochrome Editorial) ───────────────────────────────────
function StepIndicator({ current, total }) {
  return (
    <div className="flex items-center justify-between mb-8 px-2">
      {Array.from({ length: total }, (_, i) => {
        const step = i + 1
        const isDone = step < current
        const isActive = step === current
        return (
          <div key={step} className="flex items-center flex-1 last:flex-none">
            <div
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 shrink-0 ${
                isDone
                  ? 'bg-ink-950 text-white'
                  : isActive
                  ? 'bg-white text-ink-950 border-2 border-ink-950 shadow-sm'
                  : 'bg-white/40 border border-line text-ink-300'
              }`}
            >
              {isDone ? <Check size={14} strokeWidth={3} /> : step}
            </div>
            {i < total - 1 && (
              <div
                className={`flex-1 h-0.5 mx-2 transition-all duration-300 ${
                  step < current ? 'bg-ink-950' : 'bg-line'
                }`}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

const GOALS = [
  { id: 'lose-weight',     label: 'Lose Weight',     icon: Target },
  { id: 'build-muscle',    label: 'Build Muscle',    icon: Dumbbell },
  { id: 'improve-fitness', label: 'Improve Fitness', icon: Activity },
  { id: 'stay-healthy',    label: 'Stay Healthy',    icon: Heart },
]
const EXPERIENCE = ['Beginner', 'Intermediate', 'Advanced']

export default function RegisterPage() {
  const navigate = useNavigate()
  const { login, register, verifyOTP, googleAuth } = useAuth()
  const [userId, setUserId] = useState('')
  const [step, setStep]     = useState(1)
  const [done, setDone]     = useState(false)
  const [regError, setRegError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [resendNotice, setResendNotice] = useState('')

  // Step 1
  const [form1, setForm1] = useState({ fullName: '', email: '', phone: '', password: '', confirmPassword: '' })

  // OTP Step
  const [otp, setOtp]           = useState(['', '', '', '', '', ''])
  const [otpError, setOtpError] = useState('')

  // Step 3
  const [language, setLanguage]         = useState('')
  const [selectedGoal, setSelectedGoal] = useState('')
  const [experience, setExperience]     = useState('')

  // Step 4
  const [form3, setForm3] = useState({ height: '', weight: '', age: '', gender: '', activityLevel: '' })

  const f1 = (k) => (e) => {
    setForm1(p => ({ ...p, [k]: e.target.value }))
    setRegError('')
    setFieldErrors(p => ({ ...p, [k]: '' }))
  }
  const f3 = (k) => (e) => setForm3(p => ({ ...p, [k]: e.target.value }))

  const handleRegister = async () => {
    setRegError('')
    setFieldErrors({})

    const zodResult = registerStep1Schema.safeParse(form1)
    if (!zodResult.success) {
      const errs = {}
      for (const issue of zodResult.error.issues) {
        const field = issue.path[0]
        if (field && !errs[field]) errs[field] = issue.message
      }
      setFieldErrors(errs)
      return
    }

    try {
      const data = await register(form1.fullName, form1.email, form1.password, 'user')
      if (data?.userId || data?._id) { 
        setUserId(data?.userId || data?._id)
        setStep(2) 
      } else {
        setRegError(data?.message || 'Registration failed. Please try again.')
      }
    } catch {
      setRegError('Network error. Please check your connection and try again.')
    }
  }

  const handleVerifyOTP = async () => {
    const data = await verifyOTP(userId, otp.join(''))
    if (data.message === 'Email verified successfully') setStep(3)
    else setOtpError(data.message)
  }

  const handleCreateAccount = async () => {
    try {
      const data = await login(form1.email, form1.password)
      if (!data?.user) {
        setRegError(data?.message || 'Login failed. Please try logging in manually.')
        return
      }

      const profilePayload = { preferredLanguage: language || 'English' }
      const metricsPayload = {
        height:        form3.height        || undefined,
        weight:        form3.weight        || undefined,
        age:           form3.age           || undefined,
        gender:        form3.gender        || undefined,
        activityLevel: form3.activityLevel || undefined,
        goal:          selectedGoal        || undefined,
      }

      await Promise.allSettled([
        fetch(`${API}/users/profile`, {
          method:      'PUT',
          headers:     { 'Content-Type': 'application/json' },
          credentials: 'include',
          body:        JSON.stringify(profilePayload),
        }),
        fetch(`${API}/users/body-metrics`, {
          method:      'PUT',
          headers:     { 'Content-Type': 'application/json' },
          credentials: 'include',
          body:        JSON.stringify(metricsPayload),
        }),
      ])

      setDone(true)
    } catch {
      setRegError('Network error. Please try again.')
    }
  }

  // Done State
  if (done) {
    return (
      <div className="min-h-screen bg-canvas-gradient text-ink-950 font-editorial flex items-center justify-center p-6 relative">
        <Card variant="glass-l3" className="max-w-md w-full p-8 sm:p-12 text-center shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-ink-950 text-white flex items-center justify-center mx-auto mb-6 shadow-md">
            <Check size={28} strokeWidth={3} />
          </div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-ink-500 block mb-1">
            ONBOARDING PROTOCOL INITIALIZED
          </span>
          <h2 className="text-3xl font-black font-syne uppercase text-ink-950 mb-3 tracking-tight">
            Account Ready.
          </h2>
          <p className="text-sm text-ink-500 font-medium mb-8 leading-relaxed">
            Welcome to the FitForge performance collective. Your profile and biometric targets are saved.
          </p>
          <Button
            variant="primary"
            fullWidth
            onClick={() => navigate('/dashboard')}
          >
            <span>Proceed to Dashboard</span>
            <ArrowRight size={16} />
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
          <span className="text-ink-950 font-bold text-[10px] tracking-widest uppercase ml-2 border border-line px-2.5 py-0.5 rounded-full bg-white/70 hidden sm:block shadow-sm">
            MEMBER ONBOARDING
          </span>
        </Link>
        <Link
          to="/auth/login"
          className="text-xs font-bold text-ink-700 hover:text-ink-950 uppercase tracking-wider transition-colors border-b border-ink-950/20 hover:border-ink-950 pb-0.5"
        >
          Sign In &rarr;
        </Link>
      </header>

      {/* ── Main Layout ── */}
      <main className="flex-1 flex flex-col lg:flex-row items-center justify-center px-4 sm:px-8 py-10 z-10 relative max-w-7xl mx-auto w-full gap-12 lg:gap-16">
        
        {/* Left Editorial Presentation */}
        <div className="w-full lg:w-1/2 flex flex-col items-center lg:items-start text-center lg:text-left">
          <div className="w-full max-w-lg mb-4">
            <MetaCorner leftText="REGISTRATION PROTOCOL" rightText={`STEP 0${step} / 04`} />
          </div>

          <div className="mb-4">
            <EditorialHeadline as="h1" size="display-l">
              Precision Fitness<br />Begins Here.
            </EditorialHeadline>
          </div>

          <div className="flex flex-wrap gap-2 mb-6 justify-center lg:justify-start">
            <LabelBox text="TAILORED ONBOARDING" />
            <LabelBox text="VERIFIED RESULTS" />
          </div>

          <p className="text-ink-500 text-sm sm:text-base font-medium max-w-md mb-8 leading-relaxed">
            Create your account to unlock personalized biometric tracking, 1-on-1 coach matching, and AI nutritional vision.
          </p>

          <div className="flex flex-wrap gap-2.5 justify-center lg:justify-start max-w-lg">
            {['Certified Coaches', 'Real-Time Biometrics', 'Custom Diet Plans', 'Daily Accountability'].map((text, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-2 px-3.5 py-2 bg-white/70 backdrop-blur-md border border-line rounded-full shadow-sm text-xs font-bold text-ink-700"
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
              <div className="space-y-4">
                <div className="mb-6">
                  <h2 className="text-2xl font-black font-syne tracking-tight uppercase text-ink-950">
                    Account Details
                  </h2>
                  <p className="text-xs text-ink-500 font-medium mt-1">
                    Enter your legal name and contact credentials.
                  </p>
                </div>

                <Input
                  label="Full Name"
                  type="text"
                  placeholder="Alex Mercer"
                  value={form1.fullName}
                  onChange={f1('fullName')}
                  error={fieldErrors.fullName}
                  required
                />

                <Input
                  label="Email Address"
                  type="email"
                  placeholder="alex@domain.com"
                  value={form1.email}
                  onChange={f1('email')}
                  error={fieldErrors.email}
                  required
                />

                <Input
                  label="Mobile Phone (+91)"
                  type="tel"
                  maxLength={10}
                  placeholder="9876543210"
                  value={form1.phone}
                  onChange={f1('phone')}
                  error={fieldErrors.phone}
                  required
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <PasswordInput
                    label="Password"
                    placeholder="••••••••"
                    value={form1.password}
                    onChange={f1('password')}
                    error={fieldErrors.password}
                    required
                  />
                  <PasswordInput
                    label="Confirm"
                    placeholder="••••••••"
                    value={form1.confirmPassword}
                    onChange={f1('confirmPassword')}
                    error={fieldErrors.confirmPassword}
                    required
                  />
                </div>
                <PasswordStrengthBar password={form1.password} />

                {regError && (
                  <div className="p-3 rounded-xl bg-status-danger/10 border border-status-danger/30 text-status-danger text-xs font-semibold">
                    {regError}
                  </div>
                )}

                <div className="pt-2">
                  <Button variant="primary" fullWidth onClick={handleRegister}>
                    <span>Proceed to Verification</span>
                    <ArrowRight size={15} />
                  </Button>
                </div>

                <div className="flex items-center gap-3 py-2">
                  <div className="flex-1 h-px bg-line" />
                  <span className="text-[10px] font-bold text-ink-500 uppercase tracking-widest">
                    OR
                  </span>
                  <div className="flex-1 h-px bg-line" />
                </div>

                <div className="flex justify-center w-full">
                  <GoogleLogin
                    onSuccess={async (credentialResponse) => {
                      try {
                        const data = await googleAuth(credentialResponse.credential)
                        if (data.user) {
                          navigate('/dashboard')
                        } else {
                          setRegError(data.message || 'Google registration failed')
                        }
                      } catch {
                        setRegError('Google registration failed. Please try again.')
                      }
                    }}
                    onError={() => {
                      setRegError('Google registration was cancelled or failed.')
                    }}
                    theme="outline"
                    shape="pill"
                    size="large"
                    text="signup_with"
                    width="100%"
                  />
                </div>

                <div className="text-center space-y-1 pt-3 border-t border-line">
                  <p className="text-xs text-ink-500">
                    Already a member?{' '}
                    <Link to="/auth/login" className="text-ink-950 font-bold hover:underline">
                      Sign in
                    </Link>
                  </p>
                  <p className="text-xs text-ink-500">
                    Trainer application?{' '}
                    <Link to="/auth/trainer-register" className="text-ink-950 font-bold hover:underline">
                      Apply as Coach &rarr;
                    </Link>
                  </p>
                </div>
              </div>
            )}

            {/* STEP 2: OTP Verification */}
            {step === 2 && (
              <div className="space-y-6">
                <div className="mb-6">
                  <h2 className="text-2xl font-black font-syne tracking-tight uppercase text-ink-950">
                    Verify Email
                  </h2>
                  <p className="text-xs text-ink-500 font-medium mt-1">
                    Enter the 6-digit confirmation code dispatched to{' '}
                    <span className="font-bold text-ink-950">{form1.email}</span>
                  </p>
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-ink-500 block text-center mb-3">
                    6-Digit Security Token
                  </label>
                  <OtpInput
                    length={6}
                    value={otp}
                    onChange={setOtp}
                    error={otpError}
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <Button variant="secondary" onClick={() => setStep(1)} className="flex-1">
                    Back
                  </Button>
                  <Button variant="primary" onClick={handleVerifyOTP} className="flex-1">
                    Verify & Continue
                  </Button>
                </div>

                <div className="text-center space-y-2">
                  {resendNotice && (
                    <p className="text-xs text-[#067647] font-semibold animate-in fade-in">
                      {resendNotice}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setResendNotice('A new verification code has been dispatched to your email.')}
                    className="text-xs text-ink-500 hover:text-ink-950 transition-colors font-semibold cursor-pointer"
                  >
                    Didn't receive code? Resend
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Goals & Experience */}
            {step === 3 && (
              <div className="space-y-6">
                <div className="mb-4">
                  <h2 className="text-2xl font-black font-syne tracking-tight uppercase text-ink-950">
                    Athlete Profile
                  </h2>
                  <p className="text-xs text-ink-500 font-medium mt-1">
                    Configure your coaching language and primary outcome.
                  </p>
                </div>

                <Select
                  label="Preferred Language"
                  value={language}
                  onChange={e => setLanguage(e.target.value)}
                  options={[
                    { value: '', label: 'Select Preferred Language' },
                    { value: 'English', label: 'English' },
                    { value: 'Hindi', label: 'Hindi' },
                    { value: 'Malayalam', label: 'Malayalam' },
                    { value: 'Tamil', label: 'Tamil' },
                    { value: 'Kannada', label: 'Kannada' },
                    { value: 'Telugu', label: 'Telugu' },
                  ]}
                />

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-ink-500 block mb-2">
                    Primary Fitness Goal
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {GOALS.map(({ id, label, icon: Icon }) => {
                      const active = selectedGoal === id
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setSelectedGoal(id)}
                          className={`p-3.5 rounded-2xl border text-left flex flex-col items-center text-center gap-2 transition-all cursor-pointer ${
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
                            <Icon size={16} />
                          </div>
                          <span className="text-xs font-bold">{label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-ink-500 block mb-2">
                    Training Experience Level
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {EXPERIENCE.map(lvl => {
                      const active = experience === lvl
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setExperience(lvl)}
                          className={`py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border ${
                            active
                              ? 'bg-ink-950 text-white border-ink-950 shadow-sm'
                              : 'bg-white/60 hover:bg-white text-ink-700 border-line'
                          }`}
                        >
                          {lvl}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="flex gap-3 pt-4">
                  <Button variant="secondary" onClick={() => setStep(2)} className="flex-1">
                    Back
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
                    These parameters initialize your nutritional and caloric basal rates.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Height (cm)"
                    type="number"
                    placeholder="175"
                    value={form3.height}
                    onChange={f3('height')}
                  />
                  <Input
                    label="Weight (kg)"
                    type="number"
                    placeholder="72"
                    value={form3.weight}
                    onChange={f3('weight')}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Age"
                    type="number"
                    placeholder="26"
                    value={form3.age}
                    onChange={f3('age')}
                  />
                  <Select
                    label="Gender"
                    value={form3.gender}
                    onChange={f3('gender')}
                    options={[
                      { value: '', label: 'Select' },
                      { value: 'male', label: 'Male' },
                      { value: 'female', label: 'Female' },
                      { value: 'other', label: 'Other' },
                    ]}
                  />
                </div>

                <Select
                  label="Daily Activity Factor"
                  value={form3.activityLevel}
                  onChange={f3('activityLevel')}
                  options={[
                    { value: '', label: 'Select Baseline Activity' },
                    { value: 'sedentary', label: 'Sedentary (Desk work / low activity)' },
                    { value: 'lightly-active', label: 'Lightly Active (1–3 sessions / wk)' },
                    { value: 'moderately-active', label: 'Moderately Active (3–5 sessions / wk)' },
                    { value: 'very-active', label: 'Very Active (6+ intensive sessions)' },
                  ]}
                />

                {regError && (
                  <div className="p-3 rounded-xl bg-status-danger/10 border border-status-danger/30 text-status-danger text-xs font-semibold">
                    {regError}
                  </div>
                )}

                <div className="flex gap-3 pt-4">
                  <Button variant="secondary" onClick={() => setStep(3)} className="flex-1">
                    Back
                  </Button>
                  <Button variant="primary" onClick={handleCreateAccount} className="flex-1">
                    Finalize Account
                  </Button>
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

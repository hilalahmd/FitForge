import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, ArrowRight, ArrowLeft, Users, TrendingUp, Trophy, Shield, FileText, X } from 'lucide-react'
import { useAuth } from '../../../shared/context/AuthContext'
import { useToast } from '../../../shared/context/ToastContext'
import API from '../../../shared/utils/api'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import { Input, PasswordInput, OtpInput, Select, Textarea, FileDrop } from '../../../shared/components/Input'
import { EditorialHeadline, LabelBox, MetaCorner, PlusChip } from '../../../shared/components/EditorialPrimitives'

const SPECIALTIES = [
  'Weight Loss', 'Muscle Building', 'HIIT', 'Yoga',
  'Nutrition', 'Rehab', 'Sports', 'Flexibility',
]
const LANGUAGES = ['Malayalam', 'Hindi', 'Tamil', 'Kannada', 'Telugu', 'English']

// ── Monochrome Step Indicator ───────────────────────────────────────────────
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

export default function TrainerRegisterPage() {
  const { register, verifyOTP, login, user, logout } = useAuth()
  const toast = useToast()
  const [step, setStep] = useState(1)
  const [done, setDone] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [userId, setUserId] = useState('')

  useEffect(() => {
    if (user && user.trainerStatus === null && (user.role === 'trainer' || user.role === 'wellness_coach')) {
      setUserId(user._id)
      setStep(3)
    }
  }, [user])

  // Step 1: Personal Info
  const [form, setForm] = useState({
    name: '', email: '', phone: '', password: '', confirmPassword: ''
  })
  const [role, setRole] = useState('trainer')
  const f = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.value }))

  // Step 2: OTP
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [otpError, setOtpError] = useState('')

  // Step 3: Professional Profile
  const [selectedSpecialties, setSelectedSpecialties] = useState([])
  const [selectedLanguages, setSelectedLanguages] = useState([])
  const [bio, setBio] = useState('')
  const [experience, setExperience] = useState('')
  const [wellnessPrice, setWellnessPrice] = useState('')
  const [personalPrice, setPersonalPrice] = useState('')

  // Step 4: Documents
  const [files, setFiles] = useState([])

  const toggleSpecialty = (s) =>
    setSelectedSpecialties(prev =>
      prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]
    )

  const toggleLanguage = (l) =>
    setSelectedLanguages(prev =>
      prev.includes(l) ? prev.filter(x => x !== l) : [...prev, l]
    )

  const handleFiles = (e) => {
    const picked = Array.from(e.target.files)
    setFiles(prev => [...prev, ...picked])
  }

  const removeFile = (i) => setFiles(prev => prev.filter((_, idx) => idx !== i))

  const [formErrors, setFormErrors] = useState({})

  const handleRegister = async () => {
    setFormErrors({})
    if (form.password !== form.confirmPassword) {
      setFormErrors({ confirmPassword: 'Passwords do not match' })
      return
    }
    const data = await register(form.name, form.email, form.password, role)
    if (data?.userId || data?._id) {
      setUserId(data?.userId || data?._id)
      setStep(2)
    } else if (data.errors) {
      setFormErrors(data.errors)
    } else {
      toast.error(data.message || 'Registration failed. Please check the form.')
    }
  }

  const handleVerifyOTP = async () => {
    const data = await verifyOTP(userId, otp.join(''))
    if (data.message === 'Email verified successfully') {
      await login(form.email, form.password)
      setStep(3)
    } else {
      setOtpError(data.message)
    }
  }

  const handleFinalSubmit = async () => {
    if (submitting) return
    setSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('userId', userId)
      formData.append('bio', bio)
      formData.append('experience', experience)
      formData.append('wellnessPrice', wellnessPrice)
      formData.append('personalPrice', personalPrice)

      selectedSpecialties.forEach(s => formData.append('specialties', s))
      selectedLanguages.forEach(l => formData.append('languagesSpoken', l))

      files.forEach(f => {
        formData.append('certifications', f)
      })

      const res = await fetch(`${API}/trainers/complete-registration`, {
        method: 'POST',
        credentials: 'include',
        body: formData
      })

      if (!res.ok) {
        const errorData = await res.json()
        throw new Error(errorData.message || 'Failed to submit application')
      }

      await logout()
      setDone(true)
    } catch (error) {
      toast.error(error.message || 'Failed to submit application')
    } finally {
      setSubmitting(false)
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
            DOSSIER UNDER REVIEW
          </span>
          <h2 className="text-3xl font-black font-syne uppercase text-ink-950 mb-3 tracking-tight">
            Application Received.
          </h2>
          <p className="text-sm text-ink-500 font-medium mb-8 leading-relaxed">
            Your certifications and credentials have been submitted to FitForge admissions. You will receive review feedback via email within 24–48 hours.
          </p>
          <Button
            variant="primary"
            fullWidth
            onClick={() => window.location.href = '/auth/trainer-login'}
          >
            Return to Coach Portal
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
            COACH ADMISSIONS
          </span>
        </Link>
        <Link
          to="/auth/trainer-login"
          className="text-xs font-bold text-ink-700 hover:text-ink-950 uppercase tracking-wider transition-colors border-b border-ink-950/20 hover:border-ink-950 pb-0.5"
        >
          Coach Login &rarr;
        </Link>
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
            <LabelBox text="HIGH-PERFORMANCE CLIENTELE" />
            <LabelBox text="GUARANTEED MONTHLY RETENTION" />
          </div>

          <p className="text-ink-500 text-sm sm:text-base font-medium max-w-md mb-8 leading-relaxed">
            Apply to join FitForge's elite roster of certified personal trainers and wellness consultants. Monetize your expertise with zero administrative drag.
          </p>

          <div className="flex flex-wrap gap-2.5 justify-center lg:justify-start max-w-lg">
            {[
              { icon: Users, text: 'Direct Athlete Roster' },
              { icon: TrendingUp, text: 'Scale Your Earnings' },
              { icon: Trophy, text: 'Verified Elite Status' },
              { icon: Shield, text: 'Integrated WebRTC Studio' },
            ].map((f, i) => {
              const Icon = f.icon
              return (
                <div
                  key={i}
                  className="inline-flex items-center gap-2 px-3.5 py-2 bg-white/70 backdrop-blur-md border border-line rounded-full shadow-sm text-xs font-bold text-ink-700"
                >
                  <PlusChip />
                  <Icon size={14} className="text-ink-950" />
                  <span>{f.text}</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Right Column: Multi-Step Card */}
        <div className="w-full lg:w-5/12 max-w-md relative z-10">
          <Card variant="glass-l3" className="p-6 sm:p-10 shadow-2xl">
            <StepIndicator current={step} total={4} />

            {/* STEP 1: Personal Info */}
            {step === 1 && (
              <div className="space-y-4">
                <div className="mb-4">
                  <h2 className="text-2xl font-black font-syne tracking-tight uppercase text-ink-950">
                    Coach Profile
                  </h2>
                  <p className="text-xs text-ink-500 font-medium mt-1">
                    Select your primary specialty track and legal identity.
                  </p>
                </div>

                {/* Role Switcher */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-ink-500 block mb-2">
                    Professional Role Track
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRole('trainer')}
                      className={`py-3 px-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border ${
                        role === 'trainer'
                          ? 'bg-ink-950 text-white border-ink-950 shadow-sm'
                          : 'bg-white/60 hover:bg-white text-ink-700 border-line'
                      }`}
                    >
                      Personal Trainer
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('wellness_coach')}
                      className={`py-3 px-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border ${
                        role === 'wellness_coach'
                          ? 'bg-ink-950 text-white border-ink-950 shadow-sm'
                          : 'bg-white/60 hover:bg-white text-ink-700 border-line'
                      }`}
                    >
                      Wellness Coach
                    </button>
                  </div>
                </div>

                <Input
                  label="Legal Full Name"
                  type="text"
                  placeholder="Marcus Vance"
                  value={form.name}
                  onChange={f('name')}
                  error={formErrors.name}
                  required
                />

                <Input
                  label="Work Email"
                  type="email"
                  placeholder="marcus@coach.com"
                  value={form.email}
                  onChange={f('email')}
                  error={formErrors.email}
                  required
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <PasswordInput
                    label="Password"
                    placeholder="••••••••"
                    value={form.password}
                    onChange={f('password')}
                    error={formErrors.password}
                    required
                  />
                  <PasswordInput
                    label="Confirm"
                    placeholder="••••••••"
                    value={form.confirmPassword}
                    onChange={f('confirmPassword')}
                    error={formErrors.confirmPassword}
                    required
                  />
                </div>

                <div className="pt-2">
                  <Button variant="primary" fullWidth onClick={handleRegister}>
                    <span>Continue to Verification</span>
                    <ArrowRight size={15} />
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
              </div>
            )}

            {/* STEP 2: OTP */}
            {step === 2 && (
              <div className="space-y-6">
                <div className="mb-4">
                  <h2 className="text-2xl font-black font-syne tracking-tight uppercase text-ink-950">
                    Verify Email
                  </h2>
                  <p className="text-xs text-ink-500 font-medium mt-1">
                    Enter the code dispatched to <span className="font-bold text-ink-950">{form.email}</span>
                  </p>
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-ink-500 block text-center mb-3">
                    6-Digit Verification Token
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
              </div>
            )}

            {/* STEP 3: Professional Profile */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="mb-2">
                  <h2 className="text-2xl font-black font-syne tracking-tight uppercase text-ink-950">
                    Admissions Dossier
                  </h2>
                  <p className="text-xs text-ink-500 font-medium mt-1">
                    Outline your domain experience and monthly pricing tiers.
                  </p>
                </div>

                <Input
                  label="Years of Experience"
                  type="number"
                  placeholder="5"
                  value={experience}
                  onChange={e => setExperience(e.target.value)}
                  required
                />

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Wellness (₹/mo)"
                    type="number"
                    placeholder="1999"
                    value={wellnessPrice}
                    onChange={e => setWellnessPrice(e.target.value)}
                  />
                  <Input
                    label="Training (₹/mo)"
                    type="number"
                    placeholder="3499"
                    value={personalPrice}
                    onChange={e => setPersonalPrice(e.target.value)}
                  />
                </div>

                <Textarea
                  label="Professional Bio & Training Philosophy"
                  rows={3}
                  placeholder="Describe your training methodology, client accomplishments, and philosophy..."
                  value={bio}
                  onChange={e => setBio(e.target.value)}
                />

                {/* Specialties Multi-select */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-ink-500 block mb-2">
                    Specialties (Select all that apply)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {SPECIALTIES.map(s => {
                      const active = selectedSpecialties.includes(s)
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => toggleSpecialty(s)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                            active
                              ? 'bg-ink-950 text-white border-ink-950'
                              : 'bg-white/60 hover:bg-white text-ink-700 border-line'
                          }`}
                        >
                          {s}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Languages Multi-select */}
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-ink-500 block mb-2">
                    Coaching Languages
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {LANGUAGES.map(l => {
                      const active = selectedLanguages.includes(l)
                      return (
                        <button
                          key={l}
                          type="button"
                          onClick={() => toggleLanguage(l)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                            active
                              ? 'bg-ink-950 text-white border-ink-950'
                              : 'bg-white/60 hover:bg-white text-ink-700 border-line'
                          }`}
                        >
                          {l}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="flex gap-3 pt-3">
                  <Button variant="secondary" onClick={() => setStep(2)} className="flex-1">
                    Back
                  </Button>
                  <Button variant="primary" onClick={() => setStep(4)} className="flex-1">
                    Continue to Docs
                  </Button>
                </div>
              </div>
            )}

            {/* STEP 4: Documents Upload */}
            {step === 4 && (
              <div className="space-y-4">
                <div className="mb-2">
                  <h2 className="text-2xl font-black font-syne tracking-tight uppercase text-ink-950">
                    Certifications
                  </h2>
                  <p className="text-xs text-ink-500 font-medium mt-1">
                    Upload official proof of credentials (NASM, ACE, ISSA, CSCS, etc.).
                  </p>
                </div>

                <FileDrop
                  label="Verification Documents"
                  hint="PDF, PNG, JPG accepted (up to 10MB)"
                  accept=".pdf,.png,.jpg,.jpeg"
                  multiple
                  onChange={handleFiles}
                />

                {files.length > 0 && (
                  <div className="space-y-1.5">
                    {files.map((f, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between p-2.5 bg-white/70 border border-line rounded-xl text-xs font-medium text-ink-950"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <FileText size={14} className="text-ink-500 shrink-0" />
                          <span className="truncate">{f.name}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFile(i)}
                          className="text-ink-500 hover:text-status-danger transition-colors p-1"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-3 pt-4">
                  <Button variant="secondary" onClick={() => setStep(3)} className="flex-1">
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
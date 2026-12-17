import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { CheckCircle2, ChevronRight, Activity, Target, Leaf, UtensilsCrossed, Download, AlertCircle } from 'lucide-react'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { useAuth } from '../../../shared/context/AuthContext'
import { loginPathWithReturn } from '../../../shared/utils/navigation'
import Button from '../../../shared/components/Button'
import { Input, Select } from '../../../shared/components/Input'
import { LabelBox, MetaCorner, ProgressBar } from '../../../shared/components/EditorialPrimitives'

const COUNTRIES = [
  'India', 'United States', 'United Kingdom', 'Canada', 'Australia',
  'Germany', 'France', 'Italy', 'Spain', 'Netherlands',
  'Brazil', 'Mexico', 'Argentina', 'Colombia', 'Chile',
  'China', 'Japan', 'South Korea', 'Thailand', 'Vietnam',
  'Singapore', 'Malaysia', 'Indonesia', 'Philippines', 'UAE',
  'Saudi Arabia', 'Turkey', 'Egypt', 'South Africa', 'Nigeria',
  'Russia', 'Poland', 'Sweden', 'Norway', 'Denmark',
  'Pakistan', 'Bangladesh', 'Sri Lanka', 'Nepal', 'Myanmar',
  'New Zealand', 'Ireland', 'Portugal', 'Greece', 'Belgium',
  'Switzerland', 'Austria', 'Czech Republic', 'Hungary', 'Other'
]

const GENDERS = ['Male', 'Female', 'Other']

const GOALS = [
  { id: 'loss', title: 'Lose fat', desc: 'A calorie deficit that keeps protein high', icon: Activity },
  { id: 'gain', title: 'Build muscle', desc: 'A small calorie surplus with higher protein', icon: Target },
  { id: 'maintain', title: 'Maintain', desc: 'Calories matched to your estimated needs', icon: CheckCircle2 }
]

const DIETS = [
  { id: 'Vegetarian', icon: Leaf },
  { id: 'Non-Vegetarian', icon: UtensilsCrossed },
  { id: 'Vegan', icon: Leaf },
  { id: 'Eggetarian', icon: Leaf }
]

// Same ranges the API validates on POST /food-ai/generate-diet.
const BODY_RANGES = { age: [13, 100, 'Age'], height: [100, 250, 'Height'], weight: [25, 300, 'Weight'] }
const MEASUREMENTS = [
  { key: 'neck', label: 'Neck (cm)', min: 20, max: 70 },
  { key: 'waist', label: 'Waist (cm)', min: 40, max: 200 },
  { key: 'navel', label: 'Navel (cm)', min: 40, max: 200 },
  { key: 'arm', label: 'Arm (cm)', min: 15, max: 70 },
  { key: 'wrist', label: 'Wrist (cm)', min: 10, max: 30 },
  { key: 'hip', label: 'Hip (cm)', min: 50, max: 200 },
  { key: 'thigh', label: 'Thigh (cm)', min: 25, max: 110 }
]

const GOAL_LABEL = { gain: 'Build muscle', loss: 'Lose fat', maintain: 'Maintain' }

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '')
const asField = (v) => (v === null || v === undefined || v === 0 ? '' : String(v))

/** Prefills the wizard from what the profile already knows. */
const initialForm = (user) => {
  const bm = user?.bodyMetrics || {}
  const m = user?.measurements || {}
  const gender = capitalize(bm.gender)
  return {
    gender: GENDERS.includes(gender) ? gender : '',
    age: asField(bm.age),
    height: asField(bm.height),
    weight: asField(bm.weight),
    country: user?.country || '',
    goal: ['gain', 'loss', 'maintain'].includes(bm.goal) ? bm.goal : '',
    dietPref: '',
    measurements: Object.fromEntries(MEASUREMENTS.map(({ key }) => [key, asField(m[key])]))
  }
}

const validateBody = (form) => {
  const errors = {}
  if (!form.gender) errors.gender = 'Choose one.'
  for (const [key, [min, max, label]] of Object.entries(BODY_RANGES)) {
    const v = Number(form[key])
    if (form[key] === '' || !Number.isFinite(v) || v < min || v > max) errors[key] = `${label} must be between ${min} and ${max}.`
  }
  const country = form.country.trim()
  if (country.length < 2 || country.length > 50) errors.country = 'Choose your country.'
  for (const { key, label, min, max } of MEASUREMENTS) {
    const raw = form.measurements[key]
    if (raw === '') continue
    const v = Number(raw)
    if (!Number.isFinite(v) || v < min || v > max) errors[`m_${key}`] = `${label.replace(' (cm)', '')} must be between ${min} and ${max} cm.`
  }
  return errors
}

const buildPayload = (form) => {
  const payload = {
    gender: form.gender,
    age: Number(form.age),
    height: Number(form.height),
    weight: Number(form.weight),
    country: form.country.trim(),
    goal: form.goal,
    dietPref: form.dietPref
  }
  const measurements = {}
  for (const { key } of MEASUREMENTS) {
    if (form.measurements[key] !== '') measurements[key] = Number(form.measurements[key])
  }
  if (Object.keys(measurements).length) payload.measurements = measurements
  return payload
}

function ChoiceButton({ selected, onClick, children, className = '' }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B0B0C] focus-visible:ring-offset-2 ${
        selected
          ? 'bg-[#0B0B0C] text-white border-[#0B0B0C] shadow-sm'
          : 'bg-white/60 hover:bg-white text-[#0B0B0C] border-black/10'
      } ${className}`}
    >
      {children}
    </button>
  )
}

function SignInGate({ onSignIn, onRegister }) {
  return (
    <div className="min-h-screen bg-canvas text-[#0B0B0C] font-sans flex flex-col justify-center items-center px-4 py-16">
      <div className="w-full max-w-md glass-l3 border border-white/80 p-8 sm:p-10 rounded-[28px] shadow-[0_24px_64px_rgba(11,11,12,0.14)] text-center space-y-6">
        <div className="w-14 h-14 rounded-full bg-black/5 border border-black/10 flex items-center justify-center mx-auto" aria-hidden="true">
          <Leaf size={24} />
        </div>
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#55595F] mb-2">Free diet plan</p>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight">Sign in to build your plan</h1>
          <p className="text-sm text-[#55595F] mt-2 font-medium leading-relaxed">
            The plan is generated for your body and goal, so it needs a free FitForge account. Free accounts get 3 plans a month.
          </p>
        </div>
        <div className="space-y-3 pt-2">
          <Button onClick={onSignIn} variant="primary" size="md" fullWidth>Log in</Button>
          <Button onClick={onRegister} variant="secondary" size="md" fullWidth>Create free account</Button>
        </div>
      </div>
    </div>
  )
}

export default function FreeDietPlanPage() {
  const navigate = useNavigate()
  const { user, refreshUser } = useAuth()

  const [step, setStep] = useState(1)
  const [isGenerating, setIsGenerating] = useState(false)
  const [showMeasurements, setShowMeasurements] = useState(false)
  const [dietPlan, setDietPlan] = useState(null)
  const [generatedFor, setGeneratedFor] = useState(null)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [expandedMeal, setExpandedMeal] = useState(null)
  const [activeDayIdx, setActiveDayIdx] = useState(0)
  const [allowance, setAllowance] = useState(null) // { remaining, limit }
  const [formData, setFormData] = useState(() => initialForm(user))
  const [prefilledFor, setPrefilledFor] = useState(user?._id || null)

  // The session can arrive after the first render; prefill once it does.
  if (user?._id && user._id !== prefilledFor) {
    setPrefilledFor(user._id)
    setFormData(initialForm(user))
  }

  const isClient = user?.role === 'user'

  useEffect(() => {
    if (!isClient) return
    let alive = true
    apiClient.get('/food-ai/quota').then(
      ({ data }) => { if (alive && data?.dietPlans) setAllowance(data.dietPlans) },
      () => {} // optional: the generate call reports the allowance too
    )
    return () => { alive = false }
  }, [isClient])

  if (!user) {
    return (
      <SignInGate
        onSignIn={() => navigate(loginPathWithReturn('/free-diet-plan'))}
        onRegister={() => navigate('/auth/register')}
      />
    )
  }

  if (!isClient) {
    return (
      <div className="min-h-screen bg-canvas text-[#0B0B0C] font-sans flex flex-col justify-center items-center px-4 py-16">
        <div className="w-full max-w-md glass-l3 border border-white/80 p-8 rounded-[28px] text-center space-y-4" role="status">
          <h1 className="text-2xl font-black uppercase tracking-tight">For client accounts</h1>
          <p className="text-sm text-[#55595F] leading-relaxed">
            The diet plan generator builds a plan for the signed-in client. Coach, manager and admin accounts can't use it.
          </p>
          <Link to="/" className="text-sm font-bold underline underline-offset-4">Back to home</Link>
        </div>
      </div>
    )
  }

  const setField = (key, value) => {
    setFormData(prev => ({ ...prev, [key]: value }))
    setFieldErrors(prev => ({ ...prev, [key]: undefined }))
  }
  const setMeasurement = (key, value) => {
    setFormData(prev => ({ ...prev, measurements: { ...prev.measurements, [key]: value } }))
    setFieldErrors(prev => ({ ...prev, [`m_${key}`]: undefined }))
  }

  const continueFromBody = () => {
    const errors = validateBody(formData)
    setFieldErrors(errors)
    if (Object.keys(errors).length) {
      if (Object.keys(errors).some(k => k.startsWith('m_'))) setShowMeasurements(true)
      return
    }
    setStep(2)
  }
  const prevStep = () => setStep((prev) => Math.max(prev - 1, 1))

  const outOfPlans = allowance && allowance.remaining <= 0

  const handleGenerate = async () => {
    const errors = validateBody(formData)
    if (Object.keys(errors).length) { setFieldErrors(errors); setStep(1); return }
    if (!formData.goal) { setStep(2); return }
    if (!formData.dietPref) return

    setStep(4)
    setIsGenerating(true)
    setError('')
    const payload = buildPayload(formData)
    try {
      const { data } = await apiClient.post('/food-ai/generate-diet', payload)
      setDietPlan(data.dietPlan)
      setGeneratedFor(payload)
      setActiveDayIdx(0)
      setExpandedMeal(null)
      if (typeof data.generationsRemaining === 'number') {
        setAllowance({ remaining: data.generationsRemaining, limit: data.monthlyLimit })
      }
      setStep(5)
      // The API saves height, weight, age, goal and calorie target to the profile.
      refreshUser?.()
    } catch (err) {
      if (err?.status === 429 && err?.data?.limitReached) setAllowance(prev => (prev ? { ...prev, remaining: 0 } : prev))
      setError(errorMessage(err, 'Could not generate your plan. Please try again.'))
      setStep(3)
    } finally {
      setIsGenerating(false)
    }
  }

  const allowanceLine = allowance ? (
    <p className="text-xs font-semibold text-[#55595F] text-center tabular-nums" aria-live="polite">
      {allowance.remaining} of {allowance.limit} plans left this month
    </p>
  ) : null

  // ── Step 1: Body metrics ──
  const renderStep1 = () => (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight mb-1">Your body metrics</h1>
        <p className="text-sm text-[#55595F] font-medium">Used to estimate how much energy you need each day.</p>
      </div>

      <div>
        <p id="diet-gender-label" className="block text-[12px] font-bold uppercase tracking-[0.16em] text-[#55595F] mb-2">
          Sex (for the calorie formula)
        </p>
        <div className="grid grid-cols-3 gap-3" role="radiogroup" aria-labelledby="diet-gender-label">
          {GENDERS.map((g) => (
            <ChoiceButton
              key={g}
              selected={formData.gender === g}
              onClick={() => setField('gender', g)}
              className="py-3.5 px-4 rounded-[16px] text-xs font-bold uppercase tracking-wider"
            >
              {g}
            </ChoiceButton>
          ))}
        </div>
        {fieldErrors.gender && <p className="text-xs font-semibold text-[#B42318] mt-1.5" role="alert">{fieldErrors.gender}</p>}
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Input label="Age (yrs)" type="number" inputMode="numeric" min="13" max="100" placeholder="25"
          value={formData.age} onChange={(e) => setField('age', e.target.value)} error={fieldErrors.age} />
        <Input label="Height (cm)" type="number" inputMode="numeric" min="100" max="250" placeholder="175"
          value={formData.height} onChange={(e) => setField('height', e.target.value)} error={fieldErrors.height} />
        <Input label="Weight (kg)" type="number" inputMode="decimal" min="25" max="300" placeholder="70"
          value={formData.weight} onChange={(e) => setField('weight', e.target.value)} error={fieldErrors.weight} />
      </div>

      <Select label="Country" value={formData.country} onChange={(e) => setField('country', e.target.value)} error={fieldErrors.country}>
        <option value="">Select your country</option>
        {formData.country && !COUNTRIES.includes(formData.country) && (
          <option value={formData.country}>{formData.country}</option>
        )}
        {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
      </Select>

      <div className="rounded-[18px] border border-black/10 bg-white/40 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMeasurements(!showMeasurements)}
          aria-expanded={showMeasurements}
          aria-controls="diet-measurements"
          className="w-full flex items-center justify-between px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-[#2A2D31] hover:bg-white/60 transition-colors cursor-pointer"
        >
          <span>Optional measurements (body fat estimate)</span>
          <ChevronRight size={16} aria-hidden="true" className={`transition-transform duration-200 ${showMeasurements ? 'rotate-90' : ''}`} />
        </button>

        {showMeasurements && (
          <div id="diet-measurements" className="p-4 border-t border-black/10 bg-white/60 space-y-3">
            <p className="text-xs text-[#55595F] leading-relaxed">
              Neck, waist and hip let us estimate body fat with the US Navy method. Skip this if you don't have a tape measure.
            </p>
            <div className="grid grid-cols-2 gap-3">
              {MEASUREMENTS.map((m) => (
                <Input
                  key={m.key}
                  label={m.label}
                  type="number"
                  inputMode="decimal"
                  min={m.min}
                  max={m.max}
                  placeholder="cm"
                  value={formData.measurements[m.key]}
                  onChange={(e) => setMeasurement(m.key, e.target.value)}
                  error={fieldErrors[`m_${m.key}`]}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <Button onClick={continueFromBody} variant="primary" size="lg" fullWidth>
        Continue <ChevronRight size={16} className="ml-1" aria-hidden="true" />
      </Button>
    </div>
  )

  // ── Step 2: Goal ──
  const renderStep2 = () => (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight mb-1">Your goal</h1>
        <p className="text-sm text-[#55595F] font-medium">Sets whether calories go below, above or at your estimated needs.</p>
      </div>

      <div className="space-y-3" role="radiogroup" aria-label="Goal">
        {GOALS.map((goal) => {
          const isSelected = formData.goal === goal.id
          const Icon = goal.icon
          return (
            <ChoiceButton
              key={goal.id}
              selected={isSelected}
              onClick={() => setField('goal', goal.id)}
              className="w-full p-4 rounded-[20px] flex items-center gap-4 text-left"
            >
              <span className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${isSelected ? 'bg-white/15' : 'bg-black/5'}`} aria-hidden="true">
                <Icon size={20} />
              </span>
              <span>
                <span className="block font-bold uppercase tracking-wider text-sm">{goal.title}</span>
                <span className={`block text-xs mt-0.5 ${isSelected ? 'text-white/70' : 'text-[#55595F]'}`}>{goal.desc}</span>
              </span>
            </ChoiceButton>
          )
        })}
      </div>

      <div className="flex gap-3 pt-2">
        <Button onClick={prevStep} variant="secondary" size="md">Back</Button>
        <Button onClick={() => setStep(3)} disabled={!formData.goal} variant="primary" size="md" fullWidth>
          Continue <ChevronRight size={16} className="ml-1" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )

  // ── Step 3: Diet preference ──
  const renderStep3 = () => (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight mb-1">How you eat</h1>
        <p className="text-sm text-[#55595F] font-medium">The plan only uses foods that fit this choice.</p>
      </div>

      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Diet preference">
        {DIETS.map((diet) => {
          const isSelected = formData.dietPref === diet.id
          const Icon = diet.icon
          return (
            <ChoiceButton
              key={diet.id}
              selected={isSelected}
              onClick={() => setFormData(prev => ({ ...prev, dietPref: diet.id }))}
              className="p-5 rounded-[20px] flex flex-col items-center text-center gap-3"
            >
              <span className={`w-11 h-11 rounded-full flex items-center justify-center ${isSelected ? 'bg-white/15' : 'bg-black/5'}`} aria-hidden="true">
                <Icon size={20} />
              </span>
              <span className="font-bold uppercase tracking-wider text-xs">{diet.id}</span>
            </ChoiceButton>
          )
        })}
      </div>

      {error && (
        <p className="flex items-start gap-2 text-sm font-semibold text-[#B42318]" role="alert">
          <AlertCircle size={16} className="shrink-0 mt-0.5" aria-hidden="true" /> {error}
        </p>
      )}
      {outOfPlans && !error && (
        <p className="text-sm font-semibold text-[#2A2D31] text-center" role="status">
          You've used this month's plans. <Link to="/plans" className="underline underline-offset-4">See coaching plans</Link> for a higher allowance.
        </p>
      )}

      <p className="text-xs text-[#55595F] leading-relaxed text-center">
        Generating a plan saves your height, weight, age, goal and the plan's calorie target to your profile.
      </p>

      <div className="flex gap-3 pt-2">
        <Button onClick={prevStep} variant="secondary" size="md">Back</Button>
        <Button onClick={handleGenerate} disabled={!formData.dietPref || outOfPlans} loading={isGenerating} variant="primary" size="md" fullWidth>
          Generate plan
        </Button>
      </div>
      {allowanceLine}
    </div>
  )

  // ── Step 4: Generating ──
  const renderStep4 = () => (
    <div className="flex flex-col items-center justify-center py-16 text-center space-y-4" role="status" aria-live="polite">
      <div className="w-16 h-16 rounded-full border-[3px] border-black/15 border-t-[#0B0B0C] animate-spin" aria-hidden="true" />
      <div>
        <h1 className="text-xl font-bold uppercase tracking-tight">Building your plan</h1>
        <p className="text-xs text-[#55595F] mt-1 font-medium max-w-xs mx-auto">
          A {formData.dietPref.toLowerCase()} plan for {formData.country || 'your country'}, aimed at: {GOAL_LABEL[formData.goal]?.toLowerCase()}. This can take up to a minute.
        </p>
      </div>
    </div>
  )

  // ── Step 5: Result ──
  const renderStep5 = () => {
    if (!dietPlan) return null
    const macros = dietPlan.macros || null
    const pCal = macros ? macros.protein * 4 : 0
    const cCal = macros ? macros.carbs * 4 : 0
    const fCal = macros ? macros.fat * 9 : 0
    const totalCal = pCal + cCal + fCal || 1
    const pPct = Math.round((pCal / totalCal) * 100) || 0
    const cPct = Math.round((cCal / totalCal) * 100) || 0
    const fPct = macros ? Math.max(0, 100 - pPct - cPct) : 0

    const days = Array.isArray(dietPlan.days) ? dietPlan.days : []
    const currentDay = days[activeDayIdx] || days[0]
    const who = generatedFor || buildPayload(formData)
    const dayCount = days.length
    const hasBodyFat = typeof dietPlan.estimatedBodyFatPercent === 'number' && dietPlan.estimatedBodyFatPercent > 0

    return (
      <div className="w-full relative pb-12">
        <style>{`
          @media print {
            @page { size: A4 portrait; margin: 12mm 14mm; }
            html, body {
              background: #FFFFFF !important;
              color: #0B0B0C !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            body * { visibility: hidden; }
            header, nav, footer, .navbar, .no-print { display: none !important; }
            #fitforge-print-plan, #fitforge-print-plan * { visibility: visible !important; }
            #fitforge-print-plan {
              position: absolute !important; left: 0 !important; top: 0 !important;
              width: 100% !important; display: block !important;
              background: #FFFFFF !important; color: #0B0B0C !important;
              padding: 0 !important; margin: 0 !important;
            }
            .print-avoid-break { page-break-inside: avoid !important; break-inside: avoid !important; }
          }
        `}</style>

        {/* ─── On-screen view ─── */}
        <div className="grid lg:grid-cols-12 gap-8 w-full max-w-6xl mx-auto print:hidden">
          <div className="lg:col-span-5 space-y-6">
            <div className="glass-l3 p-6 sm:p-8 rounded-[28px] border border-white/80 shadow-sm text-left">
              <div className="mb-4"><LabelBox>Plan ready</LabelBox></div>
              <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight mb-1">Your nutrition plan</h1>
              <div className="flex items-baseline gap-1 my-3">
                <span className="text-4xl font-black font-syne tabular-nums">~{Math.round(dietPlan.dailyCalorieTarget)}</span>
                <span className="text-xs font-bold uppercase tracking-wider text-[#55595F]">kcal / day</span>
              </div>
              <p className="text-xs text-[#55595F]">Estimated from your details. Adjust it if your weight moves faster or slower than you want.</p>

              {hasBodyFat && (
                <div className="mt-4 pt-4 border-t border-black/10">
                  <span className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#55595F]">Estimated body fat</span>
                  <div className="text-2xl font-black font-syne mt-0.5">{dietPlan.estimatedBodyFatPercent}%</div>
                  {dietPlan.bodyFatNote && <p className="text-xs text-[#55595F] mt-1 leading-relaxed">{dietPlan.bodyFatNote}</p>}
                </div>
              )}
            </div>

            {macros && (
              <div className="glass-l3 p-6 sm:p-8 rounded-[28px] border border-white/80 shadow-sm space-y-5">
                <h2 className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#55595F]">Daily macros</h2>
                <div className="grid grid-cols-3 gap-3">
                  {[['Protein', macros.protein, pPct], ['Carbs', macros.carbs, cPct], ['Fat', macros.fat, fPct]].map(([label, grams, pct]) => (
                    <div key={label} className="p-3.5 rounded-[18px] bg-white/70 border border-white/80 text-center">
                      <p className="text-[12px] font-bold uppercase tracking-wider text-[#55595F]">{label}</p>
                      <p className="text-xl sm:text-2xl font-black font-syne my-0.5 tabular-nums">{Math.round(grams)}g</p>
                      <p className="text-[12px] font-bold text-[#55595F]">{pct}% of kcal</p>
                    </div>
                  ))}
                </div>
                <div className="h-2.5 w-full rounded-full bg-black/10 overflow-hidden flex" role="img" aria-label={`Protein ${pPct}%, carbs ${cPct}%, fat ${fPct}% of calories`}>
                  <div className="h-full bg-[#0B0B0C]" style={{ width: `${pPct}%` }} />
                  <div className="h-full bg-[#55595F]" style={{ width: `${cPct}%` }} />
                  <div className="h-full bg-[#9EA3A9]" style={{ width: `${fPct}%` }} />
                </div>
              </div>
            )}

            <div>
              <Button onClick={() => window.print()} variant="primary" size="lg" fullWidth disabled={dayCount === 0}>
                <Download size={16} className="mr-2" aria-hidden="true" /> Save as PDF
              </Button>
              <p className="text-xs font-semibold text-[#55595F] text-center mt-2.5">Opens the print dialog. Choose "Save as PDF" to keep a copy.</p>
            </div>
            <div className="flex flex-col items-center gap-2">
              {allowanceLine}
              <Button variant="ghost" size="sm" onClick={() => { setStep(1); setDietPlan(null); setError('') }} disabled={outOfPlans}>
                Start over
              </Button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="glass-l3 rounded-[28px] border border-white/80 shadow-sm overflow-hidden">
              {dayCount === 0 ? (
                <p className="p-6 text-sm text-[#55595F]">The plan came back without any meals. Please try generating it again.</p>
              ) : (
                <>
                  <div className="p-4 sm:p-5 border-b border-black/10 flex items-center justify-between gap-3 bg-white/40">
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0" role="tablist" aria-label="Plan days">
                      {days.map((d, idx) => (
                        <button
                          key={idx}
                          type="button"
                          role="tab"
                          aria-selected={activeDayIdx === idx}
                          onClick={() => { setActiveDayIdx(idx); setExpandedMeal(null) }}
                          className={`whitespace-nowrap px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                            activeDayIdx === idx ? 'bg-[#0B0B0C] text-white' : 'bg-white/60 hover:bg-white text-[#2A2D31] border border-black/5'
                          }`}
                        >
                          {d.day || `Day ${idx + 1}`}
                        </button>
                      ))}
                    </div>
                    <LabelBox className="shrink-0">{who.dietPref}</LabelBox>
                  </div>

                  {currentDay && (
                    <div className="divide-y divide-black/10" role="tabpanel">
                      {(currentDay.meals || []).map((meal, i) => {
                        const key = `${activeDayIdx}-${i}`
                        const open = expandedMeal === key
                        return (
                          <div key={key}>
                            <button
                              type="button"
                              onClick={() => setExpandedMeal(open ? null : key)}
                              aria-expanded={open}
                              aria-controls={`meal-${key}`}
                              className="w-full text-left p-5 sm:p-6 flex justify-between items-center cursor-pointer hover:bg-white/40 transition-colors"
                            >
                              <span>
                                <span className="block text-[12px] font-bold text-[#55595F] uppercase tracking-[0.16em]">{meal.name}</span>
                                <span className="block font-bold text-base mt-0.5">{meal.time}</span>
                              </span>
                              <span className="flex items-center gap-3">
                                <span className="text-xs font-bold text-[#55595F] tabular-nums">{Math.round(meal.calories)} kcal</span>
                                <span className="w-8 h-8 rounded-full bg-black/5 flex items-center justify-center" aria-hidden="true">
                                  <ChevronRight size={16} className={`transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
                                </span>
                              </span>
                            </button>
                            {open && (
                              <div id={`meal-${key}`} className="pb-5 px-5 sm:px-6">
                                <p className="text-sm font-bold leading-relaxed mb-3">{meal.items}</p>
                                <div className="flex flex-wrap gap-2 text-[12px] font-bold uppercase tracking-wider">
                                  <span className="bg-black/5 px-2.5 py-1 rounded-full border border-black/5">{Math.round(meal.calories)} kcal</span>
                                  <span className="bg-[#0B0B0C] text-white px-2.5 py-1 rounded-full">{Math.round(meal.protein)}g protein</span>
                                  <span className="bg-black/5 px-2.5 py-1 rounded-full border border-black/5">{Math.round(meal.carbs)}g carbs</span>
                                  <span className="bg-black/5 px-2.5 py-1 rounded-full border border-black/5">{Math.round(meal.fat)}g fat</span>
                                </div>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </>
              )}
            </div>

            {dietPlan.closingNote && (
              <p className="text-sm text-[#55595F] leading-relaxed px-2">{dietPlan.closingNote}</p>
            )}
            <p className="text-xs text-[#55595F] leading-relaxed px-2">
              This plan is generated automatically and is general guidance, not medical advice. Talk to a doctor or dietitian if you have a medical condition, allergies or are pregnant.
            </p>

            {user.subscriptionTier === 'free' && (
              <div className="glass-l3 p-6 sm:p-8 rounded-[28px] border border-white/80 shadow-sm space-y-4 text-left">
                <LabelBox>Work with a coach</LabelBox>
                <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight">Want a coach to adjust it with you?</h2>
                <p className="text-sm text-[#55595F] leading-relaxed">
                  A coaching plan pairs you with a coach who can review your progress and change your plan as you go.
                </p>
                <Button onClick={() => navigate('/plans')} variant="primary" size="lg">See coaching plans</Button>
              </div>
            )}
          </div>
        </div>

        {/* ─── Print version ─── */}
        <div id="fitforge-print-plan" className="hidden print:block w-full bg-white text-[#0B0B0C]">
          <div className="border-b-2 border-black pb-4 mb-6 flex justify-between items-start">
            <div>
              <span className="font-black font-syne text-2xl tracking-tight">FITFORGE</span>
              <h1 className="text-2xl font-black uppercase tracking-tight mt-2">{dayCount}-day meal plan</h1>
            </div>
            <div className="text-right text-[12px] text-[#55595F]">
              Generated {new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3 p-3.5 bg-black/[0.03] border border-black/10 rounded-xl mb-6 text-xs print-avoid-break">
            <div><span className="text-[12px] font-bold uppercase text-[#55595F] block">For</span><span className="font-bold">{user.name}</span></div>
            <div><span className="text-[12px] font-bold uppercase text-[#55595F] block">Details</span><span className="font-bold">{who.age} yrs · {who.height} cm · {who.weight} kg</span></div>
            <div><span className="text-[12px] font-bold uppercase text-[#55595F] block">Goal</span><span className="font-bold">{GOAL_LABEL[who.goal]}</span></div>
            <div><span className="text-[12px] font-bold uppercase text-[#55595F] block">Diet</span><span className="font-bold">{who.dietPref} ({who.country})</span></div>
          </div>

          <div className="grid grid-cols-4 gap-3 mb-6 print-avoid-break">
            <div className="p-3.5 rounded-xl border border-black/20">
              <span className="text-[12px] font-bold uppercase text-[#55595F] block">Daily calories</span>
              <div className="text-2xl font-black mt-1">~{Math.round(dietPlan.dailyCalorieTarget)} kcal</div>
            </div>
            {macros && [['Protein', macros.protein, pPct], ['Carbs', macros.carbs, cPct], ['Fat', macros.fat, fPct]].map(([label, grams, pct]) => (
              <div key={label} className="p-3.5 rounded-xl border border-black/20">
                <span className="text-[12px] font-bold uppercase text-[#55595F] block">{label}</span>
                <div className="text-2xl font-black mt-1">{Math.round(grams)}g <span className="text-xs text-[#55595F]">({pct}%)</span></div>
              </div>
            ))}
          </div>

          {hasBodyFat && (
            <p className="p-3 border border-black/10 rounded-xl mb-6 text-xs print-avoid-break">
              <span className="font-bold uppercase mr-2">Estimated body fat:</span>{dietPlan.estimatedBodyFatPercent}%
              {dietPlan.bodyFatNote && <span className="text-[#55595F] ml-3">{dietPlan.bodyFatNote}</span>}
            </p>
          )}

          <div className="space-y-4">
            {days.map((dayObj, dayIdx) => (
              <div key={dayIdx} className="print-avoid-break border border-black/15 rounded-xl overflow-hidden">
                <div className="bg-black text-white px-4 py-2 text-sm font-black uppercase">{dayObj.day || `Day ${dayIdx + 1}`}</div>
                <div className="divide-y divide-black/10">
                  {(dayObj.meals || []).map((m, mIdx) => (
                    <div key={mIdx} className="p-3.5 flex items-start justify-between gap-3 text-xs">
                      <div className="flex-1 pr-4">
                        <div className="font-black uppercase mb-1">{m.name} <span className="font-normal text-[#55595F] ml-2">{m.time}</span></div>
                        <p className="leading-relaxed">{m.items}</p>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        {Math.round(m.calories)} kcal · P {Math.round(m.protein)}g · C {Math.round(m.carbs)}g · F {Math.round(m.fat)}g
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="print-avoid-break mt-6 pt-4 border-t-2 border-black text-xs text-[#55595F] space-y-2">
            {dietPlan.closingNote && <p>{dietPlan.closingNote}</p>}
            <p>Generated automatically by FitForge. General guidance, not medical advice.</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-canvas text-[#0B0B0C] font-sans selection:bg-[#0B0B0C] selection:text-white flex flex-col">
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-12">
        <div className={`w-full transition-all duration-300 ${step === 5 ? 'max-w-6xl' : 'max-w-md'}`}>
          {step < 4 && (
            <div className="mb-8">
              <MetaCorner label="Free diet plan" current={step} total={3} className="mb-2" />
              <ProgressBar percent={Math.round((step / 3) * 100)} showValue={false} ariaLabel={`Step ${step} of 3`} />
            </div>
          )}

          <div className={step === 5 ? '' : 'glass-l3 p-6 sm:p-8 rounded-[28px] border border-white/80 shadow-md'}>
            {step === 1 && renderStep1()}
            {step === 2 && renderStep2()}
            {step === 3 && renderStep3()}
            {step === 4 && renderStep4()}
            {step === 5 && renderStep5()}
          </div>
        </div>
      </main>
    </div>
  )
}

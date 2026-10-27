import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { CheckCircle2, ChevronRight, Activity, Target, Leaf, UtensilsCrossed, Download } from 'lucide-react'
import API from '../../../shared/utils/api'
import { useAuth } from '../../../shared/context/AuthContext'
import Button from '../../../shared/components/Button'
import { Input, Select } from '../../../shared/components/Input'
import {
  EditorialHeadline,
  LabelBox,
  MetaCorner,
  ProgressBar
} from '../../../shared/components/EditorialPrimitives'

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

export default function FreeDietPlanPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()

  // ── All Hooks Declared Unconditionally (Fixes Rules of Hooks violation) ──
  const [step, setStep] = useState(1)
  const [isGenerating, setIsGenerating] = useState(false)
  const [showMeasurements, setShowMeasurements] = useState(false)
  const [dietPlan, setDietPlan] = useState(null)
  const [error, setError] = useState('')
  const [expandedMeal, setExpandedMeal] = useState(0)
  const [animateBars, setAnimateBars] = useState(false)
  const [activeDayIdx, setActiveDayIdx] = useState(0)

  const [formData, setFormData] = useState({
    gender: '',
    age: '',
    height: '',
    weight: '',
    country: '',
    goal: '',
    dietPref: '',
    measurements: {
      neck: '',
      waist: '',
      navel: '',
      arm: '',
      wrist: '',
      hip: '',
      thigh: ''
    }
  })

  // ── Logged-Out Gate Screen ──
  if (!user) {
    return (
      <div className="min-h-screen bg-canvas text-[#0B0B0C] font-['Inter_Tight'] flex flex-col justify-center items-center px-4 py-16">
        <div className="w-full max-w-md glass-l3 border border-white/80 p-8 sm:p-10 rounded-[28px] shadow-[0_24px_64px_rgba(11,11,12,0.14)] text-center space-y-6">
          <div className="w-14 h-14 rounded-full bg-black/5 border border-black/10 flex items-center justify-center mx-auto text-[#0B0B0C]">
            <Leaf size={24} />
          </div>
          <div>
            <span className="meta-corner block mb-2">PRECISION NUTRITION</span>
            <h2 className="text-2xl sm:text-3xl font-black text-[#0B0B0C] font-['Inter_Tight'] uppercase tracking-tight">
              Unlock AI Diet Generator
            </h2>
            <p className="text-sm text-[#55595F] mt-2 font-medium leading-relaxed">
              To calculate custom daily caloric targets and generate an individualized meal blueprint, please log in or create your free account.
            </p>
          </div>
          <div className="space-y-3 pt-2">
            <Button
              onClick={() => navigate('/auth/login', { state: { from: location } })}
              variant="primary"
              size="md"
              fullWidth
            >
              Log In
            </Button>
            <Button
              onClick={() => navigate('/auth/register')}
              variant="secondary"
              size="md"
              fullWidth
            >
              Create Free Account
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const nextStep = () => setStep((prev) => Math.min(prev + 1, 4))
  const prevStep = () => setStep((prev) => Math.max(prev - 1, 1))

  const handleGenerate = async () => {
    setStep(4)
    setIsGenerating(true)
    setError('')

    try {
      const res = await fetch(`${API}/food-ai/generate-diet`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(formData)
      })
      const data = await res.json()

      if (!res.ok) {
        setError(data.message || 'Something went wrong')
        setIsGenerating(false)
        setStep(3)
        return
      }

      setDietPlan(data.dietPlan)
      setIsGenerating(false)
      setStep(5)
      setTimeout(() => setAnimateBars(true), 350)
    } catch (err) {
      setError('Failed to generate plan. Please try again.')
      setIsGenerating(false)
      setStep(3)
    }
  }

  // ── Step 1: Body Metrics ──
  const renderStep1 = () => (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h2 className="text-2xl sm:text-3xl font-black text-[#0B0B0C] font-['Inter_Tight'] uppercase tracking-tight mb-1">
          Your Body Metrics
        </h2>
        <p className="text-sm text-[#55595F] font-medium">
          Calculates your basal metabolic rate and daily energy requirements.
        </p>
      </div>

      <div>
        <label className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[#55595F] mb-2 font-['Inter_Tight']">
          Biological Gender
        </label>
        <div className="grid grid-cols-2 gap-3">
          {['Male', 'Female'].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setFormData({ ...formData, gender: g })}
              className={`py-3.5 px-4 rounded-[16px] text-xs font-bold uppercase tracking-wider font-['Inter_Tight'] border transition-all cursor-pointer ${
                formData.gender === g
                  ? 'bg-[#0B0B0C] text-white border-[#0B0B0C] shadow-xs'
                  : 'bg-white/60 hover:bg-white text-[#2A2D31] border-black/10'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Input
          label="Age (yrs)"
          type="number"
          placeholder="25"
          value={formData.age}
          onChange={(e) => setFormData({ ...formData, age: e.target.value })}
        />
        <Input
          label="Height (cm)"
          type="number"
          placeholder="175"
          value={formData.height}
          onChange={(e) => setFormData({ ...formData, height: e.target.value })}
        />
        <Input
          label="Weight (kg)"
          type="number"
          placeholder="70"
          value={formData.weight}
          onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
        />
      </div>

      <Select
        label="Country"
        value={formData.country}
        onChange={(e) => setFormData({ ...formData, country: e.target.value })}
      >
        <option value="">Select your country</option>
        {COUNTRIES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </Select>

      {/* Optional Measurements Accordion */}
      <div className="rounded-[18px] border border-black/10 bg-white/40 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMeasurements(!showMeasurements)}
          className="w-full flex items-center justify-between px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-[#2A2D31] hover:bg-white/60 transition-colors cursor-pointer"
        >
          <span>Optional Measurements (Navy Body Fat Method)</span>
          <ChevronRight
            size={16}
            className={`transition-transform duration-200 ${showMeasurements ? 'rotate-90' : ''}`}
          />
        </button>

        {showMeasurements && (
          <div className="p-4 border-t border-black/10 bg-white/60 space-y-3">
            <p className="text-[11px] text-[#55595F] leading-relaxed">
              Provides precision body fat estimation. Skip if you do not have measuring tape handy.
            </p>
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: 'neck', label: 'Neck (cm)' },
                { key: 'waist', label: 'Waist (cm)' },
                { key: 'navel', label: 'Navel (cm)' },
                { key: 'arm', label: 'Arm (cm)' },
                { key: 'wrist', label: 'Wrist (cm)' },
                { key: 'hip', label: 'Hip (cm)' },
                { key: 'thigh', label: 'Thigh (cm)' }
              ].map((m) => (
                <Input
                  key={m.key}
                  label={m.label}
                  type="number"
                  placeholder="cm"
                  value={formData.measurements[m.key]}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      measurements: { ...formData.measurements, [m.key]: e.target.value }
                    })
                  }
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <Button
        onClick={nextStep}
        disabled={!formData.gender || !formData.age || !formData.height || !formData.weight || !formData.country}
        variant="primary"
        size="lg"
        fullWidth
      >
        Continue <ChevronRight size={16} className="ml-1" />
      </Button>
    </div>
  )

  // ── Step 2: Goal ──
  const renderStep2 = () => (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h2 className="text-2xl sm:text-3xl font-black text-[#0B0B0C] font-['Inter_Tight'] uppercase tracking-tight mb-1">
          Primary Objective
        </h2>
        <p className="text-sm text-[#55595F] font-medium">
          Determines whether your macros are set to caloric deficit, surplus, or maintenance.
        </p>
      </div>

      <div className="space-y-3">
        {[
          { id: 'loss', title: 'Weight Loss & Fat Reduction', desc: 'Caloric deficit focused on lean muscle preservation', icon: Activity },
          { id: 'gain', title: 'Hypertrophy & Muscle Gain', desc: 'Slight caloric surplus with progressive protein targets', icon: Target },
          { id: 'maintain', title: 'Metabolic Maintenance', desc: 'Neutral caloric balance for athletic performance and recovery', icon: CheckCircle2 }
        ].map((goal) => {
          const isSelected = formData.goal === goal.id
          const Icon = goal.icon

          return (
            <button
              key={goal.id}
              type="button"
              onClick={() => setFormData({ ...formData, goal: goal.id })}
              className={`w-full p-4 rounded-[20px] border flex items-center gap-4 transition-all text-left cursor-pointer ${
                isSelected
                  ? 'bg-[#0B0B0C] text-white border-[#0B0B0C] shadow-sm'
                  : 'bg-white/60 hover:bg-white text-[#0B0B0C] border-black/10'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${
                  isSelected ? 'bg-white/15 text-white' : 'bg-black/5 text-[#0B0B0C]'
                }`}
              >
                <Icon size={20} />
              </div>
              <div>
                <div className="font-bold uppercase tracking-wider text-sm font-['Inter_Tight']">
                  {goal.title}
                </div>
                <div
                  className={`text-xs mt-0.5 font-['Inter_Tight'] ${
                    isSelected ? 'text-white/70' : 'text-[#55595F]'
                  }`}
                >
                  {goal.desc}
                </div>
              </div>
            </button>
          )
        })}
      </div>

      <div className="flex gap-3 pt-2">
        <Button onClick={prevStep} variant="secondary" size="md">
          Back
        </Button>
        <Button onClick={nextStep} disabled={!formData.goal} variant="primary" size="md" fullWidth>
          Continue <ChevronRight size={16} className="ml-1" />
        </Button>
      </div>
    </div>
  )

  // ── Step 3: Diet Preference ──
  const renderStep3 = () => (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h2 className="text-2xl sm:text-3xl font-black text-[#0B0B0C] font-['Inter_Tight'] uppercase tracking-tight mb-1">
          Dietary Style
        </h2>
        <p className="text-sm text-[#55595F] font-medium">
          Select what kinds of food sources your daily menu should prioritize.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {[
          { id: 'veg', title: 'Vegetarian', icon: Leaf },
          { id: 'nonveg', title: 'Non-Vegetarian', icon: UtensilsCrossed },
          { id: 'vegan', title: 'Vegan', icon: Leaf },
          { id: 'eggetarian', title: 'Eggetarian', icon: Leaf }
        ].map((diet) => {
          const isSelected = formData.dietPref === diet.id
          const Icon = diet.icon

          return (
            <button
              key={diet.id}
              type="button"
              onClick={() => setFormData({ ...formData, dietPref: diet.id })}
              className={`p-5 rounded-[20px] border flex flex-col items-center text-center gap-3 transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#0B0B0C] text-white border-[#0B0B0C] shadow-sm'
                  : 'bg-white/60 hover:bg-white text-[#0B0B0C] border-black/10'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-full flex items-center justify-center ${
                  isSelected ? 'bg-white/15 text-white' : 'bg-black/5 text-[#0B0B0C]'
                }`}
              >
                <Icon size={20} />
              </div>
              <span className="font-bold uppercase tracking-wider text-xs font-['Inter_Tight']">
                {diet.title}
              </span>
            </button>
          )
        })}
      </div>

      {error && <p className="text-xs font-bold text-[#B42318] text-center">{error}</p>}

      <div className="flex gap-3 pt-2">
        <Button onClick={prevStep} variant="secondary" size="md">
          Back
        </Button>
        <Button
          onClick={handleGenerate}
          disabled={!formData.dietPref}
          variant="primary"
          size="md"
          fullWidth
        >
          Generate Plan
        </Button>
      </div>
    </div>
  )

  // ── Step 4: Analyzing State ──
  const renderStep4 = () => (
    <div className="flex flex-col items-center justify-center py-16 text-center space-y-4">
      <div className="w-16 h-16 rounded-full border-3 border-black/15 border-t-[#0B0B0C] animate-spin" />
      <div>
        <h2 className="text-xl font-bold uppercase tracking-tight text-[#0B0B0C] font-['Inter_Tight']">
          Calculating Nutritional Target
        </h2>
        <p className="text-xs text-[#55595F] mt-1 font-medium max-w-xs mx-auto">
          Structuring macros and tailoring an Indian {formData.dietPref} plan for {formData.goal}...
        </p>
      </div>
    </div>
  )

  // ── Step 5: Results View (Preserves print styles & exports full 7-day dossier) ──
  const renderStep5 = () => {
    if (!dietPlan) return null

    const pCal = dietPlan.macros ? dietPlan.macros.protein * 4 : 0
    const cCal = dietPlan.macros ? dietPlan.macros.carbs * 4 : 0
    const fCal = dietPlan.macros ? dietPlan.macros.fat * 9 : 0
    const totalCal = pCal + cCal + fCal || 1
    const pPct = Math.round((pCal / totalCal) * 100) || 0
    const cPct = Math.round((cCal / totalCal) * 100) || 0
    const fPct = 100 - pPct - cPct

    // Ensure we always have full 7 days available
    const rawDays = dietPlan.days || []
    const full7Days = rawDays.length >= 7
      ? rawDays
      : Array.from({ length: 7 }, (_, i) => {
          const existing = rawDays[i]
          if (existing) return existing
          const baseDay = rawDays[i % (rawDays.length || 1)] || { day: `Day ${i + 1}`, meals: [] }
          return {
            ...baseDay,
            day: `Day ${i + 1}`
          }
        })

    const displayDays = full7Days
    const currentDay = displayDays[activeDayIdx] || displayDays[0]

    return (
      <div className="w-full relative pb-12 font-['Inter_Tight']">
        {/* Print Stylesheet: Isolates the 7-day dossier on A4 and hides screen chrome */}
        <style>{`
          @media print {
            @page {
              size: A4 portrait;
              margin: 12mm 14mm;
            }
            html, body {
              background: #FFFFFF !important;
              color: #0B0B0C !important;
              font-family: 'Inter Tight', -apple-system, BlinkMacSystemFont, sans-serif !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            body * {
              visibility: hidden;
            }
            header, nav, footer, .navbar, .no-print {
              display: none !important;
            }
            #fitforge-print-dossier, #fitforge-print-dossier * {
              visibility: visible !important;
            }
            #fitforge-print-dossier {
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              display: block !important;
              background: #FFFFFF !important;
              color: #0B0B0C !important;
              padding: 0 !important;
              margin: 0 !important;
            }
            .print-avoid-break {
              page-break-inside: avoid !important;
              break-inside: avoid !important;
            }
            .print-page-break {
              page-break-before: always !important;
              break-before: page !important;
            }
          }
        `}</style>

        {/* ─── ON-SCREEN INTERACTIVE DASHBOARD VIEW (Hidden during print) ─── */}
        <div id="screen-diet-plan" className="grid lg:grid-cols-12 gap-8 w-full max-w-6xl mx-auto print:hidden">
          {/* Left Column: Targets & Macros */}
          <div className="lg:col-span-5 space-y-6">
            <div className="glass-l3 p-6 sm:p-8 rounded-[28px] border border-white/80 shadow-sm text-left">
              <div className="mb-4">
                <LabelBox>PLAN GENERATED</LabelBox>
              </div>

              <h2 className="text-3xl sm:text-4xl font-black text-[#0B0B0C] font-['Inter_Tight'] uppercase tracking-tight mb-1">
                Your Nutrition Blueprint
              </h2>
              <div className="flex items-baseline gap-1 my-3">
                <span className="text-4xl font-black font-['Syne'] text-[#0B0B0C] tabular-nums">
                  ~{dietPlan.dailyCalorieTarget}
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-[#55595F]">
                  kcal / day
                </span>
              </div>

              {dietPlan.estimatedBodyFatPercent && (
                <div className="mt-4 pt-4 border-t border-black/10">
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#55595F]">
                    ESTIMATED BODY FAT
                  </span>
                  <div className="text-2xl font-black font-['Syne'] text-[#0B0B0C] mt-0.5">
                    {dietPlan.estimatedBodyFatPercent}%
                  </div>
                  {dietPlan.bodyFatNote && (
                    <p className="text-xs text-[#55595F] mt-1 leading-relaxed">
                      {dietPlan.bodyFatNote}
                    </p>
                  )}
                </div>
              )}
            </div>

            {dietPlan.macros && (
              <div className="glass-l3 p-6 sm:p-8 rounded-[28px] border border-white/80 shadow-sm space-y-5">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#55595F]">
                  DAILY MACRO SPLIT
                </span>

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-[18px] bg-white/70 border border-white/80 text-center">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#55595F]">
                      Protein
                    </p>
                    <p className="text-xl sm:text-2xl font-black font-['Syne'] text-[#0B0B0C] my-0.5">
                      {dietPlan.macros.protein}g
                    </p>
                    <p className="text-[10px] font-bold text-[#55595F]">{pPct}%</p>
                  </div>

                  <div className="p-3.5 rounded-[18px] bg-white/70 border border-white/80 text-center">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#55595F]">
                      Carbs
                    </p>
                    <p className="text-xl sm:text-2xl font-black font-['Syne'] text-[#0B0B0C] my-0.5">
                      {dietPlan.macros.carbs}g
                    </p>
                    <p className="text-[10px] font-bold text-[#55595F]">{cPct}%</p>
                  </div>

                  <div className="p-3.5 rounded-[18px] bg-white/70 border border-white/80 text-center">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#55595F]">
                      Fat
                    </p>
                    <p className="text-xl sm:text-2xl font-black font-['Syne'] text-[#0B0B0C] my-0.5">
                      {dietPlan.macros.fat}g
                    </p>
                    <p className="text-[10px] font-bold text-[#55595F]">{fPct}%</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="h-2.5 w-full rounded-full bg-black/10 overflow-hidden flex">
                    <div
                      className="h-full bg-[#0B0B0C] transition-all duration-700 ease-out"
                      style={{ width: animateBars ? `${pPct}%` : '0%' }}
                    />
                    <div
                      className="h-full bg-[#55595F] transition-all duration-700 ease-out delay-150"
                      style={{ width: animateBars ? `${cPct}%` : '0%' }}
                    />
                    <div
                      className="h-full bg-[#9EA3A9] transition-all duration-700 ease-out delay-300"
                      style={{ width: animateBars ? `${fPct}%` : '0%' }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-[#55595F]">
                    <span>Protein ({pPct}%)</span>
                    <span>Carbs ({cPct}%)</span>
                    <span>Fat ({fPct}%)</span>
                  </div>
                </div>
              </div>
            )}

            {/* Print / Download Button */}
            <div>
              <Button
                onClick={() => window.print()}
                variant="primary"
                size="lg"
                fullWidth
              >
                <Download size={16} className="mr-2" /> Download Full 7-Day Plan (PDF)
              </Button>
              <p className="text-[11px] font-semibold text-[#55595F] text-center mt-2.5">
                Prints or saves complete 7-day protocol to PDF (A4 format)
              </p>
            </div>
          </div>

          {/* Right Column: Days & Meal Accordions */}
          <div className="lg:col-span-7 space-y-6">
            <div className="glass-l3 rounded-[28px] border border-white/80 shadow-sm overflow-hidden">
              {/* Day Tabs */}
              <div className="p-4 sm:p-5 border-b border-black/10 flex items-center justify-between gap-3 bg-white/40">
                <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
                  {displayDays.map((d, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setActiveDayIdx(idx)
                        setExpandedMeal(null)
                      }}
                      className={`whitespace-nowrap px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                        activeDayIdx === idx
                          ? 'bg-[#0B0B0C] text-white shadow-xs'
                          : 'bg-white/60 hover:bg-white text-[#2A2D31] border border-black/5'
                      }`}
                    >
                      {d.day}
                    </button>
                  ))}
                </div>

                <LabelBox className="shrink-0">{formData.dietPref || 'Diet'}</LabelBox>
              </div>

              {/* Meals List */}
              {currentDay && (
                <div className="divide-y divide-black/10">
                  {currentDay.meals.map((meal, i) => (
                    <div key={i} className="hover:bg-white/40 transition-colors">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedMeal(expandedMeal === `${activeDayIdx}-${i}` ? null : `${activeDayIdx}-${i}`)
                        }
                        className="w-full text-left p-5 sm:p-6 flex justify-between items-center cursor-pointer"
                      >
                        <div>
                          <span className="text-[10px] font-bold text-[#55595F] uppercase tracking-[0.16em]">
                            {meal.name}
                          </span>
                          <span className="block font-bold text-base text-[#0B0B0C] mt-0.5">
                            {meal.time}
                          </span>
                        </div>
                        <div className="w-8 h-8 rounded-full bg-black/5 flex items-center justify-center text-[#0B0B0C]">
                          <ChevronRight
                            size={16}
                            className={`transition-transform duration-200 ${
                              expandedMeal === `${activeDayIdx}-${i}` ? 'rotate-90' : ''
                            }`}
                          />
                        </div>
                      </button>

                      {/* Accordion Detail */}
                      <div
                        className={`overflow-hidden transition-all duration-200 ${
                          expandedMeal === `${activeDayIdx}-${i}` ? 'max-h-[400px] opacity-100 pb-5 px-5 sm:px-6' : 'max-h-0 opacity-0'
                        }`}
                      >
                        <p className="text-sm font-bold text-[#0B0B0C] leading-relaxed mb-3">
                          {meal.items}
                        </p>
                        <div className="flex flex-wrap gap-2 text-[10px] font-bold uppercase tracking-wider">
                          <span className="bg-black/5 text-[#0B0B0C] px-2.5 py-1 rounded-full border border-black/5">
                            {meal.calories} kcal
                          </span>
                          <span className="bg-[#0B0B0C] text-white px-2.5 py-1 rounded-full">
                            {meal.protein}g Protein
                          </span>
                          <span className="bg-black/5 text-[#0B0B0C] px-2.5 py-1 rounded-full border border-black/5">
                            {meal.carbs}g Carbs
                          </span>
                          <span className="bg-black/5 text-[#0B0B0C] px-2.5 py-1 rounded-full border border-black/5">
                            {meal.fat}g Fat
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Advanced Coaching Card */}
            {(!user || user.subscriptionTier === 'free') && (
              <div className="glass-l3 p-6 sm:p-8 rounded-[28px] border border-white/80 shadow-sm space-y-4 text-left">
                <LabelBox>COACH-SUPERVISED EXPANSION</LabelBox>
                <h3 className="text-xl sm:text-2xl font-black text-[#0B0B0C] uppercase tracking-tight">
                  Accelerate your 7-day execution.
                </h3>
                <p className="text-sm text-[#55595F] leading-relaxed">
                  {dietPlan.closingNote || 'Pair this comprehensive 7-day nutrition plan with 1-on-1 certified coaching for progressive weekly adjustments.'}
                </p>
                <Button onClick={() => navigate('/plans')} variant="primary" size="lg">
                  Browse Coaching Plans
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* ─── DEDICATED FULL 7-DAY PRINT DOSSIER (Visible ONLY in @media print) ─── */}
        <div id="fitforge-print-dossier" className="hidden print:block w-full bg-white text-[#0B0B0C] font-['Inter_Tight']">
          {/* Document Header */}
          <div className="border-b-2 border-black pb-4 mb-6 flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black font-['Syne'] text-2xl tracking-tight text-black">FITFORGE</span>
                <span className="text-[10px] font-bold tracking-[0.2em] uppercase bg-black text-white px-2 py-0.5 rounded">
                  NUTRITION & PHYSIOLOGY LAB
                </span>
              </div>
              <h1 className="text-2xl font-black uppercase tracking-tight mt-2 text-black">
                7-Day Precision Nutrition Blueprint
              </h1>
              <p className="text-xs text-[#55595F] font-medium">
                Targeted Caloric Scaling & Comprehensive 7-Day Meal Architecture
              </p>
            </div>
            <div className="text-right text-[11px] font-mono text-[#55595F]">
              <div>DOCUMENT: FF-NUT-7D</div>
              <div>DATE: {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
              <div>STATUS: <span className="text-black font-bold">CERTIFIED PROTOCOL</span></div>
            </div>
          </div>

          {/* Athlete Biometrics & Target Overview Bar */}
          <div className="grid grid-cols-4 gap-3 p-3.5 bg-black/[0.03] border border-black/10 rounded-xl mb-6 text-xs print-avoid-break">
            <div>
              <span className="text-[9px] font-bold uppercase tracking-wider text-[#55595F] block">Athlete</span>
              <span className="font-bold text-black">{user?.name || 'Athlete'} ({formData.gender || 'Athlete'})</span>
            </div>
            <div>
              <span className="text-[9px] font-bold uppercase tracking-wider text-[#55595F] block">Biometrics</span>
              <span className="font-bold text-black">{formData.age} yrs • {formData.height} cm • {formData.weight} kg</span>
            </div>
            <div>
              <span className="text-[9px] font-bold uppercase tracking-wider text-[#55595F] block">Primary Objective</span>
              <span className="font-bold text-black uppercase">
                {formData.goal === 'gain' ? 'Hypertrophy / Lean Bulk' : formData.goal === 'loss' ? 'Fat Reduction / Cut' : 'Metabolic Maintenance'}
              </span>
            </div>
            <div>
              <span className="text-[9px] font-bold uppercase tracking-wider text-[#55595F] block">Dietary Style</span>
              <span className="font-bold text-black uppercase">{formData.dietPref || 'Standard'} ({formData.country || 'Global'})</span>
            </div>
          </div>

          {/* Macronutrient Split Executive Cards */}
          <div className="grid grid-cols-4 gap-3 mb-6 print-avoid-break">
            <div className="p-3.5 rounded-xl border border-black/20 bg-white">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#55595F] block">Daily Energy Target</span>
              <div className="text-2xl font-black font-['Syne'] text-black mt-1">
                ~{dietPlan.dailyCalorieTarget} <span className="text-xs font-bold text-[#55595F]">kcal</span>
              </div>
              <span className="text-[10px] text-[#55595F]">BMR + Activity Multiplier (1.55)</span>
            </div>
            <div className="p-3.5 rounded-xl border border-black/20 bg-white">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#55595F] block">Protein Target</span>
              <div className="text-2xl font-black font-['Syne'] text-black mt-1">
                {dietPlan.macros?.protein}g <span className="text-xs font-bold text-[#55595F]">({pPct}%)</span>
              </div>
              <span className="text-[10px] text-[#55595F]">Lean Muscle Synthesis</span>
            </div>
            <div className="p-3.5 rounded-xl border border-black/20 bg-white">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#55595F] block">Carbohydrates Target</span>
              <div className="text-2xl font-black font-['Syne'] text-black mt-1">
                {dietPlan.macros?.carbs}g <span className="text-xs font-bold text-[#55595F]">({cPct}%)</span>
              </div>
              <span className="text-[10px] text-[#55595F]">Glycogen & Performance Fuel</span>
            </div>
            <div className="p-3.5 rounded-xl border border-black/20 bg-white">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#55595F] block">Healthy Fats Target</span>
              <div className="text-2xl font-black font-['Syne'] text-black mt-1">
                {dietPlan.macros?.fat}g <span className="text-xs font-bold text-[#55595F]">({fPct}%)</span>
              </div>
              <span className="text-[10px] text-[#55595F]">Hormonal Support & Health</span>
            </div>
          </div>

          {/* Body Fat Analysis Note (if provided) */}
          {dietPlan.estimatedBodyFatPercent && (
            <div className="p-3 bg-black/[0.02] border border-black/10 rounded-xl mb-6 text-xs flex items-center justify-between print-avoid-break">
              <div>
                <span className="font-bold text-black uppercase tracking-wider text-[10px] mr-2">US NAVY ESTIMATED BODY FAT:</span>
                <span className="font-bold text-black">{dietPlan.estimatedBodyFatPercent}%</span>
                {dietPlan.bodyFatNote && <span className="text-[#55595F] ml-3">{dietPlan.bodyFatNote}</span>}
              </div>
            </div>
          )}

          {/* ─── 7-DAY MEAL SCHEDULE (ALL 7 DAYS RENDERED) ─── */}
          <div className="space-y-5">
            <div className="border-b border-black/20 pb-2 flex items-center justify-between">
              <h2 className="text-sm font-black uppercase tracking-wider text-black">
                7-Day Complete Meal Breakdown & Nutritional Protocol
              </h2>
              <span className="text-[11px] font-bold text-[#55595F] uppercase">
                {full7Days.length} Full Days Generated
              </span>
            </div>

            {full7Days.map((dayObj, dayIdx) => (
              <div
                key={dayIdx}
                className="print-avoid-break border border-black/15 rounded-xl overflow-hidden bg-white mb-4"
              >
                {/* Day Header Banner */}
                <div className="bg-black text-white px-4 py-2 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <span className="font-black uppercase tracking-wider text-sm">{dayObj.day || `Day ${dayIdx + 1}`}</span>
                    <span className="text-white/60">|</span>
                    <span className="text-white/80 font-medium">Daily Energy: ~{dietPlan.dailyCalorieTarget} kcal</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-white/70">
                    {dayObj.meals?.length || 0} Meals
                  </span>
                </div>

                {/* Meals Grid for the Day */}
                <div className="divide-y divide-black/10">
                  {dayObj.meals?.map((m, mIdx) => (
                    <div key={mIdx} className="p-3.5 flex items-start justify-between gap-3 text-xs">
                      <div className="flex-1 pr-4">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-black uppercase tracking-wider text-black text-[11px]">
                            {m.name}
                          </span>
                          <span className="text-[#55595F] font-mono text-[10px] bg-black/5 px-2 py-0.5 rounded">
                            {m.time}
                          </span>
                        </div>
                        <p className="text-black font-medium leading-relaxed">
                          {m.items}
                        </p>
                      </div>

                      {/* Meal Macros Badges */}
                      <div className="flex items-center gap-1.5 shrink-0 self-center">
                        <span className="px-2 py-1 rounded bg-black/5 font-bold text-black text-[10px] border border-black/5">
                          {m.calories} kcal
                        </span>
                        <span className="px-2 py-1 rounded bg-black text-white font-bold text-[10px]">
                          {m.protein}g Pro
                        </span>
                        <span className="px-2 py-1 rounded bg-black/5 font-bold text-black text-[10px] border border-black/5">
                          {m.carbs}g Carb
                        </span>
                        <span className="px-2 py-1 rounded bg-black/5 font-bold text-black text-[10px] border border-black/5">
                          {m.fat}g Fat
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Coaching Guidelines & Adherence Directive */}
          <div className="print-avoid-break mt-6 pt-4 border-t-2 border-black">
            <div className="grid grid-cols-2 gap-4 text-xs mb-4">
              <div className="p-3 bg-black/[0.02] border border-black/10 rounded-xl">
                <span className="font-bold uppercase tracking-wider text-[10px] block text-black mb-1">
                  Hydration & Electrolyte Protocol
                </span>
                <p className="text-[#55595F] leading-relaxed">
                  Consume a minimum of 3.5 to 4.0 Liters of water daily. Consistent hydration preserves metabolic rate and ensures efficient nutrient delivery to active muscle tissue.
                </p>
              </div>
              <div className="p-3 bg-black/[0.02] border border-black/10 rounded-xl">
                <span className="font-bold uppercase tracking-wider text-[10px] block text-black mb-1">
                  Meal Timing & Regularity
                </span>
                <p className="text-[#55595F] leading-relaxed">
                  Space daily meals 3.5 to 4 hours apart to sustain amino acid saturation and optimize sustained energy across daily training and recovery windows.
                </p>
              </div>
            </div>

            {dietPlan.closingNote && (
              <p className="text-xs italic text-[#55595F] text-center mb-3">
                &ldquo;{dietPlan.closingNote}&rdquo;
              </p>
            )}

            <div className="flex justify-between items-center text-[10px] font-mono text-[#55595F] pt-2 border-t border-black/10">
              <span>FITFORGE HIGH PERFORMANCE NUTRITION • CERTIFIED BLUEPRINT</span>
              <span>7-DAY ATHLETE DOSSIER • STRICTLY CONFIDENTIAL</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-canvas text-[#0B0B0C] font-['Inter_Tight'] selection:bg-[#0B0B0C] selection:text-white flex flex-col">
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-12">
        <div className={`w-full transition-all duration-300 ${step === 5 ? 'max-w-6xl' : 'max-w-md'}`}>
          {step < 4 && (
            <div className="mb-8">
              <MetaCorner label="FITFORGE AI WIZARD" current={step} total={3} className="mb-2" />
              <ProgressBar percent={Math.round((step / 3) * 100)} showValue={false} />
            </div>
          )}

          <div className={`${step === 5 ? '' : 'glass-l3 p-6 sm:p-8 rounded-[28px] border border-white/80 shadow-md'}`}>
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
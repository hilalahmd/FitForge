import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Utensils, ChevronLeft, ChevronRight, Loader2, Droplet, Edit2, CheckCircle2, Salad, ArrowRight } from 'lucide-react'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import { Input } from '../../../shared/components/Input'
import { LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'
import { useAuth } from '../../../shared/context/AuthContext'
import { useToast } from '../../../shared/context/ToastContext'
import { calculateDynamicTargets } from '../../../shared/utils/nutritionCalculator'
import { getDailyLog, addMealItem, updateWaterIntake, updateWaterGoal } from '../services/nutrition.service'
import API from '../../../shared/utils/api'

// ─── Animated Counter ────────────────────────────────────────────────────────
function AnimatedNumber({ target, duration = 1200 }) {
  const [current, setCurrent] = useState(0)
  const rafRef = useRef(null)
  useEffect(() => {
    if (target === 0) { setCurrent(0); return }
    const start = performance.now()
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setCurrent(Math.round(target * eased))
      if (progress < 1) rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [target, duration])
  return <>{current.toLocaleString()}</>
}

// ─── Macro Progress Bar (Monochrome Greyscale Ramp) ──────────────────────────
function MacroBar({ label, current, target, color = '#0B0B0C', delay = 0 }) {
  const pct = target > 0 ? Math.min((current / target) * 100, 100) : 0
  const [animated, setAnimated] = useState(false)
  useEffect(() => { const t = setTimeout(() => setAnimated(true), delay); return () => clearTimeout(t) }, [delay])
  return (
    <div>
      <div className="flex justify-between items-center mb-1.5">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: color }} />
          <span className="text-xs font-bold text-ink-950 uppercase tracking-wider">{label}</span>
        </div>
        <div className="flex items-center gap-1.5 font-mono">
          <span className="text-xs font-bold text-ink-950">{current}g</span>
          <span className="text-xs text-ink-500">/ {target}g</span>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md ml-1 bg-black/5 text-ink-950">
            {Math.round(pct)}%
          </span>
        </div>
      </div>
      <div className="h-2 rounded-full overflow-hidden bg-black/10"
        role="progressbar" aria-valuenow={current} aria-valuemax={target} aria-label={`${label} progress`}>
        <div className="h-full rounded-full transition-all duration-1000 ease-out"
          style={{ width: animated ? `${pct}%` : '0%', background: color }} />
      </div>
    </div>
  )
}

// ─── Macro Stat Pill ─────────────────────────────────────────────────────────
function MacroPill({ label, value }) {
  return (
    <div className="flex flex-col items-center justify-center p-3 rounded-2xl bg-white/80 border border-line shadow-sm">
      <span className="text-[10px] font-bold uppercase tracking-widest text-ink-500 mb-1">{label}</span>
      <span className="text-xl font-black font-syne text-ink-950 leading-none">{value}</span>
      <span className="text-[10px] text-ink-500 font-mono mt-0.5">grams</span>
    </div>
  )
}

// ─── Water Section (Monochrome Editorial) ────────────────────────────────────
function WaterSection({ dateString, initialIntake = 0, initialGoal = 3000 }) {
  const [intake, setIntake] = useState(initialIntake)
  const [goal, setGoal] = useState(initialGoal)
  const [isEditingGoal, setIsEditingGoal] = useState(false)
  const [tempGoal, setTempGoal] = useState(initialGoal)
  const [customAmount, setCustomAmount] = useState('')

  useEffect(() => {
    setIntake(initialIntake); setGoal(initialGoal); setTempGoal(initialGoal)
  }, [initialIntake, initialGoal])

  const percentage = goal > 0 ? Math.min((intake / goal) * 100, 100) : 0
  const goalReached = intake >= goal
  const fillY = 240 - (percentage / 100) * 240

  const addWater = async (amount) => {
    const newIntake = intake + amount
    setIntake(newIntake)
    try { if (dateString) await updateWaterIntake(dateString, newIntake) } catch (e) { console.error(e) }
  }

  const handleAddCustom = () => {
    const amount = parseInt(customAmount)
    if (!isNaN(amount) && amount > 0) { addWater(amount); setCustomAmount('') }
  }

  const saveGoal = async () => {
    const newGoal = parseInt(tempGoal)
    if (!isNaN(newGoal) && newGoal > 0) {
      setGoal(newGoal); setIsEditingGoal(false)
      try { if (dateString) await updateWaterGoal(dateString, newGoal) } catch (e) { console.error(e) }
    }
  }

  return (
    <Card variant="glass-l2" className="p-6 md:p-8 relative overflow-hidden">
      {/* Background wave animation in subtle neutral */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden opacity-20">
        <svg viewBox="0 0 100 240" className="absolute bottom-0 left-0 w-full h-full" preserveAspectRatio="none">
          <g style={{ transform: `translateY(${fillY}px)`, transition: 'transform 1.2s cubic-bezier(0.34,1.56,0.64,1)' }}>
            <path d="M -20 8 Q 15 -6, 50 8 T 120 8 L 120 260 L -20 260 Z" fill="#0B0B0C">
              <animate attributeName="d"
                values="M -20 8 Q 15 -6, 50 8 T 120 8 L 120 260 L -20 260 Z;M -20 8 Q 15 18, 50 8 T 120 8 L 120 260 L -20 260 Z;M -20 8 Q 15 -6, 50 8 T 120 8 L 120 260 L -20 260 Z"
                dur="6s" repeatCount="indefinite" />
            </path>
          </g>
        </svg>
      </div>

      <div className="relative z-10">
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="flex items-center gap-1.5 mb-1">
              <Droplet size={14} className="text-ink-950" />
              <span className="text-[10px] font-bold text-ink-500 uppercase tracking-widest font-mono">HYDRATION TRACKER</span>
            </div>
            <h2 className="text-2xl font-black text-ink-950 font-syne uppercase tracking-tight">Water Intake</h2>
          </div>
          {goalReached ? (
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-full bg-status-success/10 text-status-success border border-status-success/30">
              <CheckCircle2 size={13} /> Target Met!
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-full bg-ink-950 text-white font-mono">
              {Math.round(percentage)}% LOGGED
            </span>
          )}
        </div>

        <div className="flex flex-col md:flex-row gap-8 items-start">
          {/* Water bottle visualization */}
          <div className="flex flex-col items-center gap-2 shrink-0">
            <div className="relative w-16 h-32" aria-label={`Water ${Math.round(percentage)}% of goal`}>
              <svg viewBox="0 0 60 100" className="w-full h-full">
                <path d="M22 5 L22 12 Q10 16 10 28 L10 88 Q10 95 20 95 L40 95 Q50 95 50 88 L50 28 Q50 16 38 12 L38 5 Z"
                  fill="none" stroke="rgba(11,11,12,0.2)" strokeWidth="2" />
                <clipPath id="bottleClip">
                  <path d="M22 5 L22 12 Q10 16 10 28 L10 88 Q10 95 20 95 L40 95 Q50 95 50 88 L50 28 Q50 16 38 12 L38 5 Z" />
                </clipPath>
                <g clipPath="url(#bottleClip)" style={{ transform: `translateY(${100 - percentage}%)`, transition: 'transform 1.2s cubic-bezier(0.34,1.56,0.64,1)' }}>
                  <rect x="0" y="0" width="60" height="110" fill="#0B0B0C" />
                </g>
                <rect x="23" y="2" width="14" height="6" rx="2" fill="#0B0B0C" />
              </svg>
            </div>
            <div className="text-center font-mono">
              <p className="text-2xl font-black font-syne text-ink-950"><AnimatedNumber target={intake} duration={800} /></p>
              <p className="text-[10px] text-ink-500 font-bold uppercase tracking-widest">ml consumed</p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex-1 w-full space-y-4">
            <div className="flex items-center gap-2 text-xs font-medium text-ink-700">
              {isEditingGoal ? (
                <div className="flex items-center gap-2">
                  <input type="number" value={tempGoal} onChange={e => setTempGoal(e.target.value)}
                    className="w-24 px-3 py-1.5 rounded-lg text-xs font-bold text-ink-950 bg-white border border-line focus:outline-none" autoFocus />
                  <Button size="sm" variant="primary" onClick={saveGoal}>Save</Button>
                  <button onClick={() => setIsEditingGoal(false)} className="text-xs text-ink-500 hover:text-ink-950">Cancel</button>
                </div>
              ) : (
                <>
                  <span>Daily Target: <span className="text-ink-950 font-bold font-mono">{goal.toLocaleString()} ml</span></span>
                  <button onClick={() => setIsEditingGoal(true)} className="p-1 text-ink-500 hover:text-ink-950"><Edit2 size={12} /></button>
                  {!goalReached && <span className="text-ink-500 text-xs ml-auto font-mono">{(goal - intake).toLocaleString()} ml remaining</span>}
                </>
              )}
            </div>

            <div className="h-2 rounded-full overflow-hidden bg-black/10">
              <div className="h-full rounded-full transition-all duration-1000 ease-out bg-ink-950"
                style={{ width: `${percentage}%` }} />
            </div>

            <div>
              <p className="text-[10px] font-bold text-ink-500 uppercase tracking-widest mb-2 font-mono">QUICK LOG INCREMENTS</p>
              <div className="flex flex-wrap gap-2">
                {[100, 250, 500, 750].map(amount => (
                  <button 
                    key={amount} 
                    onClick={() => addWater(amount)}
                    className="px-4 py-2 rounded-full text-xs font-bold text-ink-700 hover:text-ink-950 bg-white/70 hover:bg-white border border-line shadow-sm transition-all cursor-pointer font-mono"
                  >
                    +{amount}ml
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input 
                type="number" 
                placeholder="Custom ml" 
                value={customAmount}
                onChange={e => setCustomAmount(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAddCustom()}
                className="w-28 px-4 py-2 rounded-full text-xs text-ink-950 bg-white border border-line focus:outline-none font-mono"
              />
              <Button size="sm" variant="primary" onClick={handleAddCustom} disabled={!customAmount}>
                <Plus size={13} /> Add
              </Button>
              <button 
                onClick={() => setIntake(0)} 
                className="ml-auto text-[10px] font-bold text-ink-500 hover:text-ink-950 uppercase tracking-wider transition-colors cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      </div>
    </Card>
  )
}

export default function NutritionTrackerPage() {
  const { user } = useAuth()
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [loading, setLoading] = useState(true)

  const dateString = selectedDate.toLocaleDateString('en-CA')
  const displayDate = selectedDate.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })

  const [meals, setMeals] = useState([])
  const [waterData, setWaterData] = useState({ intake: 0, goal: 3000 })
  const [targetCalories, setTargetCalories] = useState(0)
  const [targetProtein, setTargetProtein] = useState(0)
  const [targetCarbs, setTargetCarbs] = useState(0)
  const [targetFat, setTargetFat] = useState(0)
  const [coachPlanInfo, setCoachPlanInfo] = useState(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [activeMealIndex, setActiveMealIndex] = useState(null)
  const toast = useToast()
  const [addingFood, setAddingFood] = useState(false)

  const [foodName, setFoodName] = useState('')
  const [calories, setCalories] = useState('')
  const [protein, setProtein] = useState('')
  const [carbs, setCarbs] = useState('')
  const [fat, setFat] = useState('')

  useEffect(() => {
    const fetchLog = async () => {
      try {
        setLoading(true)
        
        const [res, planRes] = await Promise.all([
          getDailyLog(dateString),
          fetch(`${API}/workouts/my-plan`, { credentials: 'include' }).then(r => r.json())
        ])

        let activeDynamicTargets = { targetCalories: 0, targetProtein: 0, targetCarbs: 0, targetFat: 0 }
        if (planRes.success && planRes.plan && planRes.plan.nutritionTargets) {
          const pt = planRes.plan.nutritionTargets
          if (pt.calories) activeDynamicTargets.targetCalories = pt.calories
          if (pt.protein) activeDynamicTargets.targetProtein = pt.protein
          if (pt.carbs) activeDynamicTargets.targetCarbs = pt.carbs
          if (pt.fat) activeDynamicTargets.targetFat = pt.fat
        }

        if (planRes.success && (planRes.plan || (Array.isArray(planRes.diets) && planRes.diets.length > 0))) {
          setCoachPlanInfo({
            planName: planRes.plan?.title || 'Personalized Nutrition & Diet Plan',
            hasDiets: Array.isArray(planRes.diets) && planRes.diets.length > 0
          })
        } else {
          setCoachPlanInfo(null)
        }

        if (res.success && res.log) {
          setMeals(res.log.meals || [])
          setWaterData({ intake: res.log.waterIntake || 0, goal: res.log.waterGoal || 3000 })
          setTargetCalories(activeDynamicTargets.targetCalories)
          setTargetProtein(activeDynamicTargets.targetProtein)
          setTargetCarbs(activeDynamicTargets.targetCarbs)
          setTargetFat(activeDynamicTargets.targetFat)
        } else {
          setMeals([])
          setWaterData({ intake: 0, goal: 3000 })
          setTargetCalories(activeDynamicTargets.targetCalories)
          setTargetProtein(activeDynamicTargets.targetProtein)
          setTargetCarbs(activeDynamicTargets.targetCarbs)
          setTargetFat(activeDynamicTargets.targetFat)
        }
      } catch (err) {
        console.error('Failed to load nutrition log', err)
        toast.error('Failed to load nutrition data.')
      } finally {
        setLoading(false)
      }
    }
    fetchLog()
  }, [dateString])

  const totalCalories = meals.reduce((sum, m) => sum + m.items.reduce((s, i) => s + i.calories, 0), 0)
  const totalProtein  = meals.reduce((sum, m) => sum + m.items.reduce((s, i) => s + i.protein, 0), 0)
  const totalCarbs    = meals.reduce((sum, m) => sum + m.items.reduce((s, i) => s + i.carbs, 0), 0)
  const totalFat      = meals.reduce((sum, m) => sum + m.items.reduce((s, i) => s + i.fat, 0), 0)

  const R = 84
  const CIRC = 2 * Math.PI * R
  const progressRatio = targetCalories > 0 ? Math.min(totalCalories / targetCalories, 1) : 0
  const dashOffset = CIRC * (1 - progressRatio)
  const calPct = Math.round(progressRatio * 100)

  const handlePrevDay = () => { const d = new Date(selectedDate); d.setDate(d.getDate() - 1); setSelectedDate(d) }
  const handleNextDay = () => { const d = new Date(selectedDate); d.setDate(d.getDate() + 1); setSelectedDate(d) }

  const handleAddFood = async (e) => {
    e.preventDefault()
    if (activeMealIndex === null) return
    try {
      setAddingFood(true)
      const newItem = { name: foodName, calories: Number(calories)||0, protein: Number(protein)||0, carbs: Number(carbs)||0, fat: Number(fat)||0 }
      const res = await addMealItem(dateString, activeMealIndex, newItem)
      if (res.success && res.log) {
        setMeals(res.log.meals)
        toast.success(`Logged "${newItem.name}" to ${meals[activeMealIndex].name}!`)
      }
      setFoodName(''); setCalories(''); setProtein(''); setCarbs(''); setFat('')
      setModalOpen(false)
    } catch (err) {
      console.error('Failed to add food', err)
      toast.error('Failed to add food. Please try again.')
    } finally {
      setAddingFood(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-ink-950 border-t-transparent rounded-full animate-spin" />
          <p className="text-ink-500 text-xs font-mono tracking-widest uppercase">Synchronizing Nutrition Log...</p>
        </div>
      </div>
    )
  }

  const remainingCal = Math.max(targetCalories - totalCalories, 0)

  return (
    <div className="relative max-w-5xl mx-auto min-h-[500px] space-y-6 pt-4 md:pt-6 font-editorial text-ink-950 pb-20">
      
      {/* ── Header ── */}
      <Card variant="glass-l2" className="p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-widest text-ink-500 font-mono">DIET ENGINE</span>
            <LabelBox text="MACRO ARCHITECTURE" />
          </div>
          <h1 className="text-3xl md:text-4xl font-black text-ink-950 font-syne uppercase tracking-tight leading-none">
            Nutrition Protocol
          </h1>
          <p className="text-xs text-ink-500 mt-1 font-medium">Daily macronutrient and caloric audit.</p>
        </div>

        {/* Date Selector */}
        <div className="flex items-center gap-1 self-start sm:self-auto rounded-full p-1 bg-white/70 border border-line shadow-sm">
          <button 
            onClick={handlePrevDay} 
            aria-label="Previous day"
            className="w-8 h-8 flex items-center justify-center rounded-full text-ink-500 hover:text-ink-950 hover:bg-black/5 transition-all cursor-pointer"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="text-xs font-bold text-ink-950 min-w-[150px] text-center px-2 font-mono">
            {displayDate}
          </span>
          <button 
            onClick={handleNextDay} 
            aria-label="Next day"
            className="w-8 h-8 flex items-center justify-center rounded-full text-ink-500 hover:text-ink-950 hover:bg-black/5 transition-all cursor-pointer"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </Card>

      {/* ── Coach Plan Banner (Direct Link to Coach's Meal Plan) ── */}
      {coachPlanInfo && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-zinc-50 border border-zinc-200 rounded-2xl shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-black text-white flex items-center justify-center shrink-0">
              <Salad size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-mono">
                  Coach Diet Plan Active
                </span>
                <span className="text-xs font-black text-black font-['Syne']">
                  {coachPlanInfo.planName}
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 font-medium mt-0.5">
                Target calories ({targetCalories > 0 ? `${targetCalories} kcal` : 'Custom'}) and macro allocations are prescribed by your coach.
              </p>
            </div>
          </div>

          <Link
            to="/dashboard/plans?tab=diet"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-black hover:text-white border border-zinc-200 text-xs font-bold text-black rounded-xl transition-all shadow-2xs self-start sm:self-auto shrink-0"
          >
            <span>View Coach's Meal Plan</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      )}

      {/* ── Calorie Ring + Macros (Greyscale Ramp) ── */}
      <Card variant="glass-l2" className="p-6 md:p-8">
        <div className="flex flex-col lg:flex-row gap-8 items-center">

          {/* Calorie ring in solid charcoal/black */}
          <div className="shrink-0 flex flex-col items-center gap-3">
            <div className="relative w-44 h-44">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 192 192"
                aria-label={`Calories: ${totalCalories} of ${targetCalories}`} role="img">
                <circle cx="96" cy="96" r={R} strokeWidth="12" fill="none" stroke="rgba(11,11,12,0.08)" />
                <circle cx="96" cy="96" r={R} strokeWidth="12" fill="none" stroke="#0B0B0C"
                  strokeDasharray={CIRC} strokeDashoffset={dashOffset} strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 1.4s cubic-bezier(0.22,1,0.36,1)' }} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center font-mono">
                <span className="text-3xl font-black text-ink-950 leading-none font-syne">
                  <AnimatedNumber target={totalCalories} duration={1200} />
                </span>
                <span className="text-[10px] text-ink-500 font-bold uppercase tracking-widest mt-1">kcal consumed</span>
                <span className="text-xs font-bold mt-1 px-2.5 py-0.5 rounded-full bg-ink-950 text-white">
                  {calPct}%
                </span>
              </div>
            </div>
            <div className="text-center font-mono">
              <p className="text-xl font-black font-syne text-ink-950">{remainingCal.toLocaleString()}</p>
              <p className="text-[10px] text-ink-500 uppercase tracking-widest font-bold">kcal remaining</p>
            </div>
          </div>

          {/* Macro Bars (Greyscale Ramp: Protein = #0B0B0C, Carbs = #55595F, Fat = #9EA3A9) */}
          <div className="flex-1 w-full space-y-4">
            <div className="grid grid-cols-3 gap-3 mb-4">
              <MacroPill label="Protein" value={totalProtein} />
              <MacroPill label="Carbs"   value={totalCarbs} />
              <MacroPill label="Fat"     value={totalFat} />
            </div>

            <MacroBar label="Protein"       current={totalProtein} target={targetProtein} color="#0B0B0C" delay={100} />
            <MacroBar label="Carbohydrates" current={totalCarbs}   target={targetCarbs}   color="#55595F" delay={200} />
            <MacroBar label="Fat"           current={totalFat}     target={targetFat}     color="#9EA3A9" delay={300} />
          </div>
        </div>
      </Card>

      {/* ── Water Section ── */}
      <WaterSection dateString={dateString} initialIntake={waterData.intake} initialGoal={waterData.goal} />

      {/* ── Meals ── */}
      <Card variant="glass-l2" className="p-0 overflow-hidden">
        <div className="px-6 md:px-8 py-5 flex items-center justify-between border-b border-line">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-ink-950 text-white shadow-sm">
              <Utensils size={15} />
            </div>
            <div>
              <h2 className="text-base font-bold font-syne uppercase text-ink-950">Daily Meal Allocations</h2>
              <p className="text-[10px] text-ink-500 font-bold uppercase tracking-widest font-mono">
                {meals.reduce((s, m) => s + m.items.length, 0)} logged entries
              </p>
            </div>
          </div>
        </div>

        {meals.map((meal, index) => {
          const mealCalories = meal.items.reduce((s, item) => s + item.calories, 0)
          const mealProtein  = meal.items.reduce((s, item) => s + item.protein, 0)

          return (
            <div key={meal.name} className="border-b border-line last:border-0">
              <div className="flex justify-between items-center px-6 md:px-8 py-4 hover:bg-black/[0.02] transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-1 h-6 rounded-full bg-ink-950" />
                  <div>
                    <h3 className="font-bold text-sm uppercase text-ink-950">{meal.name}</h3>
                    {mealCalories > 0 && (
                      <p className="text-xs text-ink-500 font-mono mt-0.5">{mealProtein}g protein · {mealCalories} kcal</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {mealCalories > 0 && (
                    <span className="text-xs font-bold font-mono px-3 py-1 rounded-full bg-ink-950 text-white">
                      {mealCalories} kcal
                    </span>
                  )}
                  <button 
                    onClick={() => { setActiveMealIndex(index); setModalOpen(true) }}
                    aria-label={`Add food to ${meal.name}`}
                    className="w-8 h-8 rounded-full flex items-center justify-center bg-white border border-line text-ink-950 hover:bg-ink-950 hover:text-white transition-all shadow-sm cursor-pointer"
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>

              {meal.items.length > 0 ? (
                <div className="px-6 md:px-8 pb-4 space-y-1.5">
                  {meal.items.map((item, j) => (
                    <div key={item._id || j}
                      className="flex flex-col sm:flex-row sm:items-center justify-between py-2 px-3.5 rounded-xl bg-white/60 border border-line">
                      <span className="text-xs font-semibold text-ink-950">{item.name}</span>
                      <div className="flex items-center gap-4 mt-1 sm:mt-0 font-mono text-xs">
                        <span className="font-bold text-ink-950">{item.calories} kcal</span>
                        <div className="flex items-center gap-2 text-[11px] text-ink-500">
                          <span>P: {item.protein}g</span>
                          <span>·</span>
                          <span>C: {item.carbs}g</span>
                          <span>·</span>
                          <span>F: {item.fat}g</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="px-6 md:px-8 pb-4">
                  <p className="text-xs text-ink-500 font-medium">No food logged for {meal.name} yet.{' '}
                    <button 
                      onClick={() => { setActiveMealIndex(index); setModalOpen(true) }}
                      className="font-bold text-ink-950 underline hover:opacity-75 transition-opacity cursor-pointer"
                    >
                      + Add food item
                    </button>
                  </p>
                </div>
              )}
            </div>
          )
        })}
      </Card>

      {/* ── Add Food Modal ── */}
      <Modal 
        isOpen={modalOpen} 
        onClose={() => setModalOpen(false)}
        title={`Log Food — ${activeMealIndex !== null ? meals[activeMealIndex]?.name : 'Meal'}`}
      >
        <form onSubmit={handleAddFood} className="space-y-4">
          <Input 
            label="Food Description"
            placeholder="e.g. Grilled Chicken Breast (200g)"
            value={foodName}
            onChange={e => setFoodName(e.target.value)}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <Input 
              label="Calories (kcal)"
              type="number"
              placeholder="320"
              value={calories}
              onChange={e => setCalories(e.target.value)}
              required
            />
            <Input 
              label="Protein (g)"
              type="number"
              placeholder="45"
              value={protein}
              onChange={e => setProtein(e.target.value)}
            />
            <Input 
              label="Carbohydrates (g)"
              type="number"
              placeholder="0"
              value={carbs}
              onChange={e => setCarbs(e.target.value)}
            />
            <Input 
              label="Fats (g)"
              type="number"
              placeholder="8"
              value={fat}
              onChange={e => setFat(e.target.value)}
            />
          </div>

          <div className="pt-3 flex justify-end gap-3 border-t border-line">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" loading={addingFood} disabled={addingFood}>
              {addingFood ? 'Logging...' : 'Confirm Food Item'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

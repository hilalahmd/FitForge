import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Utensils, ChevronLeft, ChevronRight, Droplet, Edit2, CheckCircle2, Salad, ArrowRight, Trash2, AlertCircle } from 'lucide-react'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import Skeleton, { SkeletonCard } from '../../../shared/components/Skeleton'
import { Input } from '../../../shared/components/Input'
import { LabelBox } from '../../../shared/components/EditorialPrimitives'
import { useAuth } from '../../../shared/context/AuthContext'
import { useToast } from '../../../shared/context/ToastContext'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { getDailyLog, addMealItem, removeMealItem, updateWaterIntake, updateWaterGoal, logTotals } from '../services/nutrition.service'
import { todayFor, addDays, formatDay } from '../utils/localDay'
import { resolveTargets, TARGET_SOURCE_LABEL } from '../utils/nutritionTargets'

const MEAL_SLOTS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks']

// ─── Animated Counter ────────────────────────────────────────────────────────
function AnimatedNumber({ target, duration = 1200 }) {
  const [current, setCurrent] = useState(0)
  useEffect(() => {
    if (!target) return undefined
    let raf
    const start = performance.now()
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1)
      setCurrent(Math.round(target * (1 - Math.pow(1 - progress, 3))))
      if (progress < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])
  return <>{(target ? current : 0).toLocaleString()}</>
}

// ─── Macro Progress Bar (Monochrome Greyscale Ramp) ──────────────────────────
function MacroBar({ label, current, target, color = 'var(--ink-950)', delay = 0 }) {
  const pct = target > 0 ? Math.min((current / target) * 100, 100) : 0
  const [animated, setAnimated] = useState(false)
  useEffect(() => { const t = setTimeout(() => setAnimated(true), delay); return () => clearTimeout(t) }, [delay])
  return (
    <div>
      <div className="flex justify-between items-center mb-1.5">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: color }} aria-hidden="true" />
          <span className="text-xs font-bold text-ink-950 uppercase tracking-wider">{label}</span>
        </div>
        <div className="flex items-center gap-1.5 font-mono">
          <span className="text-xs font-bold text-ink-950">{current}g</span>
          {target > 0 ? (
            <>
              <span className="text-xs text-ink-500">/ {target}g</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md ml-1 bg-black/5 text-ink-950">
                {Math.round(pct)}%
              </span>
            </>
          ) : (
            <span className="text-[10px] text-ink-500">no target</span>
          )}
        </div>
      </div>
      <div className="h-2 rounded-full overflow-hidden bg-black/10"
        role="progressbar" aria-valuenow={current} aria-valuemin={0} aria-valuemax={target || undefined} aria-label={`${label} progress`}>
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
function WaterSection({ intake, goal, onSetIntake, onSetGoal, disabled }) {
  const [isEditingGoal, setIsEditingGoal] = useState(false)
  const [tempGoal, setTempGoal] = useState(String(goal))
  const [customAmount, setCustomAmount] = useState('')
  const [goalError, setGoalError] = useState('')

  const percentage = goal > 0 ? Math.min((intake / goal) * 100, 100) : 0
  const goalReached = goal > 0 && intake >= goal
  const fillY = 240 - (percentage / 100) * 240

  const addWater = (amount) => onSetIntake(Math.min(10000, intake + amount))

  const handleAddCustom = () => {
    const amount = parseInt(customAmount, 10)
    if (!isNaN(amount) && amount > 0) { addWater(amount); setCustomAmount('') }
  }

  const startEditGoal = () => { setTempGoal(String(goal)); setGoalError(''); setIsEditingGoal(true) }

  const saveGoal = async () => {
    const newGoal = parseInt(tempGoal, 10)
    if (isNaN(newGoal) || newGoal < 500 || newGoal > 10000) {
      setGoalError('Enter a goal between 500 and 10,000 ml.')
      return
    }
    const ok = await onSetGoal(newGoal)
    if (ok) setIsEditingGoal(false)
  }

  return (
    <Card variant="glass-l2" className="p-6 md:p-8 relative overflow-hidden">
      {/* Background wave animation in subtle neutral */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden opacity-20" aria-hidden="true">
        <svg viewBox="0 0 100 240" className="absolute bottom-0 left-0 w-full h-full" preserveAspectRatio="none">
          <g style={{ transform: `translateY(${fillY}px)`, transition: 'transform 1.2s cubic-bezier(0.34,1.56,0.64,1)' }}>
            <path d="M -20 8 Q 15 -6, 50 8 T 120 8 L 120 260 L -20 260 Z" fill="var(--ink-950)">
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
              <Droplet size={14} className="text-ink-950" aria-hidden="true" />
              <span className="text-[10px] font-bold text-ink-500 uppercase tracking-widest font-mono">HYDRATION TRACKER</span>
            </div>
            <h2 className="text-2xl font-black text-ink-950 font-syne uppercase tracking-tight">Water Intake</h2>
          </div>
          {goalReached ? (
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-pill bg-status-success/10 text-status-success border border-status-success/30">
              <CheckCircle2 size={13} aria-hidden="true" /> Target Met!
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-pill bg-ink-950 text-white font-mono">
              {Math.round(percentage)}% LOGGED
            </span>
          )}
        </div>

        <div className="flex flex-col md:flex-row gap-8 items-start">
          {/* Water bottle visualization */}
          <div className="flex flex-col items-center gap-2 shrink-0">
            <div className="relative w-16 h-32" role="img" aria-label={`Water ${Math.round(percentage)}% of goal`}>
              <svg viewBox="0 0 60 100" className="w-full h-full" aria-hidden="true">
                <path d="M22 5 L22 12 Q10 16 10 28 L10 88 Q10 95 20 95 L40 95 Q50 95 50 88 L50 28 Q50 16 38 12 L38 5 Z"
                  fill="none" stroke="rgba(11,11,12,0.2)" strokeWidth="2" />
                <clipPath id="bottleClip">
                  <path d="M22 5 L22 12 Q10 16 10 28 L10 88 Q10 95 20 95 L40 95 Q50 95 50 88 L50 28 Q50 16 38 12 L38 5 Z" />
                </clipPath>
                <g clipPath="url(#bottleClip)" style={{ transform: `translateY(${100 - percentage}%)`, transition: 'transform 1.2s cubic-bezier(0.34,1.56,0.64,1)' }}>
                  <rect x="0" y="0" width="60" height="110" fill="var(--ink-950)" />
                </g>
                <rect x="23" y="2" width="14" height="6" rx="2" fill="var(--ink-950)" />
              </svg>
            </div>
            <div className="text-center font-mono">
              <p className="text-2xl font-black font-syne text-ink-950"><AnimatedNumber target={intake} duration={800} /></p>
              <p className="text-[10px] text-ink-500 font-bold uppercase tracking-widest">ml consumed</p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex-1 w-full space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-700">
              {isEditingGoal ? (
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="water-goal" className="sr-only">Daily water goal in ml</label>
                  <input id="water-goal" type="number" min={500} max={10000} step={50} value={tempGoal}
                    onChange={e => { setTempGoal(e.target.value); setGoalError('') }}
                    className="w-24 px-3 py-1.5 rounded-lg text-xs font-bold text-ink-950 bg-white border border-line focus:outline-none" autoFocus />
                  <Button size="sm" variant="primary" onClick={saveGoal}>Save</Button>
                  <button type="button" onClick={() => setIsEditingGoal(false)} className="text-xs text-ink-500 hover:text-ink-950">Cancel</button>
                  {goalError && <span className="w-full text-[11px] font-semibold text-status-danger" role="alert">{goalError}</span>}
                </div>
              ) : (
                <>
                  <span>Daily Target: <span className="text-ink-950 font-bold font-mono">{goal.toLocaleString()} ml</span></span>
                  <button type="button" onClick={startEditGoal} disabled={disabled} aria-label="Edit daily water goal"
                    className="p-1 text-ink-500 hover:text-ink-950 disabled:opacity-40"><Edit2 size={12} aria-hidden="true" /></button>
                  {!goalReached && <span className="text-ink-500 text-xs ml-auto font-mono">{Math.max(goal - intake, 0).toLocaleString()} ml remaining</span>}
                </>
              )}
            </div>

            <div className="h-2 rounded-full overflow-hidden bg-black/10" aria-hidden="true">
              <div className="h-full rounded-full transition-all duration-1000 ease-out bg-ink-950"
                style={{ width: `${percentage}%` }} />
            </div>

            <div>
              <p className="text-[10px] font-bold text-ink-500 uppercase tracking-widest mb-2 font-mono">QUICK LOG INCREMENTS</p>
              <div className="flex flex-wrap gap-2">
                {[100, 250, 500, 750].map(amount => (
                  <button
                    key={amount}
                    type="button"
                    disabled={disabled}
                    onClick={() => addWater(amount)}
                    className="px-4 py-2 rounded-pill text-xs font-bold text-ink-700 hover:text-ink-950 bg-white/70 hover:bg-white border border-line shadow-sm transition-all cursor-pointer font-mono disabled:opacity-40"
                  >
                    +{amount}ml
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <label htmlFor="water-custom" className="sr-only">Custom amount in ml</label>
              <input
                id="water-custom"
                type="number"
                min={1}
                placeholder="Custom ml"
                value={customAmount}
                disabled={disabled}
                onChange={e => setCustomAmount(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAddCustom()}
                className="w-28 px-4 py-2 rounded-pill text-xs text-ink-950 bg-white border border-line focus:outline-none font-mono"
              />
              <Button size="sm" variant="primary" onClick={handleAddCustom} disabled={!customAmount || disabled}>
                <Plus size={13} aria-hidden="true" /> Add
              </Button>
              <button
                type="button"
                disabled={disabled || intake === 0}
                onClick={() => onSetIntake(0)}
                className="ml-auto text-[10px] font-bold text-ink-500 hover:text-ink-950 uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-40"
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

const emptyForm = { name: '', calories: '', protein: '', carbs: '', fat: '' }

export default function NutritionTrackerPage() {
  const { user } = useAuth()
  const toast = useToast()
  const today = todayFor(user)
  const [date, setDate] = useState(today)

  const [log, setLog] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [plan, setPlan] = useState(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [activeMealIndex, setActiveMealIndex] = useState(null)
  const [addingFood, setAddingFood] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [removingId, setRemovingId] = useState(null)

  // Coach plan (for targets and the banner) does not change with the day.
  useEffect(() => {
    let cancelled = false
    apiClient.get('/workouts/my-plan')
      .then(({ data }) => { if (!cancelled) setPlan(data.plan ? { ...data.plan, hasDiets: (data.diets || []).length > 0 } : null) })
      .catch(() => { /* targets fall back to the profile; the log itself still loads */ })
    return () => { cancelled = true }
  }, [])

  const applyLog = useCallback((next) => { setLog(next); setLoadError(''); setLoading(false) }, [])
  const applyLogError = useCallback((err) => {
    setLoadError(errorMessage(err, 'Could not load your nutrition log.'))
    setLoading(false)
  }, [])
  const loadLog = useCallback((day) => getDailyLog(day).then(applyLog, applyLogError), [applyLog, applyLogError])

  useEffect(() => {
    let alive = true
    getDailyLog(date).then(
      (next) => { if (alive) applyLog(next) },
      (err) => { if (alive) applyLogError(err) }
    )
    return () => { alive = false }
  }, [date, applyLog, applyLogError])

  const changeDate = (next) => { setLoading(true); setLoadError(''); setDate(next) }
  const retry = () => { setLoading(true); setLoadError(''); loadLog(date) }

  const meals = log?.meals?.length ? log.meals : MEAL_SLOTS.map(name => ({ name, items: [] }))
  const totals = logTotals(log)
  const targets = resolveTargets(user, plan)
  const waterIntake = log?.waterIntake || 0
  const waterGoal = log?.waterGoal || 3000

  const tomorrow = addDays(today, 1)
  const canGoNext = date < tomorrow
  const displayDate = date === today ? `Today, ${formatDay(date, { month: 'long', day: 'numeric' })}` : formatDay(date, { weekday: 'long', month: 'long', day: 'numeric' })

  const R = 84
  const CIRC = 2 * Math.PI * R
  const progressRatio = targets.calories > 0 ? Math.min(totals.calories / targets.calories, 1) : 0
  const dashOffset = CIRC * (1 - progressRatio)
  const calPct = Math.round(progressRatio * 100)
  const remainingCal = Math.max(targets.calories - totals.calories, 0)

  const openAddModal = (index) => { setActiveMealIndex(index); setForm(emptyForm); setFormError(''); setModalOpen(true) }

  const handleAddFood = async (e) => {
    e.preventDefault()
    if (activeMealIndex === null) return
    const item = {
      name: form.name.trim(),
      calories: Number(form.calories) || 0,
      protein: Number(form.protein) || 0,
      carbs: Number(form.carbs) || 0,
      fat: Number(form.fat) || 0
    }
    if (!item.name) { setFormError('Enter a name for the food.'); return }
    if (item.calories < 0 || item.calories > 5000 || item.protein < 0 || item.protein > 500 || item.carbs < 0 || item.carbs > 1000 || item.fat < 0 || item.fat > 500) {
      setFormError('Check the numbers: calories up to 5000, protein and fat up to 500 g, carbs up to 1000 g.')
      return
    }
    try {
      setAddingFood(true)
      const next = await addMealItem(date, activeMealIndex, item)
      setLog(next)
      toast.success(`Logged "${item.name}" to ${meals[activeMealIndex]?.name || 'your log'}.`)
      setModalOpen(false)
    } catch (err) {
      setFormError(errorMessage(err, 'Could not add that food. Please try again.'))
    } finally {
      setAddingFood(false)
    }
  }

  const handleRemoveItem = async (mealIndex, item) => {
    try {
      setRemovingId(item._id)
      const next = await removeMealItem(date, mealIndex, item._id)
      setLog(next)
      toast.success(`Removed "${item.name}".`)
    } catch (err) {
      toast.error(errorMessage(err, 'Could not remove that item.'))
    } finally {
      setRemovingId(null)
    }
  }

  const setWater = async (amount) => {
    const previous = log
    setLog(prev => ({ ...(prev || {}), waterIntake: amount }))
    try {
      setLog(await updateWaterIntake(date, amount))
    } catch (err) {
      setLog(previous)
      toast.error(errorMessage(err, 'Could not save your water intake.'))
    }
  }

  const setGoal = async (goal) => {
    try {
      setLog(await updateWaterGoal(date, goal))
      return true
    } catch (err) {
      toast.error(errorMessage(err, 'Could not save your water goal.'))
      return false
    }
  }

  return (
    <div className="relative max-w-5xl mx-auto min-h-[500px] space-y-6 pt-4 md:pt-6 font-editorial text-ink-950 pb-20">

      {/* ── Header ── */}
      <Card variant="glass-l2" className="p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-widest text-ink-500 font-mono">NUTRITION LOG</span>
            <LabelBox text="DAILY TRACKING" />
          </div>
          <h1 className="text-3xl md:text-4xl font-black text-ink-950 font-syne uppercase tracking-tight leading-none">
            Nutrition Tracker
          </h1>
          <p className="text-xs text-ink-500 mt-1 font-medium">Log what you eat and drink each day.</p>
        </div>

        {/* Date Selector */}
        <div className="flex items-center gap-1 self-start sm:self-auto rounded-pill p-1 bg-white/70 border border-line shadow-sm">
          <button
            type="button"
            onClick={() => changeDate(addDays(date, -1))}
            aria-label="Previous day"
            className="w-8 h-8 flex items-center justify-center rounded-pill text-ink-500 hover:text-ink-950 hover:bg-black/5 transition-all cursor-pointer"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <span className="text-xs font-bold text-ink-950 min-w-[150px] text-center px-2 font-mono" aria-live="polite">
            {displayDate}
          </span>
          <button
            type="button"
            onClick={() => changeDate(addDays(date, 1))}
            disabled={!canGoNext}
            aria-label="Next day"
            className="w-8 h-8 flex items-center justify-center rounded-pill text-ink-500 hover:text-ink-950 hover:bg-black/5 transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </Card>

      {/* ── Coach Plan Banner ── */}
      {plan && plan.type !== 'custom' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-zinc-50 border border-zinc-200 rounded-2xl shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-black text-white flex items-center justify-center shrink-0" aria-hidden="true">
              <Salad size={18} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-pill font-mono">
                  Coach plan active
                </span>
                <span className="text-xs font-black text-black font-syne">{plan.title}</span>
              </div>
              <p className="text-[11px] text-zinc-500 font-medium mt-0.5">
                {targets.source === 'coach'
                  ? `Your coach set your daily target${targets.calories ? ` (${targets.calories} kcal)` : ''}.`
                  : 'Your coach has not set calorie targets on this plan.'}
              </p>
            </div>
          </div>

          {plan.hasDiets && (
            <Link
              to="/dashboard/plans?tab=diet"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-black hover:text-white border border-zinc-200 text-xs font-bold text-black rounded-xl transition-all shadow-2xs self-start sm:self-auto shrink-0"
            >
              <span>View meal plan</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          )}
        </div>
      )}

      {loading ? (
        <div className="space-y-6" aria-busy="true" aria-label="Loading nutrition log">
          <Skeleton className="h-64 w-full rounded-3xl" />
          <SkeletonCard lines={4} />
          <SkeletonCard lines={6} />
        </div>
      ) : loadError ? (
        <Card variant="glass-l2" className="p-8 text-center space-y-4" role="alert">
          <AlertCircle size={28} className="mx-auto text-status-danger" aria-hidden="true" />
          <p className="text-sm font-semibold text-ink-950">{loadError}</p>
          <Button variant="primary" onClick={retry}>Retry</Button>
        </Card>
      ) : (
        <>
          {/* ── Calorie Ring + Macros (Greyscale Ramp) ── */}
          <Card variant="glass-l2" className="p-6 md:p-8">
            <div className="flex flex-col lg:flex-row gap-8 items-center">

              <div className="shrink-0 flex flex-col items-center gap-3">
                <div className="relative w-44 h-44">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 192 192" role="img"
                    aria-label={targets.calories ? `Calories: ${totals.calories} of ${targets.calories}` : `Calories: ${totals.calories}`}>
                    <circle cx="96" cy="96" r={R} strokeWidth="12" fill="none" stroke="rgba(11,11,12,0.08)" />
                    <circle cx="96" cy="96" r={R} strokeWidth="12" fill="none" stroke="var(--ink-950)"
                      strokeDasharray={CIRC} strokeDashoffset={dashOffset} strokeLinecap="round"
                      style={{ transition: 'stroke-dashoffset 1.4s cubic-bezier(0.22,1,0.36,1)' }} />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center font-mono">
                    <span className="text-3xl font-black text-ink-950 leading-none font-syne">
                      <AnimatedNumber target={totals.calories} duration={1200} />
                    </span>
                    <span className="text-[10px] text-ink-500 font-bold uppercase tracking-widest mt-1">kcal consumed</span>
                    {targets.calories > 0 && (
                      <span className="text-xs font-bold mt-1 px-2.5 py-0.5 rounded-pill bg-ink-950 text-white">
                        {calPct}%
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-center font-mono">
                  {targets.calories > 0 ? (
                    <>
                      <p className="text-xl font-black font-syne text-ink-950">{remainingCal.toLocaleString()}</p>
                      <p className="text-[10px] text-ink-500 uppercase tracking-widest font-bold">kcal remaining of {targets.calories.toLocaleString()}</p>
                    </>
                  ) : (
                    <Link to="/dashboard/profile" className="text-[11px] font-bold text-ink-950 underline">
                      Add your body metrics to get a target
                    </Link>
                  )}
                  <p className="text-[10px] text-ink-500 mt-1">{TARGET_SOURCE_LABEL[targets.source]}</p>
                </div>
              </div>

              <div className="flex-1 w-full space-y-4">
                <div className="grid grid-cols-3 gap-3 mb-4">
                  <MacroPill label="Protein" value={totals.protein} />
                  <MacroPill label="Carbs" value={totals.carbs} />
                  <MacroPill label="Fat" value={totals.fat} />
                </div>

                <MacroBar label="Protein" current={totals.protein} target={targets.protein} color="var(--ink-950)" delay={100} />
                <MacroBar label="Carbohydrates" current={totals.carbs} target={targets.carbs} color="var(--ink-500)" delay={200} />
                <MacroBar label="Fat" current={totals.fat} target={targets.fat} color="var(--ink-300)" delay={300} />
              </div>
            </div>
          </Card>

          {/* ── Water Section ── */}
          <WaterSection
            key={date}
            intake={waterIntake}
            goal={waterGoal}
            onSetIntake={setWater}
            onSetGoal={setGoal}
          />

          {/* ── Meals ── */}
          <Card variant="glass-l2" className="p-0 overflow-hidden">
            <div className="px-6 md:px-8 py-5 flex items-center justify-between border-b border-line">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-ink-950 text-white shadow-sm" aria-hidden="true">
                  <Utensils size={15} />
                </div>
                <div>
                  <h2 className="text-base font-bold font-syne uppercase text-ink-950">Meals</h2>
                  <p className="text-[10px] text-ink-500 font-bold uppercase tracking-widest font-mono">
                    {meals.reduce((s, m) => s + (m.items?.length || 0), 0)} logged entries
                  </p>
                </div>
              </div>
            </div>

            {meals.map((meal, index) => {
              const items = meal.items || []
              const mealCalories = items.reduce((s, item) => s + (Number(item.calories) || 0), 0)
              const mealProtein = items.reduce((s, item) => s + (Number(item.protein) || 0), 0)

              return (
                <div key={meal.name} className="border-b border-line last:border-0">
                  <div className="flex justify-between items-center px-6 md:px-8 py-4 hover:bg-black/[0.02] transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-1 h-6 rounded-full bg-ink-950" aria-hidden="true" />
                      <div>
                        <h3 className="font-bold text-sm uppercase text-ink-950">{meal.name}</h3>
                        {mealCalories > 0 && (
                          <p className="text-xs text-ink-500 font-mono mt-0.5">{Math.round(mealProtein)}g protein · {Math.round(mealCalories)} kcal</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {mealCalories > 0 && (
                        <span className="text-xs font-bold font-mono px-3 py-1 rounded-pill bg-ink-950 text-white">
                          {Math.round(mealCalories)} kcal
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => openAddModal(index)}
                        aria-label={`Add food to ${meal.name}`}
                        className="w-8 h-8 rounded-full flex items-center justify-center bg-white border border-line text-ink-950 hover:bg-ink-950 hover:text-white transition-all shadow-sm cursor-pointer"
                      >
                        <Plus size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {items.length > 0 ? (
                    <ul className="px-6 md:px-8 pb-4 space-y-1.5">
                      {items.map((item, j) => (
                        <li key={item._id || j}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 px-3.5 rounded-xl bg-white/60 border border-line">
                          <span className="text-xs font-semibold text-ink-950">{item.name}</span>
                          <div className="flex items-center gap-4 font-mono text-xs">
                            <span className="font-bold text-ink-950">{item.calories} kcal</span>
                            <div className="flex items-center gap-2 text-[11px] text-ink-500">
                              <span>P: {item.protein}g</span>
                              <span aria-hidden="true">·</span>
                              <span>C: {item.carbs}g</span>
                              <span aria-hidden="true">·</span>
                              <span>F: {item.fat}g</span>
                            </div>
                            {item._id && (
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(index, item)}
                                disabled={removingId === item._id}
                                aria-label={`Remove ${item.name} from ${meal.name}`}
                                className="p-1.5 rounded-lg text-ink-500 hover:text-status-danger hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-40"
                              >
                                <Trash2 size={13} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="px-6 md:px-8 pb-4">
                      <p className="text-xs text-ink-500 font-medium">No food logged for {meal.name} yet.{' '}
                        <button
                          type="button"
                          onClick={() => openAddModal(index)}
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
        </>
      )}

      {/* ── Add Food Modal ── */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Log Food — ${activeMealIndex !== null ? meals[activeMealIndex]?.name : 'Meal'}`}
      >
        <form onSubmit={handleAddFood} className="space-y-4" noValidate>
          <Input
            label="Food"
            placeholder="e.g. Grilled chicken breast (200g)"
            value={form.name}
            maxLength={100}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <Input label="Calories (kcal)" type="number" min={0} max={5000} placeholder="0" value={form.calories}
              onChange={e => setForm(f => ({ ...f, calories: e.target.value }))} required />
            <Input label="Protein (g)" type="number" min={0} max={500} placeholder="0" value={form.protein}
              onChange={e => setForm(f => ({ ...f, protein: e.target.value }))} />
            <Input label="Carbohydrates (g)" type="number" min={0} max={1000} placeholder="0" value={form.carbs}
              onChange={e => setForm(f => ({ ...f, carbs: e.target.value }))} />
            <Input label="Fat (g)" type="number" min={0} max={500} placeholder="0" value={form.fat}
              onChange={e => setForm(f => ({ ...f, fat: e.target.value }))} />
          </div>

          {formError && <p className="text-xs font-semibold text-status-danger" role="alert">{formError}</p>}

          <div className="pt-3 flex justify-end gap-3 border-t border-line">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" loading={addingFood} disabled={addingFood}>
              {addingFood ? 'Logging...' : 'Add to log'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

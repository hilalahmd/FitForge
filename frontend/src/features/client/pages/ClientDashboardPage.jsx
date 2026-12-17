import { useState, useEffect, useCallback } from 'react'
import { Calendar as CalendarIcon, Check, ArrowRight, Salad, Dumbbell, Flame, TrendingUp, MessageSquare, ClipboardList, AlertCircle, PartyPopper } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../../shared/context/AuthContext'
import { useToast } from '../../../shared/context/ToastContext'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { getDailyLog, logTotals } from '../services/nutrition.service'
import { todayFor, addDays, weekdayIndex } from '../utils/localDay'
import { resolveTargets, TARGET_SOURCE_LABEL } from '../utils/nutritionTargets'
import Card from '../../../shared/components/Card'
import Button from '../../../shared/components/Button'
import Skeleton, { SkeletonCard } from '../../../shared/components/Skeleton'

// ─── Animated stat counter (respects prefers-reduced-motion) ───────────
function AnimatedStat({ target, duration = 900, delay = 0 }) {
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    if (!target) return undefined
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf
    const t = setTimeout(() => {
      if (reduced) { setCurrent(target); return }
      const start = performance.now()
      const tick = (now) => {
        const progress = Math.min((now - start) / duration, 1)
        setCurrent(Math.round(target * (1 - Math.pow(1 - progress, 3))))
        if (progress < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }, reduced ? 0 : delay)
    return () => { clearTimeout(t); cancelAnimationFrame(raf) }
  }, [target, duration, delay])

  return <>{target ? current : 0}</>
}

// ─── Circle Ring (Monochrome) ──────────────────────────
function AnimatedRing({ percent, size = 56, strokeWidth = 4 }) {
  const radius = (size - strokeWidth) / 2
  const circumference = radius * 2 * Math.PI
  const clampedPercent = Math.min(Math.max(percent, 0), 100)
  const offset = circumference - (clampedPercent / 100) * circumference

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }} aria-hidden="true">
      <svg className="absolute inset-0 rotate-[-90deg]" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(11,11,12,0.10)" strokeWidth={strokeWidth} />
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke="#0B0B0C" strokeWidth={strokeWidth} strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
    </div>
  )
}

function MacroRow({ label, color, value, target }) {
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0
  return (
    <div className="p-2.5 rounded-xl bg-white/70 border border-white/80 space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold uppercase tracking-wider text-[#0B0B0C] flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${color}`} aria-hidden="true" />
          {label}
        </span>
        <span className="font-mono text-[11px] font-bold text-[#0B0B0C]">
          {value}g {target > 0 && <span className="text-[#55595F] font-normal">/ {target}g</span>}
        </span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden" aria-hidden="true">
        <div className={`h-full ${color} rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

/** Consecutive days (ending today or yesterday) with at least one logged workout. */
function workoutStreak(dates, today) {
  let day = dates.has(today) ? today : addDays(today, -1)
  let streak = 0
  while (dates.has(day)) { streak++; day = addDays(day, -1) }
  return streak
}

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/** Everything the dashboard shows; each part may fail on its own. */
const fetchDashboard = (user) => Promise.allSettled([
  apiClient.get('/workouts/today'),
  getDailyLog(todayFor(user)),
  apiClient.get('/progress/workouts'),
  apiClient.get('/schedule/bookings/my')
])

export default function ClientDashboardPage() {
  const { user } = useAuth()
  const toast = useToast()
  const today = todayFor(user)

  const [loading, setLoading] = useState(true)
  const [todayData, setTodayData] = useState({ workout: null, plan: null })
  const [todayError, setTodayError] = useState('')
  const [nutritionLog, setNutritionLog] = useState(null)
  const [nutritionError, setNutritionError] = useState('')
  const [workoutDates, setWorkoutDates] = useState(null) // Set of YYYY-MM-DD, null when unavailable
  const [nextSession, setNextSession] = useState(null)
  const [togglingId, setTogglingId] = useState(null)

  const applyResults = useCallback(([todayRes, logRes, historyRes, bookingsRes]) => {
    if (todayRes.status === 'fulfilled') {
      const body = todayRes.value.data
      setTodayData({ workout: body.data || null, plan: body.plan || null })
      setTodayError('')
    } else {
      setTodayError(errorMessage(todayRes.reason, "Could not load today's workout."))
    }

    if (logRes.status === 'fulfilled') {
      setNutritionLog(logRes.value)
      setNutritionError('')
    } else {
      setNutritionError(errorMessage(logRes.reason, 'Could not load your nutrition log.'))
    }

    if (historyRes.status === 'fulfilled') {
      const list = historyRes.value.data.workouts || []
      setWorkoutDates(new Set(list.map(w => w.date).filter(Boolean)))
    } else {
      setWorkoutDates(null)
    }

    if (bookingsRes.status === 'fulfilled') {
      const now = Date.now()
      const upcoming = (bookingsRes.value.data.data || [])
        .filter(b => b.status === 'accepted' && b.slotId && new Date(b.slotId.endTime).getTime() > now)
        .sort((a, b) => new Date(a.slotId.startTime) - new Date(b.slotId.startTime))
      setNextSession(upcoming[0] || null)
    } else {
      setNextSession(null)
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    let alive = true
    fetchDashboard(user).then(results => { if (alive) applyResults(results) })
    return () => { alive = false }
  }, [user, applyResults])

  const retry = () => { setLoading(true); fetchDashboard(user).then(applyResults) }

  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour >= 5 && hour < 12) return 'Good morning'
    if (hour >= 12 && hour < 17) return 'Good afternoon'
    if (hour >= 17 && hour < 22) return 'Good evening'
    return 'Good night'
  }
  const firstName = user?.name ? user.name.split(' ')[0] : 'there'

  const { workout, plan } = todayData
  const exercises = workout?.exercises || []
  const completedCount = exercises.filter(ex => ex.isCompleted).length
  const totalCount = exercises.length
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  const toggleExercise = async (exerciseId) => {
    if (!workout?._id || togglingId) return
    try {
      setTogglingId(exerciseId)
      const { data } = await apiClient.patch('/workouts/toggle-exercise', { workoutId: workout._id, exerciseId })
      if (data.data) setTodayData(prev => ({ ...prev, workout: data.data }))
    } catch (err) {
      toast.error(errorMessage(err, 'Could not update that exercise.'))
    } finally {
      setTogglingId(null)
    }
  }

  const totals = logTotals(nutritionLog)
  const targets = resolveTargets(user, plan)
  const caloriePercent = targets.calories > 0 ? Math.round((totals.calories / targets.calories) * 100) : 0
  const caloriesRemaining = Math.max(0, targets.calories - totals.calories)

  const streakDays = workoutDates ? workoutStreak(workoutDates, today) : 0
  const todayIndex = weekdayIndex(today)
  const weekDays = DAY_LETTERS.map((letter, idx) => {
    const day = addDays(today, idx - todayIndex)
    return { letter, day, isToday: idx === todayIndex, isFuture: idx > todayIndex, trained: Boolean(workoutDates?.has(day)) }
  })
  const trainedThisWeek = weekDays.filter(d => d.trained).length

  const coachUserId = user?.assignedTrainer?.trainerUserId
  const todayFormatted = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })

  if (loading) {
    return (
      <div className="relative z-10 w-full min-h-[calc(100dvh-5rem)] font-editorial text-ink-950 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6" aria-busy="true" aria-label="Loading dashboard">
        <div className="flex justify-between items-center mb-6">
          <Skeleton className="h-6 w-48 rounded-lg" />
          <Skeleton className="h-5 w-32 rounded-lg" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">
            <Skeleton className="h-28 w-3/4 rounded-2xl" />
            <SkeletonCard lines={4} />
          </div>
          <div className="lg:col-span-5 space-y-5">
            <SkeletonCard lines={2} />
            <SkeletonCard lines={3} />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="relative z-10 w-full min-h-[calc(100dvh-5rem)] font-editorial text-ink-950">
      <div className="max-w-7xl mx-auto relative z-panels pt-4 md:pt-6 pb-24 px-4 sm:px-6 lg:px-8 overflow-x-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 relative z-panels items-start">

          {/* ── LEFT COLUMN: Greeting & today's workout ── */}
          <div className="w-full lg:col-span-7 flex flex-col space-y-6 relative z-panels">

            <div className="relative z-panels space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/75 border border-white/90 shadow-xs backdrop-blur-md">
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#0B0B0C]">
                    DASHBOARD
                  </span>
                </div>
                <span className="text-black/25" aria-hidden="true">·</span>
                <span className="text-[11px] font-bold font-mono tracking-widest uppercase text-[#55595F]">
                  {todayFormatted}
                </span>
              </div>

              <div>
                <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-black font-syne leading-none text-[#0B0B0C] tracking-tight uppercase">
                  {getGreeting()}, <span className="text-[#0B0B0C]">{firstName}!</span>
                </h1>
                <p className="mt-2 text-xs sm:text-sm font-medium text-[#55595F] flex flex-wrap items-center gap-2">
                  {workoutDates && (
                    <>
                      <span>{streakDays > 0 ? `${streakDays}-day workout streak` : 'No workout logged today or yesterday'}</span>
                      <span className="text-black/20" aria-hidden="true">|</span>
                    </>
                  )}
                  <span className="font-semibold text-[#0B0B0C]">
                    {plan ? `Plan: ${plan.title}` : 'No workout plan yet'}
                  </span>
                </p>
              </div>
            </div>

            {/* Today's Workout Card */}
            <div className="relative">
              <div className="absolute -inset-0.5 bg-gradient-to-r from-white/30 via-white/80 to-white/30 rounded-[30px] blur-xs opacity-70 pointer-events-none" aria-hidden="true" />

              <div className="relative glass-l3 p-6 sm:p-7 rounded-[28px] border border-white/90 shadow-[0_16px_40px_rgba(0,0,0,0.06)] bg-white/55 backdrop-blur-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-black/5">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-[#0B0B0C] text-white flex items-center justify-center shadow-sm shrink-0" aria-hidden="true">
                      <Dumbbell size={20} />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold font-mono uppercase tracking-widest text-[#55595F] block">
                        TODAY'S WORKOUT
                      </span>
                      <h2 className="text-lg sm:text-xl font-bold font-syne text-[#0B0B0C] uppercase tracking-tight">
                        {workout ? workout.title : plan ? 'Plan complete' : 'No plan yet'}
                      </h2>
                    </div>
                  </div>

                  {workout && totalCount > 0 && (
                    <span className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#0B0B0C] text-white">
                      {progressPercent}% Completed
                    </span>
                  )}
                </div>

                <div className="pt-5">
                  {todayError ? (
                    <div className="space-y-3" role="alert">
                      <p className="text-sm text-[#B42318] font-semibold flex items-center gap-2">
                        <AlertCircle size={16} aria-hidden="true" /> {todayError}
                      </p>
                      <Button variant="secondary" size="sm" onClick={retry}>Retry</Button>
                    </div>
                  ) : !plan ? (
                    <div className="space-y-4">
                      <p className="text-xs sm:text-sm text-[#55595F] leading-relaxed font-medium">
                        {user?.assignedTrainer
                          ? 'Your coach has not assigned a plan yet. You can still log any workout yourself.'
                          : 'You do not have a training plan. Log your own workouts, build a plan day by day, or find a coach.'}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <Link to="/dashboard/progress" className="px-4 py-2 rounded-xl text-[11px] font-bold uppercase tracking-wider bg-[#0B0B0C] text-white hover:bg-black/80 transition-colors shadow-xs">
                          Open workout log
                        </Link>
                        <Link to="/dashboard/plans" className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B0B0C] hover:opacity-75">
                          Build a plan <ArrowRight size={13} aria-hidden="true" />
                        </Link>
                        {!user?.assignedTrainer && (
                          <Link to="/trainers" className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B0B0C] hover:opacity-75">
                            Find a coach <ArrowRight size={13} aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </div>
                  ) : !workout ? (
                    <div className="space-y-4">
                      <p className="text-xs sm:text-sm text-[#55595F] leading-relaxed font-medium flex items-center gap-2">
                        <PartyPopper size={16} className="shrink-0" aria-hidden="true" />
                        Every workout day in "{plan.title}" is marked done.
                      </p>
                      <div className="flex flex-wrap items-center gap-3">
                        <Link to="/dashboard/plans" className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B0B0C] hover:opacity-75">
                          Review your plan <ArrowRight size={13} aria-hidden="true" />
                        </Link>
                        <Link to="/dashboard/progress" className="px-4 py-2 rounded-xl text-[11px] font-bold uppercase tracking-wider bg-[#0B0B0C] text-white hover:bg-black/80 transition-colors shadow-xs">
                          Open workout log
                        </Link>
                      </div>
                    </div>
                  ) : totalCount === 0 ? (
                    <p className="text-xs sm:text-sm text-[#55595F] font-medium">This day has no exercises listed.</p>
                  ) : (
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="uppercase tracking-wider text-[#55595F]">Exercise Completion</span>
                          <span className="font-mono text-[#0B0B0C]">{completedCount} / {totalCount} Done</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-black/10 overflow-hidden" aria-hidden="true">
                          <div className="h-full bg-[#0B0B0C] rounded-full transition-all duration-500 ease-out" style={{ width: `${progressPercent}%` }} />
                        </div>
                      </div>

                      <ul className="space-y-2 pt-2">
                        {exercises.map((ex) => (
                          <li key={ex._id}>
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={Boolean(ex.isCompleted)}
                              disabled={togglingId === ex._id}
                              onClick={() => toggleExercise(ex._id)}
                              className="w-full text-left flex items-center justify-between p-3.5 rounded-2xl transition-all duration-200 cursor-pointer hover:-translate-y-0.5 active:scale-[0.98] bg-white/70 hover:bg-white border border-white/80 shadow-xs disabled:opacity-60"
                            >
                              <span className="flex items-center gap-3">
                                <span className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all duration-200 shrink-0 ${
                                  ex.isCompleted ? 'bg-[#0B0B0C] text-white shadow-xs' : 'bg-white border border-black/15'
                                }`} aria-hidden="true">
                                  {ex.isCompleted && <Check size={13} strokeWidth={3} />}
                                </span>
                                <span className={`text-sm font-bold transition-all duration-200 ${ex.isCompleted ? 'line-through text-black/35' : 'text-[#0B0B0C]'}`}>
                                  {ex.name}
                                </span>
                              </span>
                              <span className="text-xs font-bold text-[#55595F] font-mono shrink-0">
                                {ex.sets}{ex.weight ? ` · ${ex.weight}` : ''}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>

                      <div className="pt-2 flex justify-end">
                        <Link
                          to="/dashboard/progress"
                          className="px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#0B0B0C] text-white hover:bg-black/80 transition-colors shadow-sm inline-flex items-center gap-2"
                        >
                          Open workout log <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Upcoming Live Session Card */}
            {nextSession && (
              <Card variant="glass-l2" className="p-5 flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4 w-full md:w-auto">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 bg-ink-950 text-white shadow-sm" aria-hidden="true">
                    <CalendarIcon size={20} />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-ink-500 block mb-0.5 font-mono">
                      NEXT LIVE SESSION
                    </span>
                    <h3 className="text-base font-bold font-syne text-ink-950 uppercase">
                      {nextSession.trainerId?.name ? `With ${nextSession.trainerId.name}` : 'Coaching session'}
                    </h3>
                    <p className="text-xs text-ink-700 font-medium mt-0.5">
                      {new Date(nextSession.slotId.startTime).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} at {new Date(nextSession.slotId.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>

                <Link
                  to={`/dashboard/video/${nextSession.slotId._id}`}
                  className="w-full md:w-auto px-6 py-2.5 rounded-full font-bold text-xs uppercase tracking-wider text-center bg-ink-950 text-white hover:bg-ink-700 shadow-md transition-all active:scale-95"
                >
                  Open session
                </Link>
              </Card>
            )}
          </div>

          {/* ── RIGHT COLUMN ── */}
          <div className="w-full lg:col-span-5 space-y-4 relative z-panels">

            {/* Shortcuts */}
            <nav aria-label="Shortcuts" className="glass-l2 p-5 rounded-[26px] border border-white/80 shadow-[0_12px_32px_rgba(0,0,0,0.05)] bg-white/55 backdrop-blur-xl">
              <span className="block mb-3.5 text-[10px] font-bold font-mono uppercase tracking-widest text-[#55595F]">
                SHORTCUTS
              </span>

              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { to: '/dashboard/progress', icon: Dumbbell, title: 'Workouts', sub: 'Workout log' },
                  { to: '/dashboard/nutrition', icon: Salad, title: 'Log Meal', sub: 'Nutrition tracker' },
                  { to: coachUserId ? `/dashboard/chat/${coachUserId}` : '/dashboard/coach', icon: MessageSquare, title: 'Coach', sub: coachUserId ? 'Message your coach' : 'Find a coach' },
                  { to: '/dashboard/plans', icon: ClipboardList, title: 'My Plan', sub: 'Workouts & meals' }
                ].map(({ to, icon: Icon, title, sub }) => (
                  <Link
                    key={title}
                    to={to}
                    className="group p-3.5 rounded-2xl bg-white/70 hover:bg-white border border-white/90 shadow-xs hover:shadow-card transition-all duration-200 flex flex-col justify-between"
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#0B0B0C] text-white flex items-center justify-center transition-transform group-hover:scale-105 mb-2.5 shadow-xs" aria-hidden="true">
                      <Icon size={16} />
                    </div>
                    <div>
                      <span className="font-bold text-xs uppercase tracking-wider text-[#0B0B0C] block">{title}</span>
                      <span className="text-[10px] text-[#55595F] font-medium">{sub}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </nav>

            {/* Today's nutrition */}
            <div className="glass-l2 p-5 rounded-[26px] border border-white/80 shadow-[0_12px_32px_rgba(0,0,0,0.05)] bg-white/55 backdrop-blur-xl space-y-4">
              {nutritionError ? (
                <div className="space-y-3" role="alert">
                  <span className="text-[10px] font-bold font-mono uppercase tracking-widest text-[#55595F] block">TODAY'S NUTRITION</span>
                  <p className="text-xs text-[#B42318] font-semibold">{nutritionError}</p>
                  <Button variant="secondary" size="sm" onClick={retry}>Retry</Button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold font-mono uppercase tracking-widest text-[#55595F] block">
                        TODAY'S NUTRITION
                      </span>
                      <div className="flex items-baseline gap-1.5 mt-0.5">
                        <span className="text-2xl sm:text-3xl font-black font-syne text-[#0B0B0C] leading-none">
                          <AnimatedStat target={totals.calories} duration={1200} />
                        </span>
                        <span className="text-xs font-semibold text-[#55595F] font-mono">
                          {targets.calories > 0 ? `/ ${targets.calories} kcal` : 'kcal'}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#55595F] bg-black/5 px-2 py-0.5 rounded-full inline-block mt-1">
                        {targets.calories > 0
                          ? (caloriesRemaining > 0 ? `${caloriesRemaining} kcal remaining` : 'Target reached')
                          : TARGET_SOURCE_LABEL.none}
                      </span>
                      {targets.calories > 0 && (
                        <span className="block text-[11px] text-[#55595F] mt-1">{TARGET_SOURCE_LABEL[targets.source]}</span>
                      )}
                    </div>

                    {targets.calories > 0 && (
                      <div className="relative flex items-center justify-center shrink-0">
                        <AnimatedRing percent={caloriePercent} size={56} strokeWidth={4.5} />
                        <div className="absolute text-[10px] font-black font-mono text-[#0B0B0C]">
                          {caloriePercent}%
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <MacroRow label="Protein" color="bg-blue-600" value={totals.protein} target={targets.protein} />
                    <MacroRow label="Carbohydrates" color="bg-amber-500" value={totals.carbs} target={targets.carbs} />
                    <MacroRow label="Fats" color="bg-emerald-600" value={totals.fat} target={targets.fat} />
                  </div>

                  <div className="pt-1 flex items-center justify-between text-[11px]">
                    <Link to="/dashboard/food-ai" className="font-bold text-[#0B0B0C] hover:underline flex items-center gap-1">
                      + Scan a meal <ArrowRight size={11} aria-hidden="true" />
                    </Link>
                    <Link to="/dashboard/nutrition" className="text-[#55595F] hover:text-[#0B0B0C] font-medium">
                      Full log →
                    </Link>
                  </div>
                </>
              )}
            </div>

            {/* Workout consistency (from the workout log) */}
            {workoutDates && (
              <div className="bg-[#0B0B0C] text-white rounded-[26px] p-5 shadow-[0_16px_40px_rgba(0,0,0,0.25)] border border-white/10 relative overflow-hidden">
                <div className="absolute -top-12 -right-12 w-32 h-32 bg-amber-500/15 rounded-full blur-2xl pointer-events-none" aria-hidden="true" />

                <div className="flex items-center justify-between mb-4 relative z-10">
                  <div>
                    <span className="text-[10px] font-bold font-mono uppercase tracking-widest text-white/50 block">
                      WORKOUT STREAK
                    </span>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="text-3xl font-black font-syne text-white leading-none">
                        <AnimatedStat target={streakDays} duration={1200} delay={200} />
                      </span>
                      <span className="text-xs font-bold uppercase tracking-wider text-white/70">
                        {streakDays === 1 ? 'Day' : 'Days'} in a row
                      </span>
                    </div>
                  </div>

                  <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center text-amber-400 shrink-0" aria-hidden="true">
                    <Flame size={20} />
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10 relative z-10">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[9px] font-bold uppercase tracking-widest text-white/50">This week</span>
                    <span className="text-[9px] font-mono text-white/70 font-bold uppercase tracking-wider">
                      {trainedThisWeek} {trainedThisWeek === 1 ? 'workout day' : 'workout days'}
                    </span>
                  </div>
                  <ul className="grid grid-cols-7 gap-1.5 text-center">
                    {weekDays.map((d) => (
                      <li key={d.day} className="flex flex-col items-center gap-1">
                        <div
                          className={`w-full h-7 rounded-lg flex items-center justify-center text-[10px] font-bold font-mono transition-all ${
                            d.trained
                              ? 'bg-amber-400 text-black'
                              : d.isFuture
                                ? 'bg-white/5 text-white/30 border border-white/5'
                                : 'bg-white/10 text-white/50'
                          } ${d.isToday ? 'ring-2 ring-white/70' : ''}`}
                          role="img"
                          aria-label={`${d.day}${d.isToday ? ' (today)' : ''}: ${d.trained ? 'workout logged' : d.isFuture ? 'upcoming' : 'no workout logged'}`}
                        >
                          <span aria-hidden="true">{d.trained ? '✓' : '·'}</span>
                        </div>
                        <span className={`text-[9px] font-mono ${d.isToday ? 'text-amber-400 font-bold' : 'text-white/40'}`} aria-hidden="true">
                          {d.letter}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link to="/dashboard/progress" className="relative z-10 mt-4 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/80 hover:text-white">
                  <TrendingUp size={12} aria-hidden="true" /> See progress
                </Link>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  )
}

import { useState, useEffect, useRef } from 'react'
import { Calendar as CalendarIcon, Check, ArrowRight, Salad, Dumbbell, Flame, TrendingUp, MessageSquare } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../../shared/context/AuthContext'
import { getDailyLog } from '../services/nutrition.service'
import API from '../../../shared/utils/api'
import { calculateDynamicTargets } from '../../../shared/utils/nutritionCalculator'
import Card from '../../../shared/components/Card'
import { LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'

// ─── Animated stat counter (respects prefers-reduced-motion) ───────────
function AnimatedStat({ target, duration = 900, delay = 0 }) {
  const [current, setCurrent] = useState(0)
  const rafRef = useRef(null)

  useEffect(() => {
    const prefersReducedMotion = typeof window !== 'undefined' && 
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReducedMotion) {
      setCurrent(target || 0)
      return
    }

    const t = setTimeout(() => {
      if (!target || target === 0) { setCurrent(0); return }
      const start = performance.now()
      const tick = (now) => {
        const progress = Math.min((now - start) / duration, 1)
        const eased = 1 - Math.pow(1 - progress, 3)
        setCurrent(Math.round(target * eased))
        if (progress < 1) rafRef.current = requestAnimationFrame(tick)
      }
      rafRef.current = requestAnimationFrame(tick)
    }, delay)
    return () => { clearTimeout(t); cancelAnimationFrame(rafRef.current) }
  }, [target, duration, delay])
  
  return <>{current}</>
}

// ─── Animated Circle Ring (Monochrome Chrome) ──────────────────────────
function AnimatedRing({ percent, size = 56, strokeWidth = 4 }) {
  const [currentPercent, setCurrentPercent] = useState(0)
  
  useEffect(() => {
    const prefersReducedMotion = typeof window !== 'undefined' && 
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReducedMotion) {
      setCurrentPercent(percent)
      return
    }

    const t = setTimeout(() => setCurrentPercent(percent), 300)
    return () => clearTimeout(t)
  }, [percent])

  const radius = (size - strokeWidth) / 2
  const circumference = radius * 2 * Math.PI
  const clampedPercent = Math.min(Math.max(currentPercent, 0), 100)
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

export default function ClientDashboardPage() {
  const { user } = useAuth()

  // Real Nutrition & Streak States
  const [todaysNutrition, setTodaysNutrition] = useState({
    calories: 0, protein: 0, carbs: 0, fat: 0, 
    targetCalories: 2500, targetProtein: 150, targetCarbs: 250, targetFat: 70
  })
  const [streakDays, setStreakDays] = useState(0)
  const [nextSession, setNextSession] = useState(null)
  
  const [todaysWorkout, setTodaysWorkout] = useState([]) 
  const [workoutTitle, setWorkoutTitle] = useState('Rest Day') 
  const [workoutId, setWorkoutId] = useState(null)

  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour >= 5 && hour < 12) return 'Good morning'
    if (hour >= 12 && hour < 17) return 'Good afternoon'
    if (hour >= 17 && hour < 22) return 'Good evening'
    return 'Good night'
  }

  const greeting = getGreeting()
  const firstName = user?.name ? user.name.split(' ')[0] : 'Athlete'

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const todayStr = new Date().toLocaleDateString('en-CA')
        
        const [workoutRes, nutritionRes] = await Promise.all([
          fetch(`${API}/workouts/today`, { credentials: 'include' }).then(res => res.json()),
          getDailyLog(todayStr)
        ])

        if (workoutRes.success && workoutRes.data) {
          setTodaysWorkout(workoutRes.data.exercises || [])
          setWorkoutTitle(workoutRes.data.title || 'Rest Day')
          setWorkoutId(workoutRes.data._id)
        }

        let baseCals = 0, basePro = 0, baseCrb = 0, baseFat = 0
        let dynamicTargets = calculateDynamicTargets(user)

        if (workoutRes.success && workoutRes.plan && workoutRes.plan.nutritionTargets) {
          const pt = workoutRes.plan.nutritionTargets
          if (pt.calories) dynamicTargets.targetCalories = pt.calories
          if (pt.protein) dynamicTargets.targetProtein = pt.protein
          if (pt.carbs) dynamicTargets.targetCarbs = pt.carbs
          if (pt.fat) dynamicTargets.targetFat = pt.fat
        }

        let targetCals = dynamicTargets.targetCalories
        let targetPro = dynamicTargets.targetProtein
        let targetCrb = dynamicTargets.targetCarbs
        let targetFat = dynamicTargets.targetFat

        if (nutritionRes.success && nutritionRes.log) {
          const meals = nutritionRes.log.meals || []
          baseCals = meals.reduce((sum, m) => sum + m.items.reduce((s, item) => s + (item.calories || 0), 0), 0)
          basePro = meals.reduce((sum, m) => sum + m.items.reduce((s, item) => s + (item.protein || 0), 0), 0)
          baseCrb = meals.reduce((sum, m) => sum + m.items.reduce((s, item) => s + (item.carbs || 0), 0), 0)
          baseFat = meals.reduce((sum, m) => sum + m.items.reduce((s, item) => s + (item.fat || 0), 0), 0)
        }

        if (workoutRes.success && workoutRes.diet && workoutRes.diet.meals) {
          workoutRes.diet.meals.forEach(m => {
            if (m.isCompleted) {
              baseCals += m.calories || 0
              basePro += m.protein || 0
              baseCrb += m.carbs || 0
              baseFat += m.fat || 0
            }
          })
        }

        try {
          const bookingsRes = await fetch(`${API}/schedule/bookings/my`, { credentials: 'include' })
          const bookingsData = await bookingsRes.json()
          
          if (bookingsData.success && bookingsData.data.length > 0) {
            const now = new Date()
            const upcoming = bookingsData.data
              .filter(b => b.status === 'accepted' && new Date(b.slotId.startTime) > now)
              .sort((a, b) => new Date(a.slotId.startTime) - new Date(b.slotId.startTime))
              
            if (upcoming.length > 0) {
              setNextSession(upcoming[0])
            }
          }
        } catch (err) {
          console.error("Failed to fetch bookings:", err)
        }

        setTodaysNutrition({
          calories: baseCals,
          protein: basePro,
          carbs: baseCrb,
          fat: baseFat,
          targetCalories: targetCals,
          targetProtein: targetPro,
          targetCarbs: targetCrb,
          targetFat: targetFat
        })

      } catch (error) {
        console.error("Failed to load dashboard data:", error)
      }
    }
    fetchDashboardData()

    if (user?.createdAt) {
      const joinDate = new Date(user.createdAt)
      const today = new Date()
      const diffTime = Math.abs(today - joinDate)
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
      setStreakDays(diffDays)
    }
  }, [user])

  const completedCount = todaysWorkout.filter(ex => ex.isCompleted).length
  const totalCount = todaysWorkout.length
  const isRestDay = totalCount === 0 || workoutTitle === 'Rest Day'
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0
  
  const toggleExercise = async (exerciseId) => {
    if (!workoutId) return

    try {
      const res = await fetch(`${API}/workouts/toggle-exercise`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ exerciseId, workoutId })
      })
      const data = await res.json()

      if (data.success) {
        setTodaysWorkout(prev => prev.map(ex => 
          ex._id === exerciseId ? { ...ex, isCompleted: !ex.isCompleted } : ex 
        ))
      }
    } catch (error) {
      console.error("Toggle failed:", error)
    }
  }

  const todayFormatted = new Date().toLocaleDateString([], {
    weekday: 'long', month: 'long', day: 'numeric'
  })

  const formatTarget = (val) => (!val || val === 0 ? '–' : val)

  return (
    <div className="relative z-10 w-full min-h-[calc(100dvh-5rem)] font-editorial text-ink-950">
      
      {/* ── 1. BACKGROUND ATHLETE PHOTOGRAPHY (z-0, underneath content, never covers nav) ── */}
      <div 
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none bg-canvas-mid" 
        aria-hidden="true"
      >
        <img 
          src="/images/hero/hero-full-bleed-athlete.jpg" 
          alt="" 
          className="w-full h-full object-cover scale-105 origin-center opacity-30 lg:opacity-40 transition-opacity duration-300 pointer-events-none motion-reduce:transition-none grayscale"
          style={{ objectPosition: '60% center' }}
        />
        <div className="absolute inset-0 bg-canvas-gradient/60 pointer-events-none" />
      </div>

      {/* ── Main Dashboard Content (z-panels = 30) ── */}
      <div className="max-w-7xl mx-auto relative z-panels pt-4 md:pt-6 pb-24 px-4 sm:px-6 lg:px-8 overflow-x-hidden">
        
        {/* Responsive Grid: Stacks on < 1024px, 7-5 split on >= 1024px */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 relative z-panels items-start">
          
          {/* ── LEFT COLUMN: Greeting, Progress & Workout ── */}
          <div className="w-full lg:col-span-7 flex flex-col space-y-6 relative z-panels">
            
            {/* Greeting: Mixed case tight heavy grotesk, letter-spacing -0.04em, line-height 0.9 */}
            <div className="relative z-panels">
              <div className="flex items-center gap-2 mb-2">
                <MetaCorner leftText="ATHLETE OVERVIEW" rightText={todayFormatted.toUpperCase()} />
              </div>
              <h1 
                className="font-black font-syne leading-[0.95] text-ink-950 tracking-[-0.03em] drop-shadow-sm"
                style={{ fontSize: 'clamp(2.5rem, 5.5vw, 4.5rem)' }}
              >
                {greeting},
                <br />
                <span className="text-ink-950 underline decoration-line decoration-4 underline-offset-4">
                  {firstName}!
                </span>
              </h1>
              <div className="mt-4 flex items-center gap-2">
                <LabelBox text="TODAY'S MISSION" />
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                  Execute with intent
                </span>
              </div>
            </div>
            
            {/* Today's Workout Card */}
            <Card variant="glass-l2" className="p-6 overflow-hidden">
              <div className="flex flex-col mb-4 gap-3 relative z-panels">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h2 className="text-xl font-bold font-syne text-ink-950 uppercase leading-none">
                    {workoutTitle}
                  </h2>
                  {!isRestDay && (
                    <span className="self-start sm:self-auto px-3 py-1 text-[11px] font-bold rounded-full uppercase tracking-wider bg-ink-950 text-white shadow-sm">
                      Today's Protocol
                    </span>
                  )}
                </div>
                
                {/* Progress Bar (Calm Recovery State on Rest Day) */}
                <div className="w-full max-w-md flex flex-col gap-1.5 relative z-panels">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-ink-700 uppercase tracking-widest">
                      {isRestDay ? 'Protocol State' : 'Completion'}
                    </span>
                    <span className="text-xs font-bold text-ink-950 font-mono">
                      {isRestDay ? 'RECOVERY & REBUILD' : `${progressPercent}%`}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full overflow-hidden bg-black/10">
                    <div 
                      className="h-full rounded-full transition-all duration-500 ease-out motion-reduce:transition-none bg-ink-950" 
                      style={{ width: isRestDay ? '100%' : `${progressPercent}%` }} 
                    />
                  </div>
                </div>
              </div>
              
              {/* Exercise List / Calm Recovery State */}
              <div className="space-y-2.5 mb-2 flex-1 relative z-panels">
                {isRestDay ? (
                  <div className="flex flex-col items-start justify-start py-4 text-left">
                    <div 
                      className="w-10 h-10 rounded-full flex items-center justify-center mb-3 bg-ink-950 text-white shadow-sm" 
                      aria-hidden="true"
                    >
                      <Check size={18} strokeWidth={3} />
                    </div>
                    <p className="text-ink-700 text-sm font-medium leading-relaxed">
                      Scheduled Rest & Active Recovery. Muscular tissue regenerates and adapts during sleep and recovery periods.
                    </p>
                    <Link 
                      to="/dashboard/plans" 
                      className="text-xs font-bold text-ink-950 underline hover:opacity-75 mt-3 transition-opacity"
                    >
                      Review upcoming cycle &rarr;
                    </Link>
                  </div>
                ) : (
                  todaysWorkout.map((ex) => (
                    <div 
                      key={ex._id} 
                      onClick={() => toggleExercise(ex._id)} 
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleExercise(ex._id) } }}
                      aria-label={`Toggle exercise ${ex.name}`}
                      className="group flex items-center justify-between p-3.5 rounded-2xl transition-all duration-200 cursor-pointer hover:-translate-y-0.5 active:scale-[0.98] bg-white/60 hover:bg-white border border-line shadow-sm"
                    >
                      <div className="flex items-center gap-3">
                        <div 
                          className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all duration-200 shrink-0 ${
                            ex.isCompleted ? 'bg-ink-950 border border-ink-950 text-white' : 'bg-white/80 border border-line'
                          }`}
                        >
                          {ex.isCompleted && <Check size={13} strokeWidth={3} />}
                        </div>
                        <span className={`text-sm font-bold transition-all duration-200 ${ex.isCompleted ? 'line-through text-ink-300' : 'text-ink-950'}`}>
                          {ex.name}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-ink-500 font-mono shrink-0">
                        {ex.sets}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </Card>
            
            {/* Upcoming Live Session Card */}
            {nextSession && (
              <Card variant="glass-l2" className="p-5 flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4 w-full md:w-auto">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 bg-ink-950 text-white shadow-sm" aria-hidden="true">
                    <CalendarIcon size={20} />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-ink-500 block mb-0.5 font-mono">
                      UPCOMING LIVE CALL
                    </span>
                    <h3 className="text-base font-bold font-syne text-ink-950 uppercase">
                      Coaching Video Studio
                    </h3>
                    <p className="text-xs text-ink-700 font-medium mt-0.5">
                      {new Date(nextSession.slotId.startTime).toLocaleDateString()} at {new Date(nextSession.slotId.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
                
                <Link 
                  to={`/dashboard/video/${nextSession.slotId._id}`} 
                  className="w-full md:w-auto px-6 py-2.5 rounded-full font-bold text-xs uppercase tracking-wider text-center bg-ink-950 text-white hover:bg-ink-700 shadow-md transition-all active:scale-95"
                >
                  Join Studio
                </Link>
              </Card>
            )}
          </div>
          
          {/* ── RIGHT PANEL: Frosted Glass Panel for Quick Actions, Calories, Macros & Journey ── */}
          <div className="w-full lg:col-span-5 relative z-panels">
            <Card variant="glass-l3" className="p-6 space-y-5 shadow-xl">
              
              {/* Quick Actions (2x2 Grid) */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold text-ink-500 uppercase tracking-widest font-mono">
                    Quick Actions
                  </h3>
                  <LabelBox text="SHORTCUTS" />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Link 
                    to="/dashboard/plans" 
                    aria-label="Quick Action: View Workouts"
                    className="group flex flex-col items-start p-3.5 rounded-2xl transition-all duration-200 bg-white/60 hover:bg-white border border-line hover:shadow-md cursor-pointer"
                  >
                    <div className="w-9 h-9 rounded-full flex items-center justify-center transition-transform duration-200 group-hover:scale-110 mb-2 bg-ink-950 text-white shadow-sm">
                      <Dumbbell size={16} />
                    </div>
                    <h4 className="font-bold text-xs text-ink-950 uppercase tracking-wider">Workout</h4>
                  </Link>

                  <Link 
                    to="/dashboard/food-ai" 
                    aria-label="Quick Action: Log Meal with Food AI"
                    className="group flex flex-col items-start p-3.5 rounded-2xl transition-all duration-200 bg-white/60 hover:bg-white border border-line hover:shadow-md cursor-pointer"
                  >
                    <div className="w-9 h-9 rounded-full flex items-center justify-center transition-transform duration-200 group-hover:scale-110 mb-2 bg-ink-950 text-white shadow-sm">
                      <Salad size={16} />
                    </div>
                    <h4 className="font-bold text-xs text-ink-950 uppercase tracking-wider">Log Meal</h4>
                  </Link>

                  <Link 
                    to={user?.assignedTrainer ? `/dashboard/chat/${user.assignedTrainer._id || user.assignedTrainer}` : '/dashboard/chat'} 
                    aria-label="Quick Action: Chat with Coach"
                    className="group flex flex-col items-start p-3.5 rounded-2xl transition-all duration-200 bg-white/60 hover:bg-white border border-line hover:shadow-md cursor-pointer"
                  >
                    <div className="w-9 h-9 rounded-full flex items-center justify-center transition-transform duration-200 group-hover:scale-110 mb-2 bg-ink-950 text-white shadow-sm">
                      <MessageSquare size={16} />
                    </div>
                    <h4 className="font-bold text-xs text-ink-950 uppercase tracking-wider">Coach</h4>
                  </Link>

                  <Link 
                    to="/dashboard/progress" 
                    aria-label="Quick Action: Track Weight & Progress"
                    className="group flex flex-col items-start p-3.5 rounded-2xl transition-all duration-200 bg-white/60 hover:bg-white border border-line hover:shadow-md cursor-pointer"
                  >
                    <div className="w-9 h-9 rounded-full flex items-center justify-center transition-transform duration-200 group-hover:scale-110 mb-2 bg-ink-950 text-white shadow-sm">
                      <TrendingUp size={16} />
                    </div>
                    <h4 className="font-bold text-xs text-ink-950 uppercase tracking-wider">Weight</h4>
                  </Link>
                </div>
              </div>

              {/* Nutrition Summary */}
              <div className="rounded-2xl p-4 bg-white/70 border border-line shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="text-2xl font-black font-syne leading-tight flex items-baseline gap-1 text-ink-950">
                      <AnimatedStat target={todaysNutrition.calories} duration={1200} />
                      <span className="text-sm font-semibold text-ink-500 font-mono">
                        / {formatTarget(todaysNutrition.targetCalories)}
                      </span>
                    </p>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-ink-500 mt-0.5">
                      kcal consumed
                    </p>
                    
                    {(!todaysNutrition.targetCalories || todaysNutrition.targetCalories === 0) && (
                      <Link 
                        to="/dashboard/profile" 
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-950 underline hover:opacity-80 mt-1 transition-opacity"
                      >
                        Set target goal <ArrowRight size={11} />
                      </Link>
                    )}
                  </div>
                  
                  <div className="relative flex items-center justify-center shrink-0">
                    <AnimatedRing 
                      percent={todaysNutrition.targetCalories > 0 ? Math.round((todaysNutrition.calories / todaysNutrition.targetCalories) * 100) : 0} 
                      size={52} 
                      strokeWidth={4} 
                    />
                  </div>
                </div>
                
                {/* Macros breakdown (Greyscale ramp with PRO / CARB / FAT) */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Pro', val: todaysNutrition.protein, target: todaysNutrition.targetProtein },
                    { label: 'Carb', val: todaysNutrition.carbs, target: todaysNutrition.targetCarbs },
                    { label: 'Fat', val: todaysNutrition.fat, target: todaysNutrition.targetFat },
                  ].map((m, i) => (
                    <div key={i} className="flex flex-col items-center p-2 rounded-xl bg-white/80 border border-line">
                      <span className="text-xs font-black flex items-baseline text-ink-950 font-mono">
                        <AnimatedStat target={m.val} duration={1000} />
                        <span className="text-[10px] font-medium ml-0.5 text-ink-500">
                          /{formatTarget(m.target)}
                        </span>
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-widest mt-0.5 text-ink-500">
                        {m.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Journey Activity Streak Card */}
              <div className="rounded-2xl p-4 bg-white/70 border border-line shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest mb-1 text-ink-500 font-mono">
                    JOURNEY ACTIVITY
                  </p>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-black font-syne leading-none text-ink-950">
                      <AnimatedStat target={streakDays} duration={1200} delay={200} />
                    </span>
                    <span className="text-xs font-bold text-ink-500 uppercase tracking-wider">days active</span>
                  </div>
                  <p className="text-[11px] mt-1 font-medium text-ink-700">
                    Consistent training commitment
                  </p>
                </div>
                <div 
                  className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 bg-ink-950 text-white shadow-sm"
                  aria-hidden="true"
                >
                  <Flame size={22} />
                </div>
              </div>

            </Card>
          </div>
          
        </div>
      </div>
      
    </div>
  )
}

import { useState, useEffect, useRef } from 'react'
import { Calendar as CalendarIcon, Check, ArrowRight, Salad, Dumbbell, Flame, TrendingUp, MessageSquare, Moon, Droplets, Activity } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../../shared/context/AuthContext'
import { getDailyLog } from '../services/nutrition.service'
import API from '../../../shared/utils/api'
import { calculateDynamicTargets } from '../../../shared/utils/nutritionCalculator'
import Card from '../../../shared/components/Card'
import Skeleton, { SkeletonCard } from '../../../shared/components/Skeleton'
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
  const [loading, setLoading] = useState(true)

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
        
        const [workoutRes, nutritionRes, historyRes] = await Promise.all([
          fetch(`${API}/workouts/today`, { credentials: 'include' }).then(res => res.json()).catch(() => ({})),
          getDailyLog(todayStr),
          fetch(`${API}/progress/workouts`, { credentials: 'include' }).then(res => res.json()).catch(() => ({}))
        ])

        // ── Real Activity Streak Engine ──
        if (historyRes?.success && Array.isArray(historyRes.workouts)) {
          const workoutDates = new Set(
            historyRes.workouts.map(w => w.date || w.createdAt?.split('T')[0]).filter(Boolean)
          )
          let streak = 0
          let check = new Date()
          const todayIso = check.toLocaleDateString('en-CA')

          if (workoutDates.has(todayIso)) {
            streak++
            check.setDate(check.getDate() - 1)
          } else {
            const yesterday = new Date()
            yesterday.setDate(yesterday.getDate() - 1)
            const yesterdayIso = yesterday.toLocaleDateString('en-CA')
            if (workoutDates.has(yesterdayIso)) {
              streak++
              check.setDate(check.getDate() - 2)
            }
          }

          while (streak > 0) {
            const dStr = check.toLocaleDateString('en-CA')
            if (workoutDates.has(dStr)) {
              streak++
              check.setDate(check.getDate() - 1)
            } else {
              break
            }
          }
          setStreakDays(streak)
        } else if (user?.createdAt) {
          setStreakDays(0)
        }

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
      } finally {
        setLoading(false)
      }
    }
    fetchDashboardData()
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

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long', month: 'short', day: 'numeric'
  })

  const formatTarget = (val) => (!val || val === 0 ? '0' : val)

  const caloriesRemaining = Math.max(0, (todaysNutrition.targetCalories || 0) - (todaysNutrition.calories || 0))
  const proteinPercent = todaysNutrition.targetProtein > 0 ? Math.min(100, Math.round((todaysNutrition.protein / todaysNutrition.targetProtein) * 100)) : 0
  const carbsPercent = todaysNutrition.targetCarbs > 0 ? Math.min(100, Math.round((todaysNutrition.carbs / todaysNutrition.targetCarbs) * 100)) : 0
  const fatPercent = todaysNutrition.targetFat > 0 ? Math.min(100, Math.round((todaysNutrition.fat / todaysNutrition.targetFat) * 100)) : 0

  const daysOfWeek = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
  const todayIndex = (new Date().getDay() + 6) % 7 // 0 for Monday, 6 for Sunday

  if (loading) {
    return (
      <div className="relative z-10 w-full min-h-[calc(100dvh-5rem)] font-editorial text-ink-950 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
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
      
      {/* ── Main Dashboard Content ── */}
      <div className="max-w-7xl mx-auto relative z-panels pt-4 md:pt-6 pb-24 px-4 sm:px-6 lg:px-8 overflow-x-hidden">
        
        {/* Responsive Grid: Stacks on < 1024px, 7-5 split on >= 1024px */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 relative z-panels items-start">
          
          {/* ── LEFT COLUMN: Greeting, Progress & Mission Protocol ── */}
          <div className="w-full lg:col-span-7 flex flex-col space-y-6 relative z-panels">
            
            {/* Header: High Contrast Editorial Typography */}
            <div className="relative z-panels select-none space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/75 border border-white/90 shadow-xs backdrop-blur-md">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#0B0B0C]">
                    ATHLETE COMMAND OS
                  </span>
                </div>
                <span className="text-black/25">·</span>
                <span className="text-[11px] font-bold font-mono tracking-widest uppercase text-[#55595F]">
                  {todayFormatted}
                </span>
              </div>

              <div>
                <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-black font-syne leading-none text-[#0B0B0C] tracking-tight uppercase">
                  {greeting}, <span className="text-[#0B0B0C]">{firstName}!</span>
                </h1>
                <p className="mt-2 text-xs sm:text-sm font-medium text-[#55595F] flex flex-wrap items-center gap-2">
                  <span>Day {streakDays} of Continuous Discipline</span>
                  <span className="text-black/20">|</span>
                  <span className="font-semibold text-[#0B0B0C]">
                    {isRestDay ? 'Active Neuromuscular Recovery' : `Protocol: ${workoutTitle}`}
                  </span>
                </p>
              </div>
            </div>
            
            {/* Today's Mission Protocol Card */}
            <div className="relative group">
              <div className="absolute -inset-0.5 bg-gradient-to-r from-white/30 via-white/80 to-white/30 rounded-[30px] blur-xs opacity-70 pointer-events-none" />

              <div className="relative glass-l3 p-6 sm:p-7 rounded-[28px] border border-white/90 shadow-[0_16px_40px_rgba(0,0,0,0.06)] bg-white/55 backdrop-blur-xl">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-black/5">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-[#0B0B0C] text-white flex items-center justify-center shadow-sm shrink-0">
                      {isRestDay ? <Moon size={20} className="text-emerald-400" /> : <Dumbbell size={20} />}
                    </div>
                    <div>
                      <span className="text-[10px] font-bold font-mono uppercase tracking-widest text-[#55595F] block">
                        TODAY'S MISSION PROTOCOL
                      </span>
                      <h2 className="text-lg sm:text-xl font-bold font-syne text-[#0B0B0C] uppercase tracking-tight">
                        {workoutTitle}
                      </h2>
                    </div>
                  </div>

                  <div className="self-start sm:self-auto">
                    {isRestDay ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-800 border border-emerald-500/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Active Regeneration
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#0B0B0C] text-white">
                        {progressPercent}% Completed
                      </span>
                    )}
                  </div>
                </div>

                {/* Body Content */}
                <div className="pt-5">
                  {isRestDay ? (
                    <div className="space-y-5">
                      {/* Science insight */}
                      <p className="text-xs sm:text-sm text-[#55595F] leading-relaxed font-medium">
                        Scheduled Rest & Active Recovery. Muscular tissue regenerates and neuromuscular pathways adapt during sleep and recovery periods.
                      </p>

                      {/* 3 Recovery Pillars */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                        <div className="p-3.5 rounded-2xl bg-white/70 border border-white/80 shadow-xs flex flex-col justify-between">
                          <div className="flex items-center justify-between text-emerald-600 mb-2">
                            <Droplets size={16} />
                            <span className="text-[9px] font-bold font-mono uppercase tracking-widest text-[#55595F]">Pillar 01</span>
                          </div>
                          <div>
                            <span className="text-xs font-bold uppercase text-[#0B0B0C] block">Hydration</span>
                            <span className="text-sm font-black font-syne text-[#0B0B0C]">3.0 - 3.5L</span>
                            <p className="text-[10px] text-[#55595F] mt-0.5">Cellular nutrient transport</p>
                          </div>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-white/70 border border-white/80 shadow-xs flex flex-col justify-between">
                          <div className="flex items-center justify-between text-indigo-600 mb-2">
                            <Activity size={16} />
                            <span className="text-[9px] font-bold font-mono uppercase tracking-widest text-[#55595F]">Pillar 02</span>
                          </div>
                          <div>
                            <span className="text-xs font-bold uppercase text-[#0B0B0C] block">Mobility</span>
                            <span className="text-sm font-black font-syne text-[#0B0B0C]">15 Min Stretch</span>
                            <p className="text-[10px] text-[#55595F] mt-0.5">Fascial release & joint flow</p>
                          </div>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-white/70 border border-white/80 shadow-xs flex flex-col justify-between">
                          <div className="flex items-center justify-between text-amber-600 mb-2">
                            <Moon size={16} />
                            <span className="text-[9px] font-bold font-mono uppercase tracking-widest text-[#55595F]">Pillar 03</span>
                          </div>
                          <div>
                            <span className="text-xs font-bold uppercase text-[#0B0B0C] block">Deep Sleep</span>
                            <span className="text-sm font-black font-syne text-[#0B0B0C]">8.5 Hours</span>
                            <p className="text-[10px] text-[#55595F] mt-0.5">Optimal growth hormone</p>
                          </div>
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-black/5">
                        <Link 
                          to="/dashboard/plans" 
                          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B0B0C] hover:opacity-75 transition-opacity"
                        >
                          Review Upcoming Workout Cycle <ArrowRight size={13} />
                        </Link>

                        <Link
                          to="/dashboard/progress"
                          className="px-4 py-2 rounded-xl text-[11px] font-bold uppercase tracking-wider bg-[#0B0B0C] text-white hover:bg-black/80 transition-colors shadow-xs"
                        >
                          Open Workout Tracker
                        </Link>
                      </div>
                    </div>
                  ) : (
                    /* Workout day exercise list */
                    <div className="space-y-4">
                      {/* Completion Progress Bar */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="uppercase tracking-wider text-[#55595F]">Exercise Completion</span>
                          <span className="font-mono text-[#0B0B0C]">{completedCount} / {totalCount} Done</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-black/10 overflow-hidden">
                          <div 
                            className="h-full bg-[#0B0B0C] rounded-full transition-all duration-500 ease-out"
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                      </div>

                      {/* Exercises */}
                      <div className="space-y-2 pt-2">
                        {todaysWorkout.map((ex) => (
                          <div 
                            key={ex._id} 
                            onClick={() => toggleExercise(ex._id)} 
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleExercise(ex._id) } }}
                            className="group flex items-center justify-between p-3.5 rounded-2xl transition-all duration-200 cursor-pointer hover:-translate-y-0.5 active:scale-[0.98] bg-white/70 hover:bg-white border border-white/80 shadow-xs"
                          >
                            <div className="flex items-center gap-3">
                              <div 
                                className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all duration-200 shrink-0 ${
                                  ex.isCompleted ? 'bg-[#0B0B0C] text-white shadow-xs' : 'bg-white border border-black/15'
                                }`}
                              >
                                {ex.isCompleted && <Check size={13} strokeWidth={3} />}
                              </div>
                              <span className={`text-sm font-bold transition-all duration-200 ${ex.isCompleted ? 'line-through text-black/35' : 'text-[#0B0B0C]'}`}>
                                {ex.name}
                              </span>
                            </div>
                            <span className="text-xs font-bold text-[#55595F] font-mono shrink-0">
                              {ex.sets}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2 flex justify-end">
                        <Link
                          to="/dashboard/progress"
                          className="px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#0B0B0C] text-white hover:bg-black/80 transition-colors shadow-sm inline-flex items-center gap-2"
                        >
                          Launch Workout Logger <ArrowRight size={14} />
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
          
          {/* ── RIGHT COLUMN: High-Performance Widget Stack ── */}
          <div className="w-full lg:col-span-5 space-y-4 relative z-panels">

            {/* WIDGET 1: Quick Actions Dock */}
            <div className="glass-l2 p-5 rounded-[26px] border border-white/80 shadow-[0_12px_32px_rgba(0,0,0,0.05)] bg-white/55 backdrop-blur-xl">
              <div className="flex items-center justify-between mb-3.5">
                <span className="text-[10px] font-bold font-mono uppercase tracking-widest text-[#55595F]">
                  OPERATIONAL SHORTCUTS
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-black/5 text-[#0B0B0C]">
                  4 ACTIONS
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <Link 
                  to="/dashboard/progress" 
                  className="group p-3.5 rounded-2xl bg-white/70 hover:bg-white border border-white/90 shadow-xs hover:shadow-card transition-all duration-200 flex flex-col justify-between"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#0B0B0C] text-white flex items-center justify-center transition-transform group-hover:scale-105 mb-2.5 shadow-xs">
                    <Dumbbell size={16} />
                  </div>
                  <div>
                    <span className="font-bold text-xs uppercase tracking-wider text-[#0B0B0C] block">Workouts</span>
                    <span className="text-[10px] text-[#55595F] font-medium">Log & Hevy tracker</span>
                  </div>
                </Link>

                <Link 
                  to="/dashboard/food-ai" 
                  className="group p-3.5 rounded-2xl bg-white/70 hover:bg-white border border-white/90 shadow-xs hover:shadow-card transition-all duration-200 flex flex-col justify-between"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#0B0B0C] text-white flex items-center justify-center transition-transform group-hover:scale-105 mb-2.5 shadow-xs">
                    <Salad size={16} />
                  </div>
                  <div>
                    <span className="font-bold text-xs uppercase tracking-wider text-[#0B0B0C] block">Log Meal</span>
                    <span className="text-[10px] text-[#55595F] font-medium">AI camera scan</span>
                  </div>
                </Link>

                <Link 
                  to={user?.assignedTrainer ? `/dashboard/chat/${user.assignedTrainer._id || user.assignedTrainer}` : '/dashboard/chat'} 
                  className="group p-3.5 rounded-2xl bg-white/70 hover:bg-white border border-white/90 shadow-xs hover:shadow-card transition-all duration-200 flex flex-col justify-between"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#0B0B0C] text-white flex items-center justify-center transition-transform group-hover:scale-105 mb-2.5 shadow-xs">
                    <MessageSquare size={16} />
                  </div>
                  <div>
                    <span className="font-bold text-xs uppercase tracking-wider text-[#0B0B0C] block">Coach</span>
                    <span className="text-[10px] text-[#55595F] font-medium">Direct mentorship</span>
                  </div>
                </Link>

                <Link 
                  to="/dashboard/progress" 
                  className="group p-3.5 rounded-2xl bg-white/70 hover:bg-white border border-white/90 shadow-xs hover:shadow-card transition-all duration-200 flex flex-col justify-between"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#0B0B0C] text-white flex items-center justify-center transition-transform group-hover:scale-105 mb-2.5 shadow-xs">
                    <TrendingUp size={16} />
                  </div>
                  <div>
                    <span className="font-bold text-xs uppercase tracking-wider text-[#0B0B0C] block">Metrics</span>
                    <span className="text-[10px] text-[#55595F] font-medium">Weight & gallery</span>
                  </div>
                </Link>
              </div>
            </div>

            {/* WIDGET 2: Daily Nutrition & Macro Telemetry */}
            <div className="glass-l2 p-5 rounded-[26px] border border-white/80 shadow-[0_12px_32px_rgba(0,0,0,0.05)] bg-white/55 backdrop-blur-xl space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold font-mono uppercase tracking-widest text-[#55595F] block">
                    DAILY FUEL & CALORIC TARGET
                  </span>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="text-2xl sm:text-3xl font-black font-syne text-[#0B0B0C] leading-none">
                      <AnimatedStat target={todaysNutrition.calories} duration={1200} />
                    </span>
                    <span className="text-xs font-semibold text-[#55595F] font-mono">
                      / {formatTarget(todaysNutrition.targetCalories)} kcal
                    </span>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-500/10 px-2 py-0.5 rounded-full inline-block mt-1">
                    {caloriesRemaining > 0 ? `${caloriesRemaining} kcal remaining` : 'Target Reached'}
                  </span>
                </div>

                <div className="relative flex items-center justify-center shrink-0">
                  <AnimatedRing 
                    percent={todaysNutrition.targetCalories > 0 ? Math.round((todaysNutrition.calories / todaysNutrition.targetCalories) * 100) : 0} 
                    size={56} 
                    strokeWidth={4.5} 
                  />
                  <div className="absolute text-[10px] font-black font-mono text-[#0B0B0C]">
                    {todaysNutrition.targetCalories > 0 ? Math.round((todaysNutrition.calories / todaysNutrition.targetCalories) * 100) : 0}%
                  </div>
                </div>
              </div>

              {/* Macro Telemetry Bars */}
              <div className="space-y-2.5 pt-1">
                {/* Protein */}
                <div className="p-2.5 rounded-xl bg-white/70 border border-white/80 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold uppercase tracking-wider text-[#0B0B0C] flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-blue-600" />
                      Protein
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#0B0B0C]">
                      {todaysNutrition.protein}g <span className="text-[#55595F] font-normal">/ {formatTarget(todaysNutrition.targetProtein)}g</span>
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full transition-all duration-500" style={{ width: `${proteinPercent}%` }} />
                  </div>
                </div>

                {/* Carbs */}
                <div className="p-2.5 rounded-xl bg-white/70 border border-white/80 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold uppercase tracking-wider text-[#0B0B0C] flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      Carbohydrates
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#0B0B0C]">
                      {todaysNutrition.carbs}g <span className="text-[#55595F] font-normal">/ {formatTarget(todaysNutrition.targetCarbs)}g</span>
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
                    <div className="h-full bg-amber-500 rounded-full transition-all duration-500" style={{ width: `${carbsPercent}%` }} />
                  </div>
                </div>

                {/* Fats */}
                <div className="p-2.5 rounded-xl bg-white/70 border border-white/80 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold uppercase tracking-wider text-[#0B0B0C] flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-600" />
                      Fats
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#0B0B0C]">
                      {todaysNutrition.fat}g <span className="text-[#55595F] font-normal">/ {formatTarget(todaysNutrition.targetFat)}g</span>
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
                    <div className="h-full bg-emerald-600 rounded-full transition-all duration-500" style={{ width: `${fatPercent}%` }} />
                  </div>
                </div>
              </div>

              <div className="pt-1 flex items-center justify-between text-[11px]">
                <Link to="/dashboard/food-ai" className="font-bold text-[#0B0B0C] hover:underline flex items-center gap-1">
                  + Log Food with AI Lens <ArrowRight size={11} />
                </Link>
                <Link to="/dashboard/nutrition" className="text-[#55595F] hover:text-[#0B0B0C] font-medium">
                  Full Log →
                </Link>
              </div>
            </div>

            {/* WIDGET 3: Obsidian Consistency & Streak Engine */}
            <div className="bg-[#0B0B0C] text-white rounded-[26px] p-5 shadow-[0_16px_40px_rgba(0,0,0,0.25)] border border-white/10 relative overflow-hidden group">
              {/* Radial subtle ambient amber glow */}
              <div className="absolute -top-12 -right-12 w-32 h-32 bg-amber-500/15 rounded-full blur-2xl pointer-events-none" />

              <div className="flex items-center justify-between mb-4 relative z-10">
                <div>
                  <span className="text-[10px] font-bold font-mono uppercase tracking-widest text-white/50 block">
                    JOURNEY COMMITMENT
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-3xl font-black font-syne text-white leading-none">
                      <AnimatedStat target={streakDays} duration={1200} delay={200} />
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wider text-white/70">
                      Days Active
                    </span>
                  </div>
                </div>

                <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center text-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.25)] shrink-0">
                  <Flame size={20} />
                </div>
              </div>

              {/* 7-Day Momentum Dots */}
              <div className="pt-2 border-t border-white/10 relative z-10">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[9px] font-bold uppercase tracking-widest text-white/50">Weekly Momentum</span>
                  <span className="text-[9px] font-mono text-emerald-400 font-bold uppercase tracking-wider">● Streak Maintained</span>
                </div>
                <div className="grid grid-cols-7 gap-1.5 text-center">
                  {daysOfWeek.map((day, idx) => {
                    const isPastOrToday = idx <= todayIndex
                    const isToday = idx === todayIndex
                    return (
                      <div key={idx} className="flex flex-col items-center gap-1">
                        <div 
                          className={`w-full h-7 rounded-lg flex items-center justify-center text-[10px] font-bold font-mono transition-all ${
                            isToday 
                              ? 'bg-amber-400 text-black shadow-[0_0_10px_rgba(251,191,36,0.5)]' 
                              : isPastOrToday 
                                ? 'bg-white/20 text-white' 
                                : 'bg-white/5 text-white/30 border border-white/5'
                          }`}
                        >
                          {isPastOrToday ? '✓' : '·'}
                        </div>
                        <span className={`text-[9px] font-mono ${isToday ? 'text-amber-400 font-bold' : 'text-white/40'}`}>
                          {day}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

          </div>
          
        </div>
      </div>
      
    </div>
  )
}

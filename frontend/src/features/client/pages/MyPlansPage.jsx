import { useState, useEffect } from 'react'
import { 
  ChevronDown, Info, Plus, Check, Lock, Zap, Dumbbell, Salad, MessageSquare, 
  ArrowRight, ShieldCheck, Sparkles, Activity, Clock, Flame, ChevronRight
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import { Input } from '../../../shared/components/Input'
import { LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'
import { useAuth } from '../../../shared/context/AuthContext'
import API from '../../../shared/utils/api'

// ── Foundational 4-Day Periodized Hypertrophy Split ──────────────────────
const FOUNDATION_SPLIT = [
  {
    _id: 'foundation-day-1',
    dayNumber: 1,
    title: 'Push Power & Hypertrophy',
    focus: 'Pectorals, Anterior Delts, Triceps',
    restInterval: '90s',
    exercises: [
      { _id: 'ex-f1', name: 'Barbell Flat Bench Press', sets: '4 sets x 6-8 reps', focus: 'Controlled 3s eccentric, explosive press', isCompleted: false },
      { _id: 'ex-f2', name: 'Incline Dumbbell Chest Press', sets: '3 sets x 8-10 reps', focus: 'Deep chest stretch, clavicular squeeze', isCompleted: false },
      { _id: 'ex-f3', name: 'Dumbbell Lateral Raises', sets: '4 sets x 12-15 reps', focus: 'Slight forward torso lean, lead with elbows', isCompleted: false },
      { _id: 'ex-f4', name: 'Cable Rope Triceps Pushdown', sets: '3 sets x 12 reps', focus: 'Lock elbows, spread rope at bottom', isCompleted: false }
    ]
  },
  {
    _id: 'foundation-day-2',
    dayNumber: 2,
    title: 'Pull Strength & Posterior Chain',
    focus: 'Lats, Rhomboids, Rear Delts, Biceps',
    restInterval: '90s',
    exercises: [
      { _id: 'ex-f5', name: 'Barbell Bent-Over Rows', sets: '4 sets x 8 reps', focus: 'Drive elbows back, retract scapulae', isCompleted: false },
      { _id: 'ex-f6', name: 'Neutral-Grip Lat Pulldown', sets: '3 sets x 10 reps', focus: 'Pull to upper chest, slow 2s return', isCompleted: false },
      { _id: 'ex-f7', name: 'Rear Delt Cable Face Pulls', sets: '4 sets x 15 reps', focus: 'External rotation at peak squeeze', isCompleted: false },
      { _id: 'ex-f8', name: 'Incline Dumbbell Biceps Curl', sets: '3 sets x 12 reps', focus: 'Full long-head bicep extension stretch', isCompleted: false }
    ]
  },
  {
    _id: 'foundation-day-3',
    dayNumber: 3,
    title: 'Lower Body Strength & Core Dynamics',
    focus: 'Quadriceps, Hamstrings, Glutes, Core',
    restInterval: '120s',
    exercises: [
      { _id: 'ex-f9', name: 'Barbell Back Squat', sets: '4 sets x 6 reps', focus: 'Hit parallel depth, tight intra-abdominal brace', isCompleted: false },
      { _id: 'ex-f10', name: 'Romanian Deadlift (RDL)', sets: '3 sets x 8-10 reps', focus: 'Hinge hips back, feel hamstring tension', isCompleted: false },
      { _id: 'ex-f11', name: 'Bulgarian Split Squats', sets: '3 sets x 10 reps/side', focus: 'Vertical torso for quad bias', isCompleted: false },
      { _id: 'ex-f12', name: 'Hanging Leg Raises', sets: '3 sets x 15 reps', focus: 'Controlled pelvic tilt, zero momentum swing', isCompleted: false }
    ]
  },
  {
    _id: 'foundation-day-4',
    dayNumber: 4,
    title: 'Active Recovery & Functional Conditioning',
    focus: 'Fascial Flow, Zone 2 Cardio, Mobility',
    restInterval: '60s',
    exercises: [
      { _id: 'ex-f13', name: 'Zone 2 Incline Walk / Bike', sets: '30 mins continuous', focus: 'Maintain conversational aerobic zone', isCompleted: false },
      { _id: 'ex-f14', name: 'World\'s Greatest Stretch Flow', sets: '3 sets x 6 reps/side', focus: 'Thoracic rotation and hip flexor release', isCompleted: false },
      { _id: 'ex-f15', name: 'Dead Bug Core Stabilizers', sets: '3 sets x 45s holds', focus: 'Glue lumbar spine to floor', isCompleted: false }
    ]
  }
]

export default function MyPlansPage() {
  const { user, subscriptionTier } = useAuth()
  const [searchParams] = useSearchParams()
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') === 'diet' ? 'diet' : 'workout')
  const [activeWeek, setActiveWeek] = useState(1)
  const [expandedDay, setExpandedDay] = useState(1)

  // ─── Workouts State ───
  const [workouts, setWorkouts] = useState([])
  const [loading, setLoading] = useState(true)

  // ─── Diet State ───
  const [assignedDiets, setAssignedDiets] = useState([])
  const [activeDietDayNumber, setActiveDietDayNumber] = useState(1)

  // ─── Modal & Manual Entry States ───
  const [modalOpen, setModalOpen] = useState(false)
  const [newDayNum, setNewDayNum] = useState(4)
  const [newDayTitle, setNewDayTitle] = useState('')
  const [newDayRest, setNewDayRest] = useState('60s')
  const [newExercises, setNewExercises] = useState([])
  
  // Single exercise input fields
  const [exName, setExName] = useState('')
  const [exFocus, setExFocus] = useState('')
  const [exSets, setExSets] = useState(3)
  const [exReps, setExReps] = useState('10-12')
  const [exRest, setExRest] = useState('60s')

  const isFree = subscriptionTier === 'free'

  useEffect(() => {
    const fetchMyPlan = async () => {
      try {
        const res = await fetch(`${API}/workouts/my-plan`, { credentials: 'include' })
        const data = await res.json()
        
        if (data.success && data.workouts) {
          setWorkouts(data.workouts)
        }
        if (data.success && data.diets) {
          setAssignedDiets(data.diets)
          if (data.diets.length > 0) {
            setActiveDietDayNumber(data.diets[0].dayNumber)
          }
        }
      } catch (error) {
        console.error('Plan fetch failed:', error)
      } finally {
        setLoading(false)
      }
    }
    
    fetchMyPlan()
  }, [])

  useEffect(() => {
    if (modalOpen) {
      setNewDayNum(workouts.length + 1)
      setNewDayTitle('')
      setNewDayRest('60s')
      setNewExercises([])
      clearExFields()
    }
  }, [modalOpen, workouts])

  const clearExFields = () => {
    setExName('')
    setExFocus('')
    setExSets(3)
    setExReps('10-12')
    setExRest('60s')
  }

  const handleAddExerciseToTempList = () => {
    if (!exName.trim()) return
    const tempEx = {
      id: Date.now() + Math.random(),
      name: exName.trim(),
      focus: exFocus.trim() || 'Focus on form.',
      sets: exSets,
      reps: exReps,
      rest: exRest,
      completed: false
    }
    setNewExercises(prev => [...prev, tempEx])
    clearExFields()
  }

  const handleSaveDay = async (e) => {
    e.preventDefault()
    if (!newDayTitle.trim()) return
    try {
      const payload = {
        title: newDayTitle.trim(),
        dayNumber: newDayNum,
        exercises: newExercises.map(ex => ({
          name: ex.name,
          sets: `${ex.sets} sets x ${ex.reps}`,
          focus: ex.focus
        }))
      }
      const res = await fetch(`${API}/workouts/custom-day`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (data.success && data.workout) {
        setWorkouts(prev => [...prev, data.workout])
        setModalOpen(false)
      } else {
        // Fallback local state if offline
        const fallbackDay = {
          _id: `custom-day-${Date.now()}`,
          dayNumber: newDayNum,
          title: newDayTitle.trim(),
          restInterval: newDayRest,
          exercises: newExercises.map(ex => ({
            _id: `ex-${Date.now()}-${Math.random()}`,
            name: ex.name,
            sets: `${ex.sets} sets x ${ex.reps}`,
            focus: ex.focus,
            isCompleted: false
          }))
        }
        setWorkouts(prev => [...prev, fallbackDay])
        setModalOpen(false)
      }
    } catch (err) {
      console.error('Failed to persist workout day:', err)
      setModalOpen(false)
    }
  }

  const toggleExerciseCompletion = async (wDayId, exerciseId) => {
    try {
      const res = await fetch(`${API}/workouts/toggle-exercise`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ exerciseId, workoutId: wDayId })
      })
      const data = await res.json()
      if (data.success) {
        setWorkouts(prev => prev.map(w => {
          if (w._id === wDayId) {
            return {
              ...w,
              exercises: w.exercises.map(ex => 
                ex._id === exerciseId ? { ...ex, isCompleted: !ex.isCompleted } : ex
              )
            }
          }
          return w
        }))
      }
    } catch (err) {
      console.error('Failed to toggle exercise:', err)
    }
  }

  const toggleMealCompletion = async (dietId, mealId) => {
    try {
      const res = await fetch(`${API}/workouts/toggle-meal`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ dietId, mealId })
      })
      const data = await res.json()
      if (data.success) {
        setAssignedDiets(prev => prev.map(d => {
          if (d._id === dietId) {
            return {
              ...d,
              meals: d.meals.map(m => m._id === mealId ? { ...m, isCompleted: !m.isCompleted } : m)
            }
          }
          return d
        }))
      }
    } catch (err) {
      console.error('Failed to toggle meal:', err)
    }
  }

  const getDayProgress = (wDay) => {
    if (!wDay.exercises || wDay.exercises.length === 0) return null
    const totalCount = wDay.exercises.length
    const completedCount = wDay.exercises.filter(ex => ex.isCompleted).length
    const percent = Math.round((completedCount / totalCount) * 100)
    return { completedCount, totalCount, percent }
  }

  const currentDietDay = assignedDiets.find(d => d.dayNumber === activeDietDayNumber)

  const coachName = user?.assignedTrainer?.userId?.name || user?.assignedTrainer?.name || 'Awaiting Assignment'
  const coachLabel = (subscriptionTier === 'personal_training' || subscriptionTier === 'wellness') && user?.assignedTrainer
    ? `Assigned by Coach ${coachName}`
    : 'Self-Assigned Program'

  return (
    <div className="max-w-5xl mx-auto space-y-4 relative z-10 pb-20 pt-2 md:pt-4 font-editorial text-ink-950">

      {/* ── 1. Sleek Minimalist Header ── */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-black/[0.06]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-wider text-[#55595F]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Mesocycle 01
            </span>
            <span>·</span>
            <span className="text-[#0B0B0C]">{coachLabel}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black font-syne uppercase tracking-tight text-[#0B0B0C] leading-none">
            Training & Nutrition
          </h1>
          <p className="text-xs text-[#55595F] font-medium">
            Periodized volume targets & progressive overload protocol for Week {activeWeek}.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/dashboard/progress"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#0B0B0C] text-white hover:bg-black/80 transition-all shadow-xs active:scale-95"
          >
            <Dumbbell size={13} className="text-emerald-400" />
            <span>Hevy Logger</span>
            <ArrowRight size={12} />
          </Link>

          {isFree && (
            <button 
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-white/80 border border-black/10 text-[#0B0B0C] hover:bg-white transition-all shadow-xs cursor-pointer active:scale-95"
            >
              <Plus size={13} />
              <span>Add Day</span>
            </button>
          )}
        </div>
      </header>

      {/* ── 2. Unified Compact Control Bar ── */}
      <div className="bg-white/80 backdrop-blur-md rounded-xl border border-white/90 p-1.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        {/* Tab Toggle */}
        <div className="inline-flex p-0.5 rounded-lg bg-black/[0.04]">
          <button
            type="button"
            onClick={() => setActiveTab('workout')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === 'workout'
                ? 'bg-white text-[#0B0B0C] shadow-xs'
                : 'text-[#55595F] hover:text-[#0B0B0C]'
            }`}
          >
            <Dumbbell size={12} />
            <span>Workouts</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-black/5 text-[#0B0B0C] font-mono">
              {workouts.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('diet')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === 'diet'
                ? 'bg-white text-[#0B0B0C] shadow-xs'
                : 'text-[#55595F] hover:text-[#0B0B0C]'
            }`}
          >
            <Salad size={12} />
            <span>Nutrition</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-black/5 text-[#0B0B0C] font-mono">
              {assignedDiets.length > 0 ? assignedDiets.length : 'AI'}
            </span>
          </button>
        </div>

        {/* Week Pills (Workouts only) */}
        {activeTab === 'workout' && (
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0">
            {[
              { num: 1, label: 'Baseline', rpe: 'RPE 7' },
              { num: 2, label: 'Overload', rpe: 'RPE 8' },
              { num: 3, label: 'Peak', rpe: 'RPE 9' },
              { num: 4, label: 'Deload', rpe: 'RPE 6' }
            ].map((w) => {
              const isActive = activeWeek === w.num
              return (
                <button
                  key={w.num}
                  type="button"
                  onClick={() => setActiveWeek(w.num)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                    isActive
                      ? 'bg-[#0B0B0C] text-white shadow-xs'
                      : 'bg-white/60 text-[#55595F] hover:bg-white hover:text-black border border-black/5'
                  }`}
                >
                  <span>W{w.num}</span>
                  <span className={`text-[9px] uppercase tracking-wider hidden md:inline ${isActive ? 'text-white/70' : 'text-[#55595F]'}`}>
                    · {w.label}
                  </span>
                  <span className={`text-[9px] px-1 py-0.2 rounded ${isActive ? 'bg-white/20 text-white' : 'bg-black/5 text-[#55595F]'}`}>
                    {w.rpe}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* ── 3. Subtle Tactical Directive Note ── */}
      {activeTab === 'workout' && activeWeek === 1 && (
        <div className="px-3 py-1.5 rounded-lg bg-white/50 border border-black/5 text-[11px] text-[#55595F] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Zap size={12} className="text-amber-500 shrink-0" />
            <span><strong>Tactical Overload:</strong> Target 1–2 rep progression or +2.5kg overload on compound movements.</span>
          </div>
          <span className="hidden sm:inline font-mono text-[9px] font-semibold text-emerald-700 bg-emerald-500/10 px-1.5 py-0.5 rounded">
            Active Cycle
          </span>
        </div>
      )}

      {/* ── 4. Main Content Area ── */}
      <main className="space-y-3">
        
        {/* ─── WORKOUT PLAN VIEW ─── */}
        {activeTab === 'workout' && (
          <div className="space-y-2.5">
            {activeWeek === 1 ? (
              workouts.map((wDay) => {
                const progress = getDayProgress(wDay)
                const hasExs = wDay.exercises && wDay.exercises.length > 0
                const isExpanded = expandedDay === wDay.dayNumber

                return (
                  <div 
                    key={wDay._id || wDay.dayNumber} 
                    className="bg-white/80 backdrop-blur-md rounded-xl border border-white/90 shadow-xs overflow-hidden transition-all duration-200"
                  >
                    {/* Day Header Row */}
                    <button 
                      type="button"
                      onClick={() => setExpandedDay(isExpanded ? null : wDay.dayNumber)}
                      className="w-full flex items-center justify-between p-3 sm:p-4 hover:bg-black/[0.015] transition-colors cursor-pointer text-left"
                      aria-expanded={isExpanded}
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        {/* Day Badge */}
                        <div className="w-8 h-8 rounded-lg bg-[#0B0B0C] text-white flex flex-col items-center justify-center shrink-0">
                          <span className="text-[7px] uppercase font-mono tracking-wider text-white/60 leading-none">Day</span>
                          <span className="text-xs font-black font-syne leading-tight">{wDay.dayNumber}</span>
                        </div>

                        {/* Day Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-bold text-xs sm:text-sm text-[#0B0B0C] uppercase tracking-tight font-syne truncate">
                              {wDay.title}
                            </h3>
                            {wDay.restInterval && (
                              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/5 text-[#55595F]">
                                {wDay.restInterval}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-[#55595F] truncate">
                            <span>{wDay.exercises ? `${wDay.exercises.length} Exercises` : '0 Exercises'}</span>
                            {wDay.focus && (
                              <>
                                <span>·</span>
                                <span className="text-[#0B0B0C] font-medium truncate">{wDay.focus}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right: Progress & Arrow */}
                      <div className="flex items-center gap-2.5 shrink-0 ml-2">
                        {progress && (
                          <div className="hidden sm:flex items-center gap-2 w-24">
                            <div className="flex-1 bg-black/10 h-1.5 rounded-full overflow-hidden">
                              <div 
                                className="h-full bg-[#0B0B0C] rounded-full transition-all duration-300" 
                                style={{ width: `${progress.percent}%` }} 
                              />
                            </div>
                            <span className="text-[10px] font-bold text-[#0B0B0C] font-mono">
                              {progress.percent}%
                            </span>
                          </div>
                        )}
                        
                        <div className="p-1 rounded-md text-[#55595F] hover:text-[#0B0B0C] transition-colors">
                          <ChevronDown size={15} className={`transform transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                        </div>
                      </div>
                    </button>

                    {/* Exercise List (Expanded) */}
                    {isExpanded && (
                      <div className="border-t border-black/5 px-3 pb-3 pt-2 sm:px-4 sm:pb-4 space-y-1.5 bg-black/[0.01]">
                        {hasExs ? (
                          <>
                            <div className="space-y-1">
                              {wDay.exercises.map((ex) => (
                                <div 
                                  key={ex._id} 
                                  onClick={() => toggleExerciseCompletion(wDay._id, ex._id)}
                                  role="checkbox"
                                  aria-checked={ex.isCompleted}
                                  className={`p-2.5 rounded-lg border transition-all flex items-center justify-between gap-3 cursor-pointer hover:bg-white ${
                                    ex.isCompleted 
                                      ? 'bg-black/5 border-black/5 opacity-65' 
                                      : 'bg-white/95 border-white shadow-xs'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className={`w-4.5 h-4.5 rounded flex items-center justify-center transition-all shrink-0 ${
                                      ex.isCompleted ? 'bg-[#0B0B0C] text-white' : 'bg-white border border-black/20'
                                    }`}>
                                      {ex.isCompleted && <Check size={10} strokeWidth={3} />}
                                    </div>
                                    <div className="min-w-0">
                                      <p className={`text-xs font-bold truncate transition-colors ${ex.isCompleted ? 'text-black/40 line-through' : 'text-[#0B0B0C]'}`}>
                                        {ex.name}
                                      </p>
                                      {ex.focus && (
                                        <p className="text-[10px] text-[#55595F] truncate">
                                          {ex.focus}
                                        </p>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5 text-xs shrink-0">
                                    <span className="bg-black/5 text-[#0B0B0C] px-2 py-0.5 rounded font-mono text-[10px] font-bold">
                                      {ex.sets}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>

                            <div className="pt-1.5 flex justify-end">
                              <Link
                                to="/dashboard/progress"
                                className="px-3 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[#0B0B0C] text-white hover:bg-black/85 transition-colors shadow-xs inline-flex items-center gap-1"
                              >
                                <Dumbbell size={11} />
                                <span>Log Day {wDay.dayNumber}</span>
                                <ArrowRight size={10} />
                              </Link>
                            </div>
                          </>
                        ) : (
                          <div className="p-3 bg-white/60 border border-white/80 rounded-lg text-xs text-[#55595F]">
                            Rest day. Neurological recovery & light mobility.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })
            ) : (
              /* Week 2, 3, 4 Locked State */
              <div className="bg-white/70 backdrop-blur-md p-5 rounded-xl border border-white/80 shadow-xs text-center space-y-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#0B0B0C] text-white flex items-center justify-center mx-auto shadow-xs">
                  <Lock size={14} className="text-amber-400" />
                </div>
                <div className="max-w-xs mx-auto space-y-0.5">
                  <h3 className="text-sm font-bold font-syne text-[#0B0B0C] uppercase">
                    Week {activeWeek} Locked
                  </h3>
                  <p className="text-[11px] text-[#55595F]">
                    Complete Week {activeWeek - 1} targets to unlock progressive overload.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveWeek(1)}
                  className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#0B0B0C] text-white hover:bg-black/85 transition-all cursor-pointer inline-flex items-center gap-1"
                >
                  Return to Week 1
                </button>
              </div>
            )}
          </div>
        )}

        {/* ─── DIET PLAN VIEW ─── */}
        {activeTab === 'diet' && (
          <div className="space-y-3">
            {assignedDiets.length > 0 ? (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {assignedDiets.map(day => (
                    <button 
                      key={day.dayNumber}
                      type="button"
                      onClick={() => setActiveDietDayNumber(day.dayNumber)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                        activeDietDayNumber === day.dayNumber 
                          ? 'bg-[#0B0B0C] text-white shadow-xs' 
                          : 'bg-white/60 text-[#0B0B0C] border border-white/80 hover:bg-white'
                      }`}
                    >
                      Day {day.dayNumber} - {day.title}
                    </button>
                  ))}
                </div>

                {/* Meals List */}
                <div className="space-y-2">
                  {currentDietDay && currentDietDay.meals && currentDietDay.meals.length > 0 ? (
                    currentDietDay.meals.map((meal, i) => (
                      <div key={i} className="bg-white/80 backdrop-blur-md rounded-xl p-3 sm:p-4 border border-white/90 shadow-xs space-y-2">
                        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
                          <div className="flex items-center gap-2">
                            <div 
                              onClick={() => toggleMealCompletion(currentDietDay._id, meal._id)}
                              className={`w-4.5 h-4.5 rounded flex items-center justify-center transition-all shrink-0 cursor-pointer ${
                                meal.isCompleted ? 'bg-[#0B0B0C] text-white' : 'bg-white border border-black/15'
                              }`}
                            >
                              {meal.isCompleted && <Check size={10} strokeWidth={3} />}
                            </div>
                            <h3 className={`text-xs font-bold font-syne uppercase ${meal.isCompleted ? 'text-black/35 line-through' : 'text-[#0B0B0C]'}`}>
                              {meal.name}
                            </h3>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-[#0B0B0C] text-white">
                              {meal.calories} kcal
                            </span>
                            {meal.protein > 0 && <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold font-mono bg-blue-500/10 text-blue-800">{meal.protein}g P</span>}
                            {meal.carbs > 0 && <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold font-mono bg-amber-500/10 text-amber-800">{meal.carbs}g C</span>}
                            {meal.fat > 0 && <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold font-mono bg-emerald-500/10 text-emerald-800">{meal.fat}g F</span>}
                          </div>
                        </div>
                        <div className="p-2.5 bg-white/70 rounded-lg border border-white/80 text-[11px] text-[#55595F]">
                          {meal.foods}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="bg-white/60 rounded-xl p-4 text-center text-xs text-[#55595F]">
                      No meals scheduled for this day.
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* Minimalist Nutrition Empty State */
              <div className="bg-white/80 backdrop-blur-md p-5 rounded-xl border border-white/90 shadow-xs text-center space-y-3">
                <div className="w-9 h-9 rounded-lg bg-[#0B0B0C] text-white flex items-center justify-center mx-auto shadow-xs">
                  <Salad size={16} className="text-emerald-400" />
                </div>
                
                <div className="max-w-sm mx-auto space-y-1">
                  <h3 className="text-base font-bold font-syne uppercase tracking-tight text-[#0B0B0C]">
                    Precision Macronutrient Protocol
                  </h3>
                  <p className="text-xs text-[#55595F]">
                    Generate an instant AI diet protocol or log your food intake directly.
                  </p>
                </div>

                <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                  <Link
                    to="/free-diet-plan"
                    className="px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#0B0B0C] text-white hover:bg-black/85 transition-all shadow-xs inline-flex items-center gap-1.5"
                  >
                    <Sparkles size={12} className="text-amber-400" />
                    <span>Generate AI Diet Plan</span>
                    <ArrowRight size={11} />
                  </Link>

                  <Link
                    to="/dashboard/food-ai"
                    className="px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-white border border-black/10 text-[#0B0B0C] hover:bg-zinc-50 transition-all shadow-xs inline-flex items-center gap-1.5"
                  >
                    <Salad size={12} />
                    <span>Food AI Lens</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

      </main>

      {/* ─── ADD WORKOUT DAY MODAL (Free Users Only) ─── */}
      {isFree && (
        <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={`Create Workout Day ${newDayNum}`}>
          <form onSubmit={handleSaveDay} className="space-y-4">
            <div className="bg-white/80 border border-line text-ink-700 p-3 rounded-xl text-xs font-medium flex gap-2">
              <Info size={16} className="shrink-0 text-ink-950 mt-0.5" />
              <p>Preview Mode: Custom workout days created here are stored locally for trial preview.</p>
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <Input 
                label="Workout Title"
                placeholder="e.g. Upper Body Push"
                value={newDayTitle}
                onChange={e => setNewDayTitle(e.target.value)}
                required
              />
              <Input 
                label="Rest Interval"
                placeholder="e.g. 60-90s"
                value={newDayRest}
                onChange={e => setNewDayRest(e.target.value)}
                required
              />
            </div>

            {/* Added Exercises List */}
            {newExercises.length > 0 && (
              <div className="space-y-2 max-h-36 overflow-y-auto bg-black/5 p-3 rounded-xl border border-line">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-ink-500 block mb-1">Added Exercises</span>
                {newExercises.map((e, idx) => (
                  <div key={e.id} className="flex justify-between items-center bg-white p-2.5 rounded-lg border border-line text-xs">
                    <div>
                      <span className="font-bold text-ink-950">{idx+1}. {e.name}</span>
                      <span className="text-ink-500 ml-2 font-mono">({e.sets}x{e.reps})</span>
                    </div>
                    <button 
                      type="button" 
                      onClick={() => setNewExercises(prev => prev.filter(item => item.id !== e.id))}
                      className="text-status-danger font-bold px-2 py-0.5 text-xs hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Add Exercise Subsection */}
            <div className="bg-white/50 p-4 rounded-2xl border border-line space-y-3">
              <span className="text-[11px] font-bold text-ink-950 uppercase tracking-wider block">Add Exercise Movement</span>
              
              <Input 
                placeholder="Movement Name (e.g. Incline DB Press)"
                value={exName}
                onChange={e => setExName(e.target.value)}
              />

              <div className="grid grid-cols-3 gap-2">
                <Input 
                  type="number"
                  placeholder="Sets"
                  value={exSets}
                  onChange={e => setExSets(Number(e.target.value))}
                />
                <Input 
                  placeholder="Reps (e.g. 10-12)"
                  value={exReps}
                  onChange={e => setExReps(e.target.value)}
                />
                <Input 
                  placeholder="Rest (e.g. 60s)"
                  value={exRest}
                  onChange={e => setExRest(e.target.value)}
                />
              </div>

              <Input 
                placeholder="Biomechanics Note (e.g. Pause 1s at bottom)"
                value={exFocus}
                onChange={e => setExFocus(e.target.value)}
              />

              <Button
                type="button"
                variant="secondary"
                fullWidth
                onClick={handleAddExerciseToTempList}
              >
                + Add Movement to Day
              </Button>
            </div>

            {/* Actions */}
            <div className="pt-2 flex justify-end gap-3">
              <Button 
                type="button" 
                variant="secondary"
                onClick={() => setModalOpen(false)} 
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                variant="primary"
                disabled={!newDayTitle.trim()}
              >
                Save Workout Day
              </Button>
            </div>
          </form>
        </Modal>
      )}

    </div>
  )
}

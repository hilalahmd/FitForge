import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import {
  Search, Plus, Dumbbell, History, Trash2, Check, X,
  Calendar, Flame, Sparkles, TrendingUp
} from 'lucide-react'
import { apiClient, errorMessage } from '../../../../shared/utils/api'
import { useAuth } from '../../../../shared/context/AuthContext'
import { todayFor } from '../../utils/localDay'
import PastWorkoutsFeed from './PastWorkoutsFeed'
import CustomExerciseModal from './CustomExerciseModal'
import ExerciseHistoryModal from './ExerciseHistoryModal'
import ExerciseSelectorModal from './ExerciseSelectorModal'
import RestTimerPill from './RestTimerPill'
import { useConfirm, useToast } from '../../../../shared/context/ToastContext'
import { generateInitialSets } from './workoutUtils'

// The unsaved workout in progress is kept in localStorage so a reload does not lose it.
const LOCAL_STORAGE_WORKOUT_KEY = 'fitforge_active_workout_session_v3'

const clip = (value, max) => String(value ?? '').trim().slice(0, max)
const num = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0))

/** The workout as POST /progress/workouts accepts it (unknown fields left out). */
const toWorkoutPayload = (session, today) => {
  const title = clip(session.title, 80)
  const notes = clip(session.notes, 2000)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(session.date || '') ? session.date : today
  return {
    ...(title ? { title } : {}),
    date,
    ...(session.startTime ? { startTime: session.startTime } : {}),
    endTime: new Date().toISOString(),
    ...(notes ? { notes } : {}),
    exercises: (session.exercises || []).slice(0, 40).map(ex => ({
      ...(ex.exerciseId ? { exerciseId: clip(ex.exerciseId, 80) } : {}),
      name: clip(ex.name, 100),
      ...(ex.muscle ? { muscle: clip(ex.muscle, 40) } : {}),
      ...(ex.equipment ? { equipment: clip(ex.equipment, 40) } : {}),
      sets: (ex.sets || []).slice(0, 50).map((set, i) => ({
        setNumber: i + 1,
        weight: num(set.weight, 0, 1000),
        reps: Math.round(num(set.reps, 0, 1000)),
        isCompleted: set.isCompleted === true,
        ...(set.previous && set.previous !== '—' ? { previous: clip(set.previous, 40) } : {})
      }))
    }))
  }
}

export default function HevyWorkoutSection({ onWorkoutSaved }) {
  const confirm = useConfirm()
  const toast = useToast()
  const { user } = useAuth()
  // The in-progress draft is kept per account so a shared browser never shows someone else's workout.
  const draftKey = `${LOCAL_STORAGE_WORKOUT_KEY}:${user?._id || 'anon'}`
  const today = todayFor(user)
  const createInitialSession = () => ({
    title: "Today's Workout",
    date: today,
    startTime: new Date().toISOString(),
    exercises: [],
    notes: ''
  })

  const [exercises, setExercises] = useState([])
  const [workouts, setWorkouts] = useState([])

  // Safe initial state loaded synchronously (purging legacy mock data)
  const [activeWorkout, setActiveWorkout] = useState(() => {
    try {
      localStorage.removeItem('fitforge_active_workout_session')
      localStorage.removeItem('fitforge_active_workout_session_v2')
      localStorage.removeItem(LOCAL_STORAGE_WORKOUT_KEY)
      const saved = localStorage.getItem(draftKey)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed && Array.isArray(parsed.exercises)) {
          return {
            ...parsed,
            exercises: parsed.exercises.map(ex => ({
              ...ex,
              sets: Array.isArray(ex.sets) ? ex.sets.map(s => ({
                ...s,
                weight: Number(s.weight) || 0,
                reps: Number(s.reps) || 0
              })) : []
            }))
          }
        }
      }
    } catch {
      // Unreadable draft: start a fresh workout
    }
    return createInitialSession()
  })

  // 2 Simple Views: 'logger' | 'history'
  const [activeView, setActiveView] = useState('logger')

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const searchContainerRef = useRef(null)

  // Custom Exercise Modal
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false)

  // Show All Exercises Modal
  const [isAllExercisesModalOpen, setIsAllExercisesModalOpen] = useState(false)

  // Multi-Week Exercise Progression History Modal
  const [historyModalExercise, setHistoryModalExercise] = useState(null)

  // Coach Assigned Routine for Today
  const [coachWorkout, setCoachWorkout] = useState(null)

  // Rest Timer
  const [restTimerSeconds, setRestTimerSeconds] = useState(null)
  const [restTimerKey, setRestTimerKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)

  // 1. Fetch Exercises & Past Workouts
  const fetchData = () => Promise.allSettled([
    apiClient.get('/progress/exercises'),
    apiClient.get('/progress/workouts'),
    apiClient.get('/workouts/today')
  ])

  const applyData = useCallback(([exRes, workRes, coachRes]) => {
    if (exRes.status === 'fulfilled') {
      setExercises(Array.isArray(exRes.value.data.exercises) ? exRes.value.data.exercises : [])
    }
    if (workRes.status === 'fulfilled') {
      setWorkouts(Array.isArray(workRes.value.data.workouts) ? workRes.value.data.workouts : [])
    }
    // The coach's routine is optional: no plan simply means no "Load routine" banner.
    setCoachWorkout(coachRes.status === 'fulfilled' ? coachRes.value.data.data || null : null)

    const failed = [exRes, workRes].find(r => r.status === 'rejected')
    setLoadError(failed ? errorMessage(failed.reason, 'Could not load the exercise library or your workout history.') : '')
    setLoading(false)
  }, [])

  useEffect(() => {
    let alive = true
    Promise.allSettled([
      apiClient.get('/progress/exercises'),
      apiClient.get('/progress/workouts'),
      apiClient.get('/workouts/today')
    ]).then(results => { if (alive) applyData(results) })
    return () => { alive = false }
  }, [applyData])

  const retryLoad = () => { setLoading(true); setLoadError(''); fetchData().then(applyData) }

  // 2. Sync active workout to localStorage
  const handleUpdateActiveWorkout = (updated) => {
    const safeUpdated = updated || createInitialSession()
    setActiveWorkout(safeUpdated)
    try {
      if (safeUpdated.exercises && safeUpdated.exercises.length > 0) {
        localStorage.setItem(draftKey, JSON.stringify(safeUpdated))
      } else {
        localStorage.removeItem(draftKey)
      }
    } catch {
      // Storage full or unavailable: the workout still works in memory
    }
  }

  // Close search dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setIsSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // 3. Live Search Results (matches name or muscle)
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return []
    const q = searchQuery.toLowerCase().trim()
    return exercises
      .filter(ex => ex?.name?.toLowerCase().includes(q) || ex?.muscle?.toLowerCase().includes(q) || ex?.primaryMuscle?.toLowerCase().includes(q))
      .slice(0, 10)
  }, [exercises, searchQuery])

  // 4. Safe references for current exercises list
  const currentExercises = Array.isArray(activeWorkout?.exercises) ? activeWorkout.exercises : []

  // 5. Add Exercise to Active Workout (Defaults to real 0 kg and 0 reps)
  const handleAddExercise = (exercise) => {
    if (!exercise || !exercise.name) return
    const current = activeWorkout || createInitialSession()

    const alreadyIndex = currentExercises.findIndex(
      e => e?.name?.toLowerCase() === exercise.name.toLowerCase()
    )

    if (alreadyIndex >= 0) {
      toast.info(`"${exercise.name}" is already in your workout list.`)
      setSearchQuery('')
      setIsSearchOpen(false)
      return
    }

    // Auto-fetch real previous session from past workouts
    const { sets, lastDate } = generateInitialSets(exercise.name, workouts)

    const exerciseEntry = {
      exerciseId: exercise.id || exercise.name,
      name: exercise.name,
      muscle: exercise.muscle || 'General',
      equipment: exercise.equipment || 'Barbell',
      lastPerformedDate: lastDate,
      sets: Array.isArray(sets) ? sets : []
    }

    const updated = {
      ...current,
      exercises: [...currentExercises, exerciseEntry]
    }

    handleUpdateActiveWorkout(updated)
    setSearchQuery('')
    setIsSearchOpen(false)
    toast.success(`Added ${exercise.name}`)
  }

  // 6. Handle Set Inputs Change
  const handleSetChange = (exIndex, setIndex, field, value) => {
    const updated = { ...activeWorkout }
    if (updated.exercises?.[exIndex]?.sets?.[setIndex]) {
      updated.exercises[exIndex].sets[setIndex][field] = value
      handleUpdateActiveWorkout(updated)
    }
  }

  // 7. Micro-Steppers for Weight & Reps
  const handleStepWeight = (exIndex, setIndex, delta) => {
    const updated = { ...activeWorkout }
    const targetSet = updated.exercises?.[exIndex]?.sets?.[setIndex]
    if (targetSet) {
      const current = Number(targetSet.weight) || 0
      targetSet.weight = Math.max(0, Math.round((current + delta) * 10) / 10)
      handleUpdateActiveWorkout(updated)
    }
  }

  const handleStepReps = (exIndex, setIndex, delta) => {
    const updated = { ...activeWorkout }
    const targetSet = updated.exercises?.[exIndex]?.sets?.[setIndex]
    if (targetSet) {
      const current = Number(targetSet.reps) || 0
      targetSet.reps = Math.max(0, current + delta)
      handleUpdateActiveWorkout(updated)
    }
  }

  // 8. Toggle Complete Set
  const handleToggleComplete = (exIndex, setIndex) => {
    const updated = { ...activeWorkout }
    const targetSet = updated.exercises?.[exIndex]?.sets?.[setIndex]
    if (targetSet) {
      const next = !targetSet.isCompleted
      targetSet.isCompleted = next
      handleUpdateActiveWorkout(updated)

      if (next) {
        setRestTimerSeconds(90) // Auto 90s rest timer
        setRestTimerKey(k => k + 1) // restart the timer on every completed set
      }
    }
  }

  // 9. Add Set (Starts clean with 0 weight, 0 reps)
  const handleAddSet = (exIndex) => {
    const updated = { ...activeWorkout }
    const ex = updated.exercises?.[exIndex]
    if (!ex) return

    const sets = Array.isArray(ex.sets) ? ex.sets : []
    const lastSet = sets[sets.length - 1]

    const newSet = {
      setNumber: sets.length + 1,
      weight: 0,
      reps: 0,
      isCompleted: false,
      previous: lastSet?.previous || '—',
      previousWeight: lastSet?.previousWeight || null,
      previousReps: lastSet?.previousReps || null
    }

    ex.sets = [...sets, newSet]
    handleUpdateActiveWorkout(updated)
  }

  // 10. Delete Set
  const handleDeleteSet = (exIndex, setIndex) => {
    const updated = { ...activeWorkout }
    const ex = updated.exercises?.[exIndex]
    if (ex && Array.isArray(ex.sets)) {
      ex.sets.splice(setIndex, 1)
      ex.sets.forEach((s, idx) => {
        s.setNumber = idx + 1
      })
      handleUpdateActiveWorkout(updated)
    }
  }

  // 11. Remove Exercise
  const handleRemoveExercise = async (exIndex) => {
    const ok = await confirm({
      title: 'Remove Exercise?',
      message: 'Remove this exercise and all recorded sets from today’s workout?',
      confirmText: 'Remove',
      cancelText: 'Keep',
      type: 'danger'
    })
    if (ok) {
      const updated = { ...activeWorkout }
      if (Array.isArray(updated.exercises)) {
        updated.exercises.splice(exIndex, 1)
        handleUpdateActiveWorkout(updated)
      }
    }
  }

  // 12. Save & Finish Workout
  const handleFinishWorkout = async () => {
    if (!currentExercises.length) {
      toast.error('Search and add at least one exercise before saving your workout.')
      return
    }

    if (saving) return
    try {
      setSaving(true)
      // The server computes the duration from startTime and endTime.
      const { data } = await apiClient.post('/progress/workouts', toWorkoutPayload(activeWorkout, today))
      setWorkouts(prev => [data.workout, ...prev])
      handleUpdateActiveWorkout(createInitialSession())
      setRestTimerSeconds(null)
      setActiveView('history')

      if (data.prBadges && data.prBadges.length > 0) {
        toast.success(`New personal record: ${data.prBadges[0]}`)
      } else {
        toast.success('Workout saved to history.')
      }

      if (onWorkoutSaved) onWorkoutSaved()
    } catch (err) {
      toast.error(errorMessage(err, 'Could not save your workout. It is still here; try again.'))
    } finally {
      setSaving(false)
    }
  }

  // 12.5 Load Coach's Assigned Routine for Today
  const handleLoadCoachRoutine = () => {
    if (!coachWorkout || !Array.isArray(coachWorkout.exercises) || coachWorkout.exercises.length === 0) {
      toast.info('No coach assigned routine found for today.')
      return
    }

    const parsedExercises = coachWorkout.exercises.map(ex => {
      let numSets = 3
      let repsCount = 10
      if (typeof ex.sets === 'string') {
        const match = ex.sets.match(/(\d+)\s*x\s*(\d+)/i)
        if (match) {
          numSets = parseInt(match[1]) || 3
          repsCount = parseInt(match[2]) || 10
        } else {
          numSets = parseInt(ex.sets) || 3
        }
      }

      const { sets: initialSets, lastDate } = generateInitialSets(ex.name, workouts)

      const sets = []
      for (let i = 0; i < numSets; i++) {
        const prevSet = initialSets[i]
        sets.push({
          setNumber: i + 1,
          weight: 0,
          reps: repsCount,
          isCompleted: false,
          previous: prevSet?.previous || '—',
          previousWeight: prevSet?.previousWeight || null,
          previousReps: prevSet?.previousReps || null
        })
      }

      return {
        exerciseId: ex._id || ex.name,
        name: ex.name,
        muscle: 'General',
        equipment: 'Barbell',
        lastPerformedDate: lastDate,
        sets
      }
    })

    const updated = {
      title: coachWorkout.title || "Coach's Routine",
      date: today,
      startTime: new Date().toISOString(),
      exercises: parsedExercises,
      notes: ''
    }

    handleUpdateActiveWorkout(updated)
    toast.success(`Loaded "${coachWorkout.title}" from your coach!`)
  }

  // 13. Clear / Reset Workout (Wipes all uncompleted dummy data completely)
  const handleClearWorkout = async () => {
    const ok = await confirm({
      title: 'Clear Current Workout?',
      message: 'This will reset all exercises and uncompleted sets to 0.',
      confirmText: 'Clear All',
      cancelText: 'Cancel',
      type: 'danger'
    })
    if (ok) {
      handleUpdateActiveWorkout(createInitialSession())
      setRestTimerSeconds(null)
      toast.info('Workout reset to 0.')
    }
  }

  // 14. Delete Past Workout
  const handleDeletePastWorkout = async (id) => {
    const ok = await confirm({
      title: 'Delete Past Workout?',
      message: 'This record will be permanently deleted from your progression history.',
      confirmText: 'Delete',
      cancelText: 'Keep',
      type: 'danger'
    })
    if (!ok) return

    try {
      await apiClient.delete(`/progress/workouts/${id}`)
      setWorkouts(prev => prev.filter(w => w._id !== id))
      toast.success('Workout deleted.')
      if (onWorkoutSaved) onWorkoutSaved()
    } catch (err) {
      toast.error(errorMessage(err, 'Could not delete that workout.'))
    }
  }

  // Safe Calculations
  const totalSets = currentExercises.reduce(
    (acc, ex) => acc + (Array.isArray(ex?.sets) ? ex.sets.length : 0), 0
  )
  const completedSets = currentExercises.reduce(
    (acc, ex) => acc + (Array.isArray(ex?.sets) ? ex.sets.filter(s => s?.isCompleted).length : 0), 0
  )
  const totalVolume = currentExercises.reduce(
    (acc, ex) => acc + (Array.isArray(ex?.sets) 
      ? ex.sets.filter(s => s?.isCompleted).reduce((sAcc, s) => sAcc + ((Number(s?.weight) || 0) * (Number(s?.reps) || 0)), 0) 
      : 0), 0
  )

  return (
    <div className="space-y-6 max-w-5xl mx-auto">

      {/* ─── TOP HEADER & TABS ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-zinc-200">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-black font-syne tracking-tight">
            Workout Tracker
          </h2>
          <p className="text-xs text-zinc-500 font-medium mt-0.5">
            Search any exercise, enter your real weights & reps, and track your progression simply.
          </p>
        </div>

        {/* 2 Simple Tabs: Log Today vs History + Progress Shortcut */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex p-1 bg-zinc-100 rounded-xl gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setActiveView('logger')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeView === 'logger'
                  ? 'bg-white text-black shadow-xs'
                  : 'text-zinc-500 hover:text-black'
              }`}
            >
              <Dumbbell size={14} />
              Log Workout {currentExercises.length > 0 && `(${currentExercises.length})`}
            </button>

            <button
              type="button"
              onClick={() => setActiveView('history')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeView === 'history'
                  ? 'bg-white text-black shadow-xs'
                  : 'text-zinc-500 hover:text-black'
              }`}
            >
              <History size={14} />
              Past History ({workouts.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setHistoryModalExercise(currentExercises[0]?.name || exercises[0]?.name || 'Bench Press (Barbell)')}
            className="px-3.5 py-2 bg-white hover:bg-zinc-100 border border-zinc-200 hover:border-black rounded-xl text-xs font-bold text-zinc-800 transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs active:scale-95"
            title="Inspect multi-week progression for any exercise"
          >
            <TrendingUp size={14} className="text-emerald-600" />
            Exercise Progression
          </button>
        </div>
      </div>

      {/* ─── REST TIMER PILL (FLOATING WHEN ACTIVE) ─── */}
      {restTimerSeconds !== null && (
        <RestTimerPill
          key={restTimerKey}
          initialSeconds={restTimerSeconds}
          onComplete={() => {
            toast.info('Rest time is over. Time for the next set.')
            setRestTimerSeconds(null)
          }}
          onClose={() => setRestTimerSeconds(null)}
        />
      )}

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700" role="alert">
          <span>{loadError}</span>
          <button type="button" onClick={retryLoad} className="px-3 py-1.5 rounded-lg bg-white border border-red-200 font-bold text-red-700 hover:bg-red-100 cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* ─── TAB 1: WORKOUT LOGGER ─── */}
      {activeView === 'logger' && (
        <div className="space-y-6">

          {/* ── 1. PROMINENT SEARCH BAR & CUSTOM EXERCISE BUTTON ── */}
          <div className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              
              {/* Instant Search Bar */}
              <div className="relative flex-1" ref={searchContainerRef}>
                <div className="relative">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    aria-label="Search exercises"
                    placeholder={loading ? 'Loading exercise library…' : 'Search exercise to add (e.g. Bench Press, Squat, Bicep Curl)...'}
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value)
                      setIsSearchOpen(true)
                    }}
                    onFocus={() => setIsSearchOpen(true)}
                    className="w-full pl-10 pr-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl text-xs sm:text-sm font-semibold text-black placeholder:text-zinc-400 focus:bg-white focus:outline-none focus:border-black transition-all shadow-2xs"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-black p-1 cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Instant Live Search Results Dropdown */}
                {isSearchOpen && searchQuery.trim().length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-zinc-200 rounded-xl shadow-lg z-50 max-h-72 overflow-y-auto divide-y divide-zinc-100">
                    {searchResults.length === 0 ? (
                      <div className="p-4 text-center space-y-2">
                        <p className="text-xs text-zinc-500 font-medium">
                          No exercises matching <span className="font-bold text-black">"{searchQuery}"</span>
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setIsSearchOpen(false)
                            setIsCustomModalOpen(true)
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-black text-white rounded-lg text-xs font-bold hover:bg-zinc-800 transition-colors cursor-pointer"
                        >
                          <Plus size={13} /> Create "{searchQuery}" as Custom Exercise
                        </button>
                      </div>
                    ) : (
                      searchResults.map((ex) => (
                        <div
                          key={ex.id || ex.name}
                          onClick={() => handleAddExercise(ex)}
                          className="p-3 hover:bg-zinc-50 transition-colors cursor-pointer flex items-center justify-between gap-3 group"
                        >
                          <div className="min-w-0">
                            <h4 className="text-xs sm:text-sm font-bold text-black group-hover:text-black truncate">
                              {ex.name}
                            </h4>
                            <p className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">
                              {ex.muscle} • {ex.equipment}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setHistoryModalExercise(ex.name)
                              }}
                              className="p-1.5 text-zinc-400 hover:text-black hover:bg-zinc-200 rounded-lg transition-colors cursor-pointer"
                              title="View history"
                              aria-label={`View history for ${ex.name}`}
                            >
                              <TrendingUp size={13} className="text-emerald-600" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleAddExercise(ex)
                              }}
                              className="px-2.5 py-1 bg-zinc-100 group-hover:bg-black group-hover:text-white rounded-lg text-xs font-bold text-black transition-colors shrink-0"
                            >
                              + Add
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Show All Exercises Library Button */}
              <button
                type="button"
                onClick={() => setIsAllExercisesModalOpen(true)}
                className="px-4 py-3 bg-black hover:bg-zinc-800 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-xs active:scale-95"
              >
                <Dumbbell size={15} />
                Show All Exercises
              </button>

              {/* + Create Custom Exercise Button */}
              <button
                type="button"
                onClick={() => setIsCustomModalOpen(true)}
                className="px-4 py-3 bg-zinc-100 hover:bg-zinc-200 text-black rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer shadow-2xs active:scale-95"
              >
                <Plus size={15} strokeWidth={2.5} />
                Custom Exercise
              </button>
            </div>
          </div>

          {/* ── 2. WORKOUT SESSION HEADER (TITLE, DATE, LIVE STATS) ── */}
          <div className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-zinc-100">
              <div className="flex-1 min-w-0 space-y-1">
                <input
                  type="text"
                  aria-label="Workout title"
                  maxLength={80}
                  value={activeWorkout?.title ?? "Today's Workout"}
                  onChange={(e) => handleUpdateActiveWorkout({ ...activeWorkout, title: e.target.value })}
                  placeholder="Workout Title (e.g. Chest & Arms)"
                  className="text-lg sm:text-xl font-black text-black font-syne bg-transparent border-none focus:outline-none p-0 w-full"
                />

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <div className="flex items-center gap-1 bg-zinc-100 text-zinc-700 px-2.5 py-0.5 rounded-lg text-[11px] font-bold">
                    <Calendar size={12} />
                    <input
                      type="date"
                      aria-label="Workout date"
                      max={today}
                      value={activeWorkout?.date || today}
                      onChange={(e) => handleUpdateActiveWorkout({ ...activeWorkout, date: e.target.value })}
                      className="bg-transparent border-none focus:outline-none cursor-pointer p-0 text-[11px] font-bold text-zinc-800"
                    />
                  </div>

                  <span className="text-zinc-300">•</span>
                  <span className="text-[11px] font-bold text-zinc-700">
                    {completedSets}/{totalSets} Sets Done
                  </span>

                  <span className="text-zinc-300">•</span>
                  <span className="text-[11px] font-bold text-zinc-700">
                    {totalVolume.toLocaleString()} kg Total Volume
                  </span>
                </div>
              </div>

              {/* Top Quick Actions */}
              <div className="flex items-center gap-2 shrink-0">
                {currentExercises.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearWorkout}
                    className="px-3 py-1.5 text-xs font-bold text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                  >
                    Clear All
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleFinishWorkout}
                  disabled={!currentExercises.length || saving}
                  className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-black tracking-wide transition-all shadow-xs cursor-pointer ${
                    currentExercises.length > 0
                      ? 'bg-black hover:bg-zinc-800 text-white active:scale-95'
                      : 'bg-zinc-200 text-zinc-400 cursor-not-allowed'
                  }`}
                >
                  <Check size={14} strokeWidth={3} /> {saving ? 'Saving…' : 'Save Workout'}
                </button>
              </div>
            </div>

            {/* ── Coach Routine Quick-Load Banner ── */}
            {coachWorkout && Array.isArray(coachWorkout.exercises) && coachWorkout.exercises.length > 0 && (
              <div className="p-4 bg-zinc-900 text-white rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm border border-zinc-800">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0 text-white">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider bg-white text-black px-2 py-0.5 rounded-full">
                        Coach Prescribed
                      </span>
                      <span className="text-xs font-bold text-zinc-300">
                        {coachWorkout.title || "Today's Session"}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {coachWorkout.exercises.map(e => e.name).slice(0, 3).join(', ')}
                      {coachWorkout.exercises.length > 3 ? ` +${coachWorkout.exercises.length - 3} more` : ''} ({coachWorkout.exercises.length} movements)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLoadCoachRoutine}
                  className="px-4 py-2 bg-white hover:bg-zinc-100 text-black rounded-lg text-xs font-black transition-all flex items-center gap-1.5 shrink-0 shadow-sm cursor-pointer active:scale-95"
                >
                  <Sparkles size={13} /> Load Routine
                </button>
              </div>
            )}

            {/* ── 3. LIST OF ADDED EXERCISES & SET TABLES ── */}
            {currentExercises.length === 0 ? (
              <div className="py-12 text-center bg-zinc-50/60 rounded-xl border border-dashed border-zinc-200 p-6 space-y-2">
                <div className="w-10 h-10 rounded-full bg-white border border-zinc-200 flex items-center justify-center mx-auto text-zinc-400">
                  <Dumbbell size={18} />
                </div>
                <h4 className="text-sm font-bold text-black font-syne">
                  No exercises in this workout yet
                </h4>
                <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                  Search an exercise above, tap "Show All Exercises", or load your coach's routine to begin logging sets.
                </p>
              </div>
            ) : (
              <div className="space-y-4 pt-1">
                {currentExercises.map((ex, exIndex) => {
                  const sets = Array.isArray(ex?.sets) ? ex.sets : []
                  return (
                    <div
                      key={ex.exerciseId || `${ex.name}-${exIndex}`}
                      className="border border-zinc-200 rounded-xl p-4 sm:p-5 bg-white shadow-2xs space-y-3"
                    >
                      {/* Exercise Header */}
                      <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-800 shrink-0">
                            <Dumbbell size={14} />
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-sm sm:text-base font-black text-black font-syne truncate">
                              {ex.name}
                            </h4>
                            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                              {ex.muscle} • {ex.equipment}
                              {ex.lastPerformedDate && (
                                <span className="text-zinc-600 font-bold normal-case ml-2">
                                  (Last session: {ex.lastPerformedDate})
                                </span>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setHistoryModalExercise(ex.name)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-zinc-100 hover:bg-black hover:text-white rounded-lg text-[11px] font-bold text-zinc-700 transition-colors cursor-pointer group"
                            title="View multi-week progression history"
                          >
                            <TrendingUp size={12} className="text-emerald-600 group-hover:text-white" />
                            Multi-Week Progress
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemoveExercise(exIndex)}
                            className="p-1.5 text-zinc-400 hover:text-red-500 rounded-lg transition-colors cursor-pointer"
                            title="Remove exercise"
                            aria-label={`Remove ${ex.name}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Set Table with Real Previous Week Record */}
                      <div className="overflow-x-auto -mx-1 sm:mx-0">
                        <table className="w-full text-left text-xs min-w-[360px]">
                          <thead>
                            <tr className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 border-b border-zinc-200">
                              <th className="pb-2 px-2 w-10 text-center">Set</th>
                              <th className="pb-2 px-2 w-32">Previous (Last Time)</th>
                              <th className="pb-2 px-2">Weight (kg)</th>
                              <th className="pb-2 px-2">Reps</th>
                              <th className="pb-2 px-2 w-24 text-center">Overload</th>
                              <th className="pb-2 px-2 w-16 text-center">Done</th>
                              <th className="pb-2 px-1 w-6"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100">
                            {sets.map((set, sIndex) => {
                              const isDone = Boolean(set?.isCompleted)

                              // Real-time progressive overload calculation
                              const prevW = Number(set?.previousWeight)
                              const prevR = Number(set?.previousReps)
                              const curW = Number(set?.weight) || 0
                              const curR = Number(set?.reps) || 0

                              let overloadBadge = null
                              if (prevW > 0) {
                                if (curW > prevW) {
                                  const diff = Math.round((curW - prevW) * 10) / 10
                                  overloadBadge = { type: 'weight', text: `+${diff} kg` }
                                } else if (curW === prevW && curR > prevR) {
                                  overloadBadge = { type: 'reps', text: `+${curR - prevR} rep` }
                                }
                              }

                              return (
                                <tr
                                  key={sIndex}
                                  className={`transition-colors ${
                                    isDone ? 'bg-zinc-100/70 font-semibold' : 'hover:bg-zinc-50/50'
                                  }`}
                                >
                                  {/* Set Number */}
                                  <td className="py-2.5 px-2 text-center font-bold text-black">
                                    {set.setNumber || sIndex + 1}
                                  </td>

                                  {/* Previous Week Record (Pure Real Data from MongoDB, never dummy) */}
                                  <td className="py-2.5 px-2 text-[11px] font-medium select-none truncate">
                                    <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 font-bold border border-zinc-200/60 inline-block">
                                      {set.previous && set.previous !== '-' ? set.previous : '— (First Time)'}
                                    </span>
                                  </td>

                                  {/* Weight with Stepper: 0 placeholder, no dummy numbers */}
                                  <td className="py-2.5 px-2">
                                    <div className="inline-flex items-center gap-1 bg-zinc-50 border border-zinc-200 rounded-lg p-0.5">
                                      <button
                                        type="button"
                                        onClick={() => handleStepWeight(exIndex, sIndex, -2.5)}
                                        className="w-5 h-6 text-zinc-500 hover:text-black hover:bg-white rounded flex items-center justify-center font-bold text-[10px] transition-colors cursor-pointer"
                                        title="-2.5kg"
                                        aria-label={`Set ${sIndex + 1}: decrease weight by 2.5 kg`}
                                      >
                                        -
                                      </button>
                                      <input
                                        type="number"
                                        step="0.5"
                                        min="0"
                                        max="1000"
                                        aria-label={`Set ${sIndex + 1} weight in kg`}
                                        placeholder="0"
                                        value={Number(set.weight) === 0 ? '' : set.weight}
                                        onChange={(e) => {
                                          const val = e.target.value
                                          handleSetChange(exIndex, sIndex, 'weight', val === '' ? 0 : Number(val))
                                        }}
                                        className="w-14 bg-transparent text-center font-black text-black text-xs focus:outline-none placeholder:text-zinc-300"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleStepWeight(exIndex, sIndex, +2.5)}
                                        className="w-5 h-6 text-zinc-500 hover:text-black hover:bg-white rounded flex items-center justify-center font-bold text-[10px] transition-colors cursor-pointer"
                                        title="+2.5kg"
                                        aria-label={`Set ${sIndex + 1}: increase weight by 2.5 kg`}
                                      >
                                        +
                                      </button>
                                    </div>
                                  </td>

                                  {/* Reps with Stepper: 0 placeholder, no dummy numbers */}
                                  <td className="py-2.5 px-2">
                                    <div className="inline-flex items-center gap-1 bg-zinc-50 border border-zinc-200 rounded-lg p-0.5">
                                      <button
                                        type="button"
                                        onClick={() => handleStepReps(exIndex, sIndex, -1)}
                                        className="w-5 h-6 text-zinc-500 hover:text-black hover:bg-white rounded flex items-center justify-center font-bold text-[10px] transition-colors cursor-pointer"
                                        title="-1 rep"
                                        aria-label={`Set ${sIndex + 1}: one rep fewer`}
                                      >
                                        -
                                      </button>
                                      <input
                                        type="number"
                                        min="0"
                                        max="1000"
                                        aria-label={`Set ${sIndex + 1} reps`}
                                        placeholder="0"
                                        value={Number(set.reps) === 0 ? '' : set.reps}
                                        onChange={(e) => {
                                          const val = e.target.value
                                          handleSetChange(exIndex, sIndex, 'reps', val === '' ? 0 : parseInt(val, 10) || 0)
                                        }}
                                        className="w-10 bg-transparent text-center font-black text-black text-xs focus:outline-none placeholder:text-zinc-300"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleStepReps(exIndex, sIndex, +1)}
                                        className="w-5 h-6 text-zinc-500 hover:text-black hover:bg-white rounded flex items-center justify-center font-bold text-[10px] transition-colors cursor-pointer"
                                        title="+1 rep"
                                        aria-label={`Set ${sIndex + 1}: one rep more`}
                                      >
                                        +
                                      </button>
                                    </div>
                                  </td>

                                  {/* Progressive Overload Indicator */}
                                  <td className="py-2.5 px-2 text-center">
                                    {overloadBadge ? (
                                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        <Flame size={11} className="text-amber-500 shrink-0" />
                                        {overloadBadge.text}
                                      </span>
                                    ) : (
                                      <span className="text-zinc-300 text-[10px]">—</span>
                                    )}
                                  </td>

                                  {/* Done Checkmark */}
                                  <td className="py-2.5 px-2 text-center">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleComplete(exIndex, sIndex)}
                                      className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all cursor-pointer mx-auto ${
                                        isDone
                                          ? 'bg-black text-white shadow-xs'
                                          : 'bg-white border border-zinc-200 text-zinc-300 hover:text-black hover:border-black'
                                      }`}
                                      title={isDone ? 'Mark as incomplete' : 'Mark set as completed'}
                                      aria-label={`Set ${sIndex + 1} done`}
                                      aria-pressed={isDone}
                                    >
                                      <Check size={14} strokeWidth={isDone ? 3 : 2} />
                                    </button>
                                  </td>

                                  {/* Delete Set */}
                                  <td className="py-2.5 px-1 text-center">
                                    {sets.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteSet(exIndex, sIndex)}
                                        className="p-1 text-zinc-300 hover:text-red-500 rounded transition-colors cursor-pointer"
                                        title="Delete set"
                                        aria-label={`Delete set ${sIndex + 1}`}
                                      >
                                        <X size={12} />
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Add Set & Exercise Volume Footer */}
                      <div className="pt-1 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => handleAddSet(exIndex)}
                          className="px-3 py-1.5 bg-zinc-50 border border-zinc-200 hover:bg-zinc-100 text-black rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus size={13} strokeWidth={2.5} /> Add Set
                        </button>

                        <span className="text-[11px] font-semibold text-zinc-400">
                          Volume: {sets.filter(s => s?.isCompleted).reduce((sum, s) => sum + ((Number(s?.weight) || 0) * (Number(s?.reps) || 0)), 0).toLocaleString()} kg
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Bottom Final Save Section */}
            {currentExercises.length > 0 && (
              <div className="pt-4 border-t border-zinc-100 flex flex-col sm:flex-row items-center justify-between gap-3">
                <input
                  type="text"
                  aria-label="Workout notes"
                  maxLength={2000}
                  placeholder="Workout notes (e.g. Great energy today, progressive overload on bench)..."
                  value={activeWorkout?.notes || ''}
                  onChange={(e) => handleUpdateActiveWorkout({ ...activeWorkout, notes: e.target.value })}
                  className="w-full sm:flex-1 px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs text-black focus:bg-white focus:outline-none focus:border-black transition-colors"
                />

                <button
                  type="button"
                  onClick={handleFinishWorkout}
                  disabled={saving}
                  className="w-full sm:w-auto px-8 py-3 bg-black hover:bg-zinc-800 text-white rounded-full text-xs font-black uppercase tracking-wider transition-all shadow-sm active:scale-95 cursor-pointer text-center shrink-0"
                >
                  Save & Finish Workout ({completedSets}/{totalSets} Sets) →
                </button>
              </div>
            )}
          </div>

        </div>
      )}

      {/* ─── TAB 2: PAST WORKOUT HISTORY ─── */}
      {activeView === 'history' && (
        <PastWorkoutsFeed
          workouts={workouts}
          onDeleteWorkout={handleDeletePastWorkout}
          onViewExerciseHistory={(name) => setHistoryModalExercise(name)}
        />
      )}

      {/* ─── ALL EXERCISES SELECTOR MODAL ─── */}
      <ExerciseSelectorModal
        isOpen={isAllExercisesModalOpen}
        onClose={() => setIsAllExercisesModalOpen(false)}
        exercises={exercises}
        onSelectExercise={handleAddExercise}
        onOpenCustomModal={() => setIsCustomModalOpen(true)}
        alreadyAddedNames={currentExercises.map(e => e.name)}
      />

      {/* ─── CUSTOM EXERCISE CREATION MODAL ─── */}
      <CustomExerciseModal
        isOpen={isCustomModalOpen}
        onClose={() => setIsCustomModalOpen(false)}
        onExerciseCreated={(newEx) => {
          setExercises(prev => [newEx, ...prev])
          handleAddExercise(newEx)
          toast.success(`Custom exercise "${newEx.name}" created and added!`)
        }}
      />

      {/* ─── MULTI-WEEK EXERCISE PROGRESSION HISTORY MODAL ─── */}
      <ExerciseHistoryModal
        isOpen={Boolean(historyModalExercise)}
        onClose={() => setHistoryModalExercise(null)}
        exerciseName={historyModalExercise}
        allExercises={exercises}
        onSelectExercise={(name) => setHistoryModalExercise(name)}
      />

    </div>
  )
}

import { useState, useEffect, useCallback } from 'react'
import { ChevronDown, Plus, Check, Dumbbell, Salad, ArrowRight, Sparkles, AlertCircle, ClipboardList, Trash2 } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import EmptyState from '../../../shared/components/EmptyState'
import { SkeletonCard } from '../../../shared/components/Skeleton'
import { Input } from '../../../shared/components/Input'
import { useAuth } from '../../../shared/context/AuthContext'
import { useToast } from '../../../shared/context/ToastContext'
import { apiClient, errorMessage } from '../../../shared/utils/api'

const MAX_EXERCISES = 30

export default function MyPlansPage() {
  const { user } = useAuth()
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') === 'diet' ? 'diet' : 'workout')
  const [expandedDay, setExpandedDay] = useState(null)

  const [plan, setPlan] = useState(null)
  const [workouts, setWorkouts] = useState([])
  const [diets, setDiets] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [activeDietDayNumber, setActiveDietDayNumber] = useState(null)
  const [busyId, setBusyId] = useState(null)

  // ─── Add-day modal ───
  const [modalOpen, setModalOpen] = useState(false)
  const [newDayTitle, setNewDayTitle] = useState('')
  const [newExercises, setNewExercises] = useState([])
  const [exName, setExName] = useState('')
  const [exSets, setExSets] = useState('3 x 10')
  const [exWeight, setExWeight] = useState('')
  const [modalError, setModalError] = useState('')
  const [savingDay, setSavingDay] = useState(false)

  const applyPlan = useCallback((data) => {
    const sortedWorkouts = [...(data.workouts || [])].sort((a, b) => a.dayNumber - b.dayNumber)
    const sortedDiets = [...(data.diets || [])].sort((a, b) => a.dayNumber - b.dayNumber)
    setPlan(data.plan || null)
    setWorkouts(sortedWorkouts)
    setDiets(sortedDiets)
    setActiveDietDayNumber(prev => (sortedDiets.some(d => d.dayNumber === prev) ? prev : sortedDiets[0]?.dayNumber ?? null))
    setExpandedDay(prev => prev ?? (sortedWorkouts.find(w => !w.isCompleted) || sortedWorkouts[0])?.dayNumber ?? null)
    setLoadError('')
    setLoading(false)
  }, [])

  const applyError = useCallback((err) => {
    setLoadError(errorMessage(err, 'Could not load your plan.'))
    setLoading(false)
  }, [])

  const loadPlan = useCallback(
    () => apiClient.get('/workouts/my-plan').then(({ data }) => applyPlan(data), applyError),
    [applyPlan, applyError]
  )

  useEffect(() => {
    let alive = true
    apiClient.get('/workouts/my-plan').then(
      ({ data }) => { if (alive) applyPlan(data) },
      (err) => { if (alive) applyError(err) }
    )
    return () => { alive = false }
  }, [applyPlan, applyError])

  const retry = () => { setLoading(true); setLoadError(''); loadPlan() }

  // Clients may add their own days only to a self-made plan (or start one); a coach's plan is the coach's to edit.
  const canAddDay = !plan || plan.type === 'custom'
  const isCoachPlan = Boolean(plan && plan.type !== 'custom')
  const coachName = user?.assignedTrainer?.name

  const openModal = () => {
    setNewDayTitle('')
    setNewExercises([])
    setExName('')
    setExSets('3 x 10')
    setExWeight('')
    setModalError('')
    setModalOpen(true)
  }

  const handleAddExerciseToTempList = () => {
    const name = exName.trim()
    const sets = exSets.trim()
    if (!name) { setModalError('Enter the exercise name.'); return }
    if (!sets) { setModalError('Enter sets and reps, for example "3 x 10".'); return }
    if (newExercises.length >= MAX_EXERCISES) { setModalError(`A day can have up to ${MAX_EXERCISES} exercises.`); return }
    setNewExercises(prev => [...prev, { key: `${Date.now()}-${prev.length}`, name, sets, weight: exWeight.trim() }])
    setExName('')
    setExWeight('')
    setModalError('')
  }

  const handleSaveDay = async (e) => {
    e.preventDefault()
    const title = newDayTitle.trim()
    if (!title) { setModalError('Give the day a title.'); return }
    if (newExercises.length === 0) { setModalError('Add at least one exercise.'); return }
    try {
      setSavingDay(true)
      await apiClient.post('/workouts/custom-day', {
        title,
        exercises: newExercises.map(ex => ({ name: ex.name, sets: ex.sets, ...(ex.weight ? { weight: ex.weight } : {}) }))
      })
      setModalOpen(false)
      toast.success(`Added "${title}" to your plan.`)
      await loadPlan()
    } catch (err) {
      setModalError(errorMessage(err, 'Could not save this day.'))
    } finally {
      setSavingDay(false)
    }
  }

  const toggleExerciseCompletion = async (workoutId, exerciseId) => {
    if (busyId) return
    try {
      setBusyId(exerciseId)
      const { data } = await apiClient.patch('/workouts/toggle-exercise', { workoutId, exerciseId })
      if (data.data) setWorkouts(prev => prev.map(w => (w._id === workoutId ? data.data : w)))
    } catch (err) {
      toast.error(errorMessage(err, 'Could not update that exercise.'))
    } finally {
      setBusyId(null)
    }
  }

  const toggleMealCompletion = async (dietId, mealId) => {
    if (busyId) return
    try {
      setBusyId(mealId)
      const { data } = await apiClient.patch('/workouts/toggle-meal', { dietId, mealId })
      if (data.data) setDiets(prev => prev.map(d => (d._id === dietId ? data.data : d)))
    } catch (err) {
      toast.error(errorMessage(err, 'Could not update that meal.'))
    } finally {
      setBusyId(null)
    }
  }

  const getDayProgress = (wDay) => {
    if (!wDay.exercises || wDay.exercises.length === 0) return null
    const totalCount = wDay.exercises.length
    const completedCount = wDay.exercises.filter(ex => ex.isCompleted).length
    return { completedCount, totalCount, percent: Math.round((completedCount / totalCount) * 100) }
  }

  const currentDietDay = diets.find(d => d.dayNumber === activeDietDayNumber)

  const planLabel = !plan
    ? 'No workout plan yet'
    : isCoachPlan
      ? (coachName ? `Assigned by ${coachName}` : 'Assigned by your coach')
      : 'Your own plan'

  return (
    <div className="max-w-5xl mx-auto space-y-4 relative z-10 pb-20 pt-2 md:pt-4 font-editorial text-ink-950">

      {/* ── Header ── */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-black/[0.06]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-wider text-[#55595F]">
            <span className="text-[#0B0B0C]">{planLabel}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black font-syne uppercase tracking-tight text-[#0B0B0C] leading-none">
            {plan?.title || 'Training & Nutrition'}
          </h1>
          {plan?.description && (
            <p className="text-xs text-[#55595F] font-medium max-w-2xl">{plan.description}</p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/dashboard/progress"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#0B0B0C] text-white hover:bg-black/80 transition-all shadow-xs active:scale-95"
          >
            <Dumbbell size={13} className="text-emerald-400" aria-hidden="true" />
            <span>Workout log</span>
            <ArrowRight size={12} aria-hidden="true" />
          </Link>

          {canAddDay && !loading && !loadError && (
            <button
              type="button"
              onClick={openModal}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-white/80 border border-black/10 text-[#0B0B0C] hover:bg-white transition-all shadow-xs cursor-pointer active:scale-95"
            >
              <Plus size={13} aria-hidden="true" />
              <span>Add Day</span>
            </button>
          )}
        </div>
      </header>

      {/* ── Tabs ── */}
      <div className="bg-white/80 backdrop-blur-md rounded-xl border border-white/90 p-1.5 shadow-xs">
        <div className="inline-flex p-0.5 rounded-lg bg-black/[0.04]" role="tablist" aria-label="Plan sections">
          {[
            { id: 'workout', label: 'Workouts', icon: Dumbbell, count: workouts.length },
            { id: 'diet', label: 'Nutrition', icon: Salad, count: diets.length }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === tab.id ? 'bg-white text-[#0B0B0C] shadow-xs' : 'text-[#55595F] hover:text-[#0B0B0C]'
              }`}
            >
              <tab.icon size={12} aria-hidden="true" />
              <span>{tab.label}</span>
              {!loading && (
                <span className="text-[10px] px-1.5 rounded bg-black/5 text-[#0B0B0C] font-mono">{tab.count}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      <main className="space-y-3">
        {loading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading plan">
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
          </div>
        ) : loadError ? (
          <div className="bg-white/80 rounded-xl border border-white/90 p-6 text-center space-y-3" role="alert">
            <AlertCircle size={24} className="mx-auto text-[#B42318]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#0B0B0C]">{loadError}</p>
            <Button variant="primary" size="sm" onClick={retry}>Retry</Button>
          </div>
        ) : activeTab === 'workout' ? (
          /* ─── WORKOUT PLAN VIEW ─── */
          workouts.length === 0 ? (
            <div className="bg-white/80 rounded-xl border border-white/90 shadow-xs">
              <EmptyState
                icon={ClipboardList}
                title={plan ? 'No workout days in this plan' : 'No plan yet'}
                description={
                  isCoachPlan
                    ? 'Your coach has not added workout days to this plan yet.'
                    : user?.assignedTrainer
                      ? 'Your coach has not assigned a plan yet. You can build your own days meanwhile, or log any workout in the workout log.'
                      : 'Build your own plan day by day, or find a coach who will write one for you.'
                }
              >
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {canAddDay && <Button variant="primary" size="sm" onClick={openModal}><Plus size={13} aria-hidden="true" /> Add a day</Button>}
                  {!user?.assignedTrainer && (
                    <Link to="/trainers" className="px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider bg-white border border-black/10 text-[#0B0B0C] hover:bg-zinc-50">
                      Find a coach
                    </Link>
                  )}
                </div>
              </EmptyState>
            </div>
          ) : (
            <div className="space-y-2.5">
              {workouts.map((wDay) => {
                const progress = getDayProgress(wDay)
                const hasExs = wDay.exercises && wDay.exercises.length > 0
                const isExpanded = expandedDay === wDay.dayNumber
                const panelId = `day-panel-${wDay._id}`

                return (
                  <div key={wDay._id} className="bg-white/80 backdrop-blur-md rounded-xl border border-white/90 shadow-xs overflow-hidden transition-all duration-200">
                    <button
                      type="button"
                      onClick={() => setExpandedDay(isExpanded ? null : wDay.dayNumber)}
                      className="w-full flex items-center justify-between p-3 sm:p-4 hover:bg-black/[0.015] transition-colors cursor-pointer text-left"
                      aria-expanded={isExpanded}
                      aria-controls={panelId}
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-[#0B0B0C] text-white flex flex-col items-center justify-center shrink-0">
                          <span className="text-[7px] uppercase font-mono tracking-wider text-white/60 leading-none">Day</span>
                          <span className="text-xs font-black font-syne leading-tight">{wDay.dayNumber}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-bold text-xs sm:text-sm text-[#0B0B0C] uppercase tracking-tight font-syne truncate">
                              {wDay.title}
                            </h3>
                            {wDay.isCompleted && (
                              <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-800">Done</span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#55595F] truncate">
                            {hasExs ? `${wDay.exercises.length} exercises` : 'Rest day'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0 ml-2">
                        {progress && (
                          <div className="hidden sm:flex items-center gap-2 w-24" aria-hidden="true">
                            <div className="flex-1 bg-black/10 h-1.5 rounded-full overflow-hidden">
                              <div className="h-full bg-[#0B0B0C] rounded-full transition-all duration-300" style={{ width: `${progress.percent}%` }} />
                            </div>
                            <span className="text-[10px] font-bold text-[#0B0B0C] font-mono">{progress.percent}%</span>
                          </div>
                        )}
                        <ChevronDown size={15} aria-hidden="true" className={`text-[#55595F] transform transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                      </div>
                    </button>

                    {isExpanded && (
                      <div id={panelId} className="border-t border-black/5 px-3 pb-3 pt-2 sm:px-4 sm:pb-4 space-y-1.5 bg-black/[0.01]">
                        {hasExs ? (
                          <>
                            <ul className="space-y-1">
                              {wDay.exercises.map((ex) => (
                                <li key={ex._id}>
                                  <button
                                    type="button"
                                    role="checkbox"
                                    aria-checked={Boolean(ex.isCompleted)}
                                    disabled={busyId === ex._id}
                                    onClick={() => toggleExerciseCompletion(wDay._id, ex._id)}
                                    className={`w-full text-left p-2.5 rounded-lg border transition-all flex items-center justify-between gap-3 cursor-pointer hover:bg-white disabled:opacity-60 ${
                                      ex.isCompleted ? 'bg-black/5 border-black/5 opacity-65' : 'bg-white/95 border-white shadow-xs'
                                    }`}
                                  >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                      <span className={`w-4.5 h-4.5 rounded flex items-center justify-center transition-all shrink-0 ${
                                        ex.isCompleted ? 'bg-[#0B0B0C] text-white' : 'bg-white border border-black/20'
                                      }`} aria-hidden="true">
                                        {ex.isCompleted && <Check size={10} strokeWidth={3} />}
                                      </span>
                                      <span className={`text-xs font-bold truncate transition-colors ${ex.isCompleted ? 'text-black/40 line-through' : 'text-[#0B0B0C]'}`}>
                                        {ex.name}
                                      </span>
                                    </span>
                                    <span className="flex items-center gap-1.5 shrink-0">
                                      <span className="bg-black/5 text-[#0B0B0C] px-2 py-0.5 rounded font-mono text-[10px] font-bold">{ex.sets}</span>
                                      {ex.weight && <span className="bg-black/5 text-[#55595F] px-2 py-0.5 rounded font-mono text-[10px]">{ex.weight}</span>}
                                    </span>
                                  </button>
                                </li>
                              ))}
                            </ul>

                            <div className="pt-1.5 flex justify-end">
                              <Link
                                to="/dashboard/progress"
                                className="px-3 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[#0B0B0C] text-white hover:bg-black/85 transition-colors shadow-xs inline-flex items-center gap-1"
                              >
                                <Dumbbell size={11} aria-hidden="true" />
                                <span>Log in workout log</span>
                                <ArrowRight size={10} aria-hidden="true" />
                              </Link>
                            </div>
                          </>
                        ) : (
                          <div className="p-3 bg-white/60 border border-white/80 rounded-lg text-xs text-[#55595F]">
                            No exercises listed for this day.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )
        ) : (
          /* ─── DIET PLAN VIEW ─── */
          diets.length > 0 ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Meal plan days">
                {diets.map(day => (
                  <button
                    key={day._id}
                    type="button"
                    role="tab"
                    aria-selected={activeDietDayNumber === day.dayNumber}
                    onClick={() => setActiveDietDayNumber(day.dayNumber)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                      activeDietDayNumber === day.dayNumber ? 'bg-[#0B0B0C] text-white shadow-xs' : 'bg-white/60 text-[#0B0B0C] border border-white/80 hover:bg-white'
                    }`}
                  >
                    Day {day.dayNumber} - {day.title}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {currentDietDay?.meals?.length > 0 ? (
                  currentDietDay.meals.map((meal) => (
                    <div key={meal._id} className="bg-white/80 backdrop-blur-md rounded-xl p-3 sm:p-4 border border-white/90 shadow-xs space-y-2">
                      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={Boolean(meal.isCompleted)}
                          aria-label={`Mark ${meal.name} as eaten`}
                          disabled={busyId === meal._id}
                          onClick={() => toggleMealCompletion(currentDietDay._id, meal._id)}
                          className="flex items-center gap-2 cursor-pointer text-left disabled:opacity-60"
                        >
                          <span className={`w-4.5 h-4.5 rounded flex items-center justify-center transition-all shrink-0 ${
                            meal.isCompleted ? 'bg-[#0B0B0C] text-white' : 'bg-white border border-black/15'
                          }`} aria-hidden="true">
                            {meal.isCompleted && <Check size={10} strokeWidth={3} />}
                          </span>
                          <span className={`text-xs font-bold font-syne uppercase ${meal.isCompleted ? 'text-black/35 line-through' : 'text-[#0B0B0C]'}`}>
                            {meal.name}
                          </span>
                        </button>
                        <div className="flex flex-wrap gap-1">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-[#0B0B0C] text-white">{meal.calories} kcal</span>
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
            </div>
          ) : (
            <div className="bg-white/80 backdrop-blur-md p-5 rounded-xl border border-white/90 shadow-xs text-center space-y-3">
              <div className="w-9 h-9 rounded-lg bg-[#0B0B0C] text-white flex items-center justify-center mx-auto shadow-xs" aria-hidden="true">
                <Salad size={16} className="text-emerald-400" />
              </div>
              <div className="max-w-sm mx-auto space-y-1">
                <h2 className="text-base font-bold font-syne uppercase tracking-tight text-[#0B0B0C]">No meal plan</h2>
                <p className="text-xs text-[#55595F]">
                  {isCoachPlan ? 'Your coach has not added meals to this plan.' : 'Generate a diet plan or log your meals directly.'}
                </p>
              </div>
              <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                <Link
                  to="/free-diet-plan"
                  className="px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#0B0B0C] text-white hover:bg-black/85 transition-all shadow-xs inline-flex items-center gap-1.5"
                >
                  <Sparkles size={12} className="text-amber-400" aria-hidden="true" />
                  <span>Generate a diet plan</span>
                  <ArrowRight size={11} aria-hidden="true" />
                </Link>
                <Link
                  to="/dashboard/nutrition"
                  className="px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-white border border-black/10 text-[#0B0B0C] hover:bg-zinc-50 transition-all shadow-xs inline-flex items-center gap-1.5"
                >
                  <Salad size={12} aria-hidden="true" />
                  <span>Nutrition tracker</span>
                </Link>
              </div>
            </div>
          )
        )}
      </main>

      {/* ─── ADD WORKOUT DAY MODAL (self-made plans only) ─── */}
      {canAddDay && (
        <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={`Add Day ${workouts.length + 1}`}>
          <form onSubmit={handleSaveDay} className="space-y-4" noValidate>
            {!plan && (
              <p className="text-xs text-ink-700 bg-white/80 border border-line p-3 rounded-xl">
                This starts your own plan. You can add more days later.
              </p>
            )}

            <Input
              label="Day title"
              placeholder="e.g. Upper body push"
              value={newDayTitle}
              maxLength={80}
              onChange={e => setNewDayTitle(e.target.value)}
              required
            />

            {newExercises.length > 0 && (
              <div className="space-y-2 max-h-40 overflow-y-auto bg-black/5 p-3 rounded-xl border border-line">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-ink-500 block mb-1">Exercises ({newExercises.length})</span>
                <ul className="space-y-2">
                  {newExercises.map((ex, idx) => (
                    <li key={ex.key} className="flex justify-between items-center bg-white p-2.5 rounded-lg border border-line text-xs">
                      <div>
                        <span className="font-bold text-ink-950">{idx + 1}. {ex.name}</span>
                        <span className="text-ink-500 ml-2 font-mono">({ex.sets}{ex.weight ? `, ${ex.weight}` : ''})</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNewExercises(prev => prev.filter(item => item.key !== ex.key))}
                        aria-label={`Remove ${ex.name}`}
                        className="p-1 text-ink-500 hover:text-[#B42318] cursor-pointer"
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <fieldset className="bg-white/50 p-4 rounded-2xl border border-line space-y-3">
              <legend className="text-[11px] font-bold text-ink-950 uppercase tracking-wider px-1">Add an exercise</legend>
              <Input label="Exercise" placeholder="e.g. Incline dumbbell press" value={exName} maxLength={80} onChange={e => setExName(e.target.value)} />
              <div className="grid grid-cols-2 gap-2">
                <Input label="Sets x reps" placeholder="3 x 10" value={exSets} maxLength={40} onChange={e => setExSets(e.target.value)} />
                <Input label="Weight (optional)" placeholder="e.g. 20 kg" value={exWeight} maxLength={40} onChange={e => setExWeight(e.target.value)} />
              </div>
              <Button type="button" variant="secondary" fullWidth onClick={handleAddExerciseToTempList}>
                + Add exercise to day
              </Button>
            </fieldset>

            {modalError && <p className="text-xs font-semibold text-[#B42318]" role="alert">{modalError}</p>}

            <div className="pt-2 flex justify-end gap-3">
              <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" loading={savingDay} disabled={savingDay || !newDayTitle.trim() || newExercises.length === 0}>
                Save day
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

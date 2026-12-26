import { useState, useEffect } from 'react'
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom'
import { ArrowLeft, Save, Plus, Trash2, Dumbbell, Salad, Target, CheckCircle2, AlertCircle } from 'lucide-react'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { useToast, useConfirm } from '../../../shared/context/ToastContext'
import { PageHeader } from '../../../shared/components/EditorialPrimitives'
import Button from '../../../shared/components/Button'
import Avatar from '../../../shared/components/Avatar'
import Skeleton from '../../../shared/components/Skeleton'
import EmptyState from '../../../shared/components/EmptyState'
import { Input, Select, Textarea } from '../../../shared/components/Input'
import LoadError from '../components/LoadError'
import { todayISO } from '../utils/coach'

// The API's limits for a plan (POST/PUT /workouts/plan).
const MAX_DAYS = 90
const MAX_ITEMS = 30
const TYPES = [
  { value: 'workout', label: 'Workout only' },
  { value: 'diet', label: 'Diet only' },
  { value: 'hybrid', label: 'Workout + Diet' }
]
const hasWorkouts = (type) => type === 'workout' || type === 'hybrid'
const hasDiets = (type) => type === 'diet' || type === 'hybrid'

let keySeq = 0
const newKey = () => `k${++keySeq}`

const blankExercise = () => ({ key: newKey(), name: '', sets: '', weight: '' })
const blankMeal = () => ({ key: newKey(), name: '', foods: '', calories: '', protein: '', carbs: '', fat: '' })
const isBlankExercise = (e) => !e.name.trim() && !String(e.sets).trim() && !e.weight.trim()
const isBlankMeal = (m) => !m.name.trim() && !m.foods.trim()

const toDateInput = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '')
const numOrBlank = (v) => (v === null || v === undefined ? '' : String(v))

/** Converts the loaded plan into editable state. Day numbers and item ids are kept so completion survives a save. */
const fromServer = ({ plan, workouts = [], diets = [] }) => ({
  form: {
    title: plan.title || '',
    description: plan.description || '',
    type: hasWorkouts(plan.type) || hasDiets(plan.type) ? plan.type : 'hybrid',
    startDate: toDateInput(plan.startDate) || todayISO(),
    endDate: toDateInput(plan.endDate)
  },
  targets: {
    calories: numOrBlank(plan.nutritionTargets?.calories || ''),
    protein: numOrBlank(plan.nutritionTargets?.protein || ''),
    carbs: numOrBlank(plan.nutritionTargets?.carbs || ''),
    fat: numOrBlank(plan.nutritionTargets?.fat || '')
  },
  workoutDays: workouts.map(d => ({
    key: newKey(),
    dayNumber: d.dayNumber,
    title: d.title || `Day ${d.dayNumber}`,
    isCompleted: !!d.isCompleted,
    exercises: (d.exercises || []).map(e => ({ key: newKey(), _id: e._id, name: e.name || '', sets: e.sets || '', weight: e.weight || '', isCompleted: !!e.isCompleted }))
  })),
  dietDays: diets.map(d => ({
    key: newKey(),
    dayNumber: d.dayNumber,
    title: d.title || `Day ${d.dayNumber}`,
    meals: (d.meals || []).map(m => ({
      key: newKey(), _id: m._id, name: m.name || '', foods: m.foods || '',
      calories: numOrBlank(m.calories), protein: numOrBlank(m.protein), carbs: numOrBlank(m.carbs), fat: numOrBlank(m.fat),
      isCompleted: !!m.isCompleted
    }))
  }))
})

const inRange = (v, min, max) => {
  const n = Number(v)
  return Number.isFinite(n) && n >= min && n <= max
}

export default function TrainerPlanBuilderPage() {
  // `:id` is a plan id (edit) or "new" (create, with ?client=<clientId>&type=workout|diet).
  // Older links passed a client id here; those are redirected below.
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const isNew = id === 'new'
  const clientParam = searchParams.get('client') || ''
  const typeParam = searchParams.get('type')

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [client, setClient] = useState(null)
  const [clients, setClients] = useState(null) // create mode without ?client
  const [currentActivePlan, setCurrentActivePlan] = useState(null) // create mode: plan that will be retired

  const [form, setForm] = useState({ title: '', description: '', type: 'hybrid', startDate: todayISO(), endDate: '' })
  const [targets, setTargets] = useState({ calories: '', protein: '', carbs: '', fat: '' })
  const [workoutDays, setWorkoutDays] = useState([])
  const [dietDays, setDietDays] = useState([])
  const [activeTab, setActiveTab] = useState('workout')
  const [activeWorkoutKey, setActiveWorkoutKey] = useState(null)
  const [activeDietKey, setActiveDietKey] = useState(null)

  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    let alive = true

    const startBlank = (type) => {
      const wDay = { key: newKey(), dayNumber: 1, title: 'Day 1', exercises: [blankExercise()] }
      const dDay = { key: newKey(), dayNumber: 1, title: 'Day 1', meals: [blankMeal()] }
      setForm({ title: '', description: '', type, startDate: todayISO(), endDate: '' })
      setTargets({ calories: '', protein: '', carbs: '', fat: '' })
      setWorkoutDays([wDay])
      setDietDays([dDay])
      setActiveWorkoutKey(wDay.key)
      setActiveDietKey(dDay.key)
      setActiveTab(hasWorkouts(type) ? 'workout' : 'diet')
    }

    const run = async () => {
      try {
        if (isNew) {
          const type = typeParam === 'workout' || typeParam === 'diet' ? typeParam : 'hybrid'
          if (clientParam) {
            const { data } = await apiClient.get(`/workouts/plan/${clientParam}`)
            if (!alive) return
            setClient(data.client || null)
            setCurrentActivePlan(data.data?.plan || null)
          } else {
            const { data } = await apiClient.get('/trainers/clients')
            if (!alive) return
            setClients(data.clients || [])
            setClient(null)
            setCurrentActivePlan(null)
          }
          startBlank(type)
        } else {
          let res
          try {
            res = await apiClient.get(`/workouts/plan/by-id/${id}`)
          } catch (err) {
            if (err?.status !== 404) throw err
            // Older links used the client id here: open that client's active plan, or start a new one.
            let byClient
            try {
              byClient = await apiClient.get(`/workouts/plan/${id}`)
            } catch {
              throw err
            }
            if (!alive) return
            const activeId = byClient.data?.data?.plan?._id
            navigate(activeId ? `/trainer/plans/build/${activeId}` : `/trainer/plans/build/new?client=${id}`, { replace: true })
            return
          }
          if (!alive) return
          const loaded = fromServer(res.data.data)
          setClient(res.data.data.client || null)
          setForm(loaded.form)
          setTargets(loaded.targets)
          const wDays = loaded.workoutDays
          const dDays = loaded.dietDays
          setWorkoutDays(wDays)
          setDietDays(dDays)
          setActiveWorkoutKey(wDays[0]?.key || null)
          setActiveDietKey(dDays[0]?.key || null)
          setActiveTab(hasWorkouts(loaded.form.type) ? 'workout' : 'diet')
        }
        if (alive) setLoadError(null)
      } catch (err) {
        if (alive) setLoadError(err)
      } finally {
        if (alive) setLoading(false)
      }
    }
    run()
    return () => { alive = false }
  }, [id, isNew, clientParam, typeParam, reloadKey, navigate])

  const retry = () => {
    setLoading(true)
    setLoadError(null)
    setReloadKey(k => k + 1)
  }

  // Create mode, client chosen from the list: find out whether a current plan will be retired.
  const chooseClient = async (clientId) => {
    const picked = clients?.find(c => c._id === clientId) || null
    setClient(picked)
    setCurrentActivePlan(null)
    if (!picked) return
    try {
      const { data } = await apiClient.get(`/workouts/plan/${clientId}`)
      setCurrentActivePlan(data.data?.plan || null)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  // ── Day helpers ──
  const sortedWorkoutDays = [...workoutDays].sort((a, b) => a.dayNumber - b.dayNumber)
  const sortedDietDays = [...dietDays].sort((a, b) => a.dayNumber - b.dayNumber)
  const activeWorkoutDay = workoutDays.find(d => d.key === activeWorkoutKey) || sortedWorkoutDays[0] || null
  const activeDietDay = dietDays.find(d => d.key === activeDietKey) || sortedDietDays[0] || null

  const nextDayNumber = (days) => (days.length ? Math.max(...days.map(d => d.dayNumber)) + 1 : 1)

  const addWorkoutDay = () => {
    const n = nextDayNumber(workoutDays)
    if (n > MAX_DAYS || workoutDays.length >= MAX_DAYS) return toast.warning(`A plan can have at most ${MAX_DAYS} days.`)
    const day = { key: newKey(), dayNumber: n, title: `Day ${n}`, exercises: [blankExercise()] }
    setWorkoutDays(prev => [...prev, day])
    setActiveWorkoutKey(day.key)
  }

  const addDietDay = () => {
    const n = nextDayNumber(dietDays)
    if (n > MAX_DAYS || dietDays.length >= MAX_DAYS) return toast.warning(`A plan can have at most ${MAX_DAYS} days.`)
    const day = { key: newKey(), dayNumber: n, title: `Day ${n}`, meals: [blankMeal()] }
    setDietDays(prev => [...prev, day])
    setActiveDietKey(day.key)
  }

  const removeDay = async (kind, day) => {
    const items = kind === 'workout' ? day.exercises : day.meals
    if (items.some(i => (kind === 'workout' ? !isBlankExercise(i) : !isBlankMeal(i)))) {
      const ok = await confirm({
        title: `Remove Day ${day.dayNumber}?`,
        message: isNew ? 'Everything on this day will be removed.' : 'Everything on this day, including what the client has already ticked off, is removed when you save.',
        confirmText: 'Remove day',
        type: 'danger'
      })
      if (!ok) return
    }
    if (kind === 'workout') {
      setWorkoutDays(prev => prev.filter(d => d.key !== day.key))
      setActiveWorkoutKey(null)
    } else {
      setDietDays(prev => prev.filter(d => d.key !== day.key))
      setActiveDietKey(null)
    }
  }

  const updateWorkoutDay = (dayKey, fn) => setWorkoutDays(prev => prev.map(d => (d.key === dayKey ? fn(d) : d)))
  const updateDietDay = (dayKey, fn) => setDietDays(prev => prev.map(d => (d.key === dayKey ? fn(d) : d)))

  const addExercise = (day) => {
    if (day.exercises.length >= MAX_ITEMS) return toast.warning(`A day can have at most ${MAX_ITEMS} exercises.`)
    updateWorkoutDay(day.key, d => ({ ...d, exercises: [...d.exercises, blankExercise()] }))
  }
  const changeExercise = (day, exKey, field, value) =>
    updateWorkoutDay(day.key, d => ({ ...d, exercises: d.exercises.map(e => (e.key === exKey ? { ...e, [field]: value } : e)) }))
  const removeExercise = (day, exKey) =>
    updateWorkoutDay(day.key, d => ({ ...d, exercises: d.exercises.filter(e => e.key !== exKey) }))

  const addMeal = (day) => {
    if (day.meals.length >= MAX_ITEMS) return toast.warning(`A day can have at most ${MAX_ITEMS} meals.`)
    updateDietDay(day.key, d => ({ ...d, meals: [...d.meals, blankMeal()] }))
  }
  const changeMeal = (day, mealKey, field, value) =>
    updateDietDay(day.key, d => ({ ...d, meals: d.meals.map(m => (m.key === mealKey ? { ...m, [field]: value } : m)) }))
  const removeMeal = (day, mealKey) =>
    updateDietDay(day.key, d => ({ ...d, meals: d.meals.filter(m => m.key !== mealKey) }))

  // ── Validation and save ──
  const validate = () => {
    const title = form.title.trim()
    if (title.length < 2 || title.length > 120) return { msg: 'Give the plan a title (2 to 120 characters).', tab: 'details' }
    if (!form.startDate) return { msg: 'Choose a start date.', tab: 'details' }
    if (form.endDate && form.endDate < form.startDate) return { msg: 'The end date must be after the start date.', tab: 'details' }
    if (form.description.length > 2000) return { msg: 'The description can be at most 2000 characters.', tab: 'details' }
    if (isNew && !client?._id) return { msg: 'Choose the client this plan is for.', tab: 'details' }

    if (hasWorkouts(form.type)) {
      for (const d of sortedWorkoutDays) {
        const where = `Workout day ${d.dayNumber}`
        if (!d.title.trim() || d.title.trim().length > 80) return { msg: `${where}: the day title must be 1 to 80 characters.`, tab: 'workout', key: d.key }
        for (const e of d.exercises.filter(x => !isBlankExercise(x))) {
          if (!e.name.trim() || e.name.trim().length > 80) return { msg: `${where}: every exercise needs a name (up to 80 characters).`, tab: 'workout', key: d.key }
          const sets = String(e.sets).trim()
          if (!sets || sets.length > 40) return { msg: `${where}: add sets and reps for "${e.name.trim()}" (up to 40 characters).`, tab: 'workout', key: d.key }
          if (e.weight.trim().length > 40) return { msg: `${where}: the load for "${e.name.trim()}" can be at most 40 characters.`, tab: 'workout', key: d.key }
        }
      }
    }
    if (hasDiets(form.type)) {
      for (const d of sortedDietDays) {
        const where = `Diet day ${d.dayNumber}`
        if (!d.title.trim() || d.title.trim().length > 80) return { msg: `${where}: the day title must be 1 to 80 characters.`, tab: 'diet', key: d.key }
        for (const m of d.meals.filter(x => !isBlankMeal(x))) {
          if (!m.name.trim() || m.name.trim().length > 60) return { msg: `${where}: every meal needs a name (up to 60 characters).`, tab: 'diet', key: d.key }
          if (!m.foods.trim() || m.foods.trim().length > 500) return { msg: `${where}: list the foods for "${m.name.trim()}" (up to 500 characters).`, tab: 'diet', key: d.key }
          const limits = { calories: 5000, protein: 500, carbs: 1000, fat: 500 }
          for (const [field, max] of Object.entries(limits)) {
            if (m[field] !== '' && !inRange(m[field], 0, max)) return { msg: `${where}: ${field} for "${m.name.trim()}" must be between 0 and ${max}.`, tab: 'diet', key: d.key }
          }
        }
      }
      const targetLimits = { calories: 10000, protein: 1000, carbs: 2000, fat: 1000 }
      for (const [field, max] of Object.entries(targetLimits)) {
        if (targets[field] !== '' && !inRange(targets[field], 0, max)) return { msg: `Daily ${field} target must be between 0 and ${max}.`, tab: 'targets' }
      }
    }
    return null
  }

  const buildPayload = () => {
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      type: form.type,
      startDate: form.startDate,
      ...(form.endDate ? { endDate: form.endDate } : {})
    }
    if (hasWorkouts(form.type)) {
      payload.workouts = sortedWorkoutDays.map(d => ({
        title: d.title.trim(),
        dayNumber: d.dayNumber,
        exercises: d.exercises.filter(e => !isBlankExercise(e)).map(e => ({
          ...(e._id ? { _id: e._id } : {}),
          name: e.name.trim(),
          sets: String(e.sets).trim(),
          ...(e.weight.trim() ? { weight: e.weight.trim() } : {})
        }))
      }))
    }
    if (hasDiets(form.type)) {
      payload.diets = sortedDietDays.map(d => ({
        title: d.title.trim(),
        dayNumber: d.dayNumber,
        meals: d.meals.filter(m => !isBlankMeal(m)).map(m => ({
          ...(m._id ? { _id: m._id } : {}),
          name: m.name.trim(),
          foods: m.foods.trim(),
          calories: Number(m.calories) || 0,
          protein: Number(m.protein) || 0,
          carbs: Number(m.carbs) || 0,
          fat: Number(m.fat) || 0
        }))
      }))
      const nt = {}
      for (const k of ['calories', 'protein', 'carbs', 'fat']) if (targets[k] !== '') nt[k] = Number(targets[k])
      if (Object.keys(nt).length) payload.nutritionTargets = nt
    }
    return payload
  }

  const handleSave = async () => {
    const problem = validate()
    if (problem) {
      setFormError(problem.msg)
      if (problem.tab !== 'details') setActiveTab(problem.tab)
      if (problem.key && problem.tab === 'workout') setActiveWorkoutKey(problem.key)
      if (problem.key && problem.tab === 'diet') setActiveDietKey(problem.key)
      return
    }
    setFormError('')
    setSaving(true)
    try {
      if (isNew) {
        const { data } = await apiClient.post('/workouts/plan', { clientId: client._id, ...buildPayload() })
        toast.success(`Plan saved. It is now ${client.name}'s active plan.`)
        navigate(`/trainer/plans/build/${data.planId}`, { replace: true })
      } else {
        await apiClient.put(`/workouts/plan/${id}`, buildPayload())
        toast.success('Plan updated')
        setReloadKey(k => k + 1) // pick up the ids of newly added items
      }
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const backTo = form.type === 'diet' ? '/trainer/diet-plans' : form.type === 'workout' ? '/trainer/workout-plans' : '/trainer/clients'

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6 pb-20 pt-2" aria-busy="true">
        <Skeleton className="h-16 w-2/3" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="max-w-4xl mx-auto space-y-6 pb-20 pt-2">
        <PageHeader eyebrow="PLAN BUILDER" title="Plan Builder" />
        <LoadError error={loadError} onRetry={retry} title="Could not open this plan" />
      </div>
    )
  }

  const tabs = [
    ...(hasWorkouts(form.type) ? [{ id: 'workout', label: 'Workout Days', icon: Dumbbell }] : []),
    ...(hasDiets(form.type) ? [{ id: 'diet', label: 'Diet Days', icon: Salad }, { id: 'targets', label: 'Daily Targets', icon: Target }] : [])
  ]
  const shownTab = tabs.some(t => t.id === activeTab) ? activeTab : tabs[0]?.id

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20 pt-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to={backTo} className="btn-secondary p-2 rounded-full" aria-label="Back">
            <ArrowLeft size={16} aria-hidden="true" />
          </Link>
          <PageHeader
            eyebrow={isNew ? 'NEW PLAN' : 'EDIT PLAN'}
            title="Plan Builder"
            callout={client ? `For ${client.name}` : 'Choose a client below'}
            className="mb-0"
          />
        </div>
        <Button onClick={handleSave} loading={saving} disabled={saving} size="sm" className="self-start sm:self-auto">
          <Save size={15} className="mr-2" aria-hidden="true" /> {isNew ? 'Save & Assign Plan' : 'Save Changes'}
        </Button>
      </div>

      {formError && (
        <div role="alert" className="p-4 rounded-tile flex items-center gap-3 text-sm font-semibold bg-red-50 text-status-danger border border-red-200">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      {isNew && currentActivePlan && (
        <div className="p-4 rounded-tile text-sm bg-amber-50 text-status-warning border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span>
            {client?.name} already has an active plan, “{currentActivePlan.title}”. Saving this new plan makes it inactive.
          </span>
          <Link to={`/trainer/plans/build/${currentActivePlan._id}`} className="btn-secondary text-xs py-1.5 px-3 shrink-0">
            Edit current plan instead
          </Link>
        </div>
      )}

      {/* Plan details */}
      <section className="glass-l2 rounded-panel p-6 sm:p-8 space-y-5" aria-labelledby="plan-details-heading">
        <h2 id="plan-details-heading" className="text-sm font-bold text-ink-950 uppercase tracking-wider">Plan Details</h2>

        {isNew && clients && (
          clients.length === 0 ? (
            <EmptyState title="No clients yet" description="You can build a plan once a client has bought a plan with you." />
          ) : (
            <Select label="Client" required value={client?._id || ''} onChange={(e) => chooseClient(e.target.value)}>
              <option value="">Choose a client…</option>
              {clients.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
            </Select>
          )
        )}
        {client && !clients && (
          <div className="flex items-center gap-3">
            <Avatar src={client.avatar} name={client.name || 'Client'} size="md" />
            <span className="text-sm font-bold text-ink-950">{client.name}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Title"
            required
            maxLength={120}
            value={form.title}
            onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))}
            placeholder="e.g. 8-week strength block"
          />
          <Select
            label="Plan type"
            value={form.type}
            onChange={(e) => setForm(f => ({ ...f, type: e.target.value }))}
          >
            {TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </Select>
          <Input
            label="Start date"
            type="date"
            required
            value={form.startDate}
            onChange={(e) => setForm(f => ({ ...f, startDate: e.target.value }))}
          />
          <Input
            label="End date (optional)"
            type="date"
            min={form.startDate}
            value={form.endDate}
            onChange={(e) => setForm(f => ({ ...f, endDate: e.target.value }))}
            helperText={!isNew && form.endDate ? 'An end date can be changed but not removed.' : undefined}
          />
        </div>
        <Textarea
          label="Description (optional)"
          rows={3}
          maxLength={2000}
          value={form.description}
          onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
          placeholder="Goal of the plan, how to use it, notes for the client"
        />
        {!isNew && (
          <p className="text-xs text-ink-500">
            Day numbers are kept when you save, so days and items the client has already completed stay completed.
          </p>
        )}
      </section>

      {/* Tabs */}
      <div className="flex border-b border-line gap-6 overflow-x-auto" role="tablist" aria-label="Plan sections">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = shownTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`pb-3 text-xs font-bold uppercase tracking-wider transition-colors relative whitespace-nowrap flex items-center gap-2 ${isActive ? 'text-ink-950' : 'text-ink-500 hover:text-ink-950'}`}
            >
              <Icon size={14} aria-hidden="true" />
              <span>{tab.label}</span>
              {isActive && <span className="absolute bottom-0 left-0 w-full h-0.5 bg-ink-950 rounded-full" />}
            </button>
          )
        })}
      </div>

      <div className="glass-l2 rounded-panel p-6 sm:p-8 space-y-6" role="tabpanel">
        {/* Workout days */}
        {shownTab === 'workout' && (
          <div className="space-y-6">
            <DayPills
              days={sortedWorkoutDays}
              activeKey={activeWorkoutDay?.key}
              onSelect={setActiveWorkoutKey}
              onAdd={addWorkoutDay}
            />

            {!activeWorkoutDay ? (
              <EmptyState icon={Dumbbell} title="No workout days" description="Add a day to start." actionLabel="Add Day" onAction={addWorkoutDay} />
            ) : (
              <div className="space-y-5">
                <div className="flex items-end gap-3">
                  <Input
                    label={`Day ${activeWorkoutDay.dayNumber} title`}
                    className="h-11"
                    maxLength={80}
                    value={activeWorkoutDay.title}
                    onChange={(e) => updateWorkoutDay(activeWorkoutDay.key, d => ({ ...d, title: e.target.value }))}
                  />
                  <Button variant="danger" size="sm" onClick={() => removeDay('workout', activeWorkoutDay)}>
                    Remove day
                  </Button>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">Exercises</h3>
                    <Button size="xs" onClick={() => addExercise(activeWorkoutDay)}>
                      <Plus size={13} className="mr-1" aria-hidden="true" /> Add Exercise
                    </Button>
                  </div>

                  {activeWorkoutDay.exercises.length === 0 && (
                    <p className="text-sm text-ink-500">No exercises on this day (a rest day). Add one if needed.</p>
                  )}

                  {activeWorkoutDay.exercises.map((ex, i) => (
                    <div key={ex.key} className="glass-tile p-4 rounded-tile grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                      <Input
                        label="Exercise"
                        className="sm:col-span-5 h-10"
                        maxLength={80}
                        placeholder="e.g. Incline dumbbell press"
                        value={ex.name}
                        onChange={(e) => changeExercise(activeWorkoutDay, ex.key, 'name', e.target.value)}
                      />
                      <Input
                        label="Sets × reps"
                        className="sm:col-span-3 h-10"
                        maxLength={40}
                        placeholder="e.g. 4 x 8-10"
                        value={ex.sets}
                        onChange={(e) => changeExercise(activeWorkoutDay, ex.key, 'sets', e.target.value)}
                      />
                      <Input
                        label="Load (optional)"
                        className="sm:col-span-3 h-10"
                        maxLength={40}
                        placeholder="e.g. 20 kg, RPE 8"
                        value={ex.weight}
                        onChange={(e) => changeExercise(activeWorkoutDay, ex.key, 'weight', e.target.value)}
                      />
                      <div className="sm:col-span-1 flex items-center justify-end gap-1 pb-1">
                        {ex.isCompleted && <CheckCircle2 size={15} className="text-status-success" aria-label="Completed by the client" />}
                        <button
                          type="button"
                          onClick={() => removeExercise(activeWorkoutDay, ex.key)}
                          className="text-ink-500 hover:text-status-danger p-2"
                          aria-label={`Remove exercise ${ex.name || i + 1}`}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Diet days */}
        {shownTab === 'diet' && (
          <div className="space-y-6">
            <DayPills days={sortedDietDays} activeKey={activeDietDay?.key} onSelect={setActiveDietKey} onAdd={addDietDay} />

            {!activeDietDay ? (
              <EmptyState icon={Salad} title="No diet days" description="Add a day to start." actionLabel="Add Day" onAction={addDietDay} />
            ) : (
              <div className="space-y-5">
                <div className="flex items-end gap-3">
                  <Input
                    label={`Day ${activeDietDay.dayNumber} title`}
                    className="h-11"
                    maxLength={80}
                    value={activeDietDay.title}
                    onChange={(e) => updateDietDay(activeDietDay.key, d => ({ ...d, title: e.target.value }))}
                  />
                  <Button variant="danger" size="sm" onClick={() => removeDay('diet', activeDietDay)}>
                    Remove day
                  </Button>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">Meals</h3>
                    <Button size="xs" onClick={() => addMeal(activeDietDay)}>
                      <Plus size={13} className="mr-1" aria-hidden="true" /> Add Meal
                    </Button>
                  </div>

                  {activeDietDay.meals.length === 0 && (
                    <p className="text-sm text-ink-500">No meals on this day yet.</p>
                  )}

                  {activeDietDay.meals.map((meal, i) => (
                    <div key={meal.key} className="glass-tile p-4 rounded-tile space-y-3">
                      <div className="flex items-end gap-3">
                        <Input
                          label="Meal"
                          className="h-10"
                          maxLength={60}
                          placeholder="e.g. Post-workout lunch"
                          value={meal.name}
                          onChange={(e) => changeMeal(activeDietDay, meal.key, 'name', e.target.value)}
                        />
                        {meal.isCompleted && <CheckCircle2 size={15} className="text-status-success mb-3 shrink-0" aria-label="Completed by the client" />}
                        <button
                          type="button"
                          onClick={() => removeMeal(activeDietDay, meal.key)}
                          className="text-ink-500 hover:text-status-danger p-2 mb-1 shrink-0"
                          aria-label={`Remove meal ${meal.name || i + 1}`}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                      <Input
                        label="Foods"
                        className="h-10"
                        maxLength={500}
                        placeholder="e.g. 200 g grilled chicken, 150 g rice, salad"
                        value={meal.foods}
                        onChange={(e) => changeMeal(activeDietDay, meal.key, 'foods', e.target.value)}
                      />
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {[
                          ['calories', 'Calories (kcal)', 5000],
                          ['protein', 'Protein (g)', 500],
                          ['carbs', 'Carbs (g)', 1000],
                          ['fat', 'Fat (g)', 500]
                        ].map(([field, label, max]) => (
                          <Input
                            key={field}
                            label={label}
                            type="number"
                            min={0}
                            max={max}
                            className="h-10"
                            value={meal[field]}
                            onChange={(e) => changeMeal(activeDietDay, meal.key, field, e.target.value)}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Daily targets */}
        {shownTab === 'targets' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-sm font-bold text-ink-950 uppercase tracking-wider mb-1">Daily Targets</h2>
              <p className="text-xs text-ink-500 leading-relaxed">
                Optional daily calorie and macro targets for this plan. Leave a field empty if you do not want to set it.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {[
                ['calories', 'Calories (kcal)', 10000, 'e.g. 2400'],
                ['protein', 'Protein (g)', 1000, 'e.g. 180'],
                ['carbs', 'Carbs (g)', 2000, 'e.g. 220'],
                ['fat', 'Fat (g)', 1000, 'e.g. 65']
              ].map(([field, label, max, placeholder]) => (
                <Input
                  key={field}
                  label={label}
                  type="number"
                  min={0}
                  max={max}
                  placeholder={placeholder}
                  value={targets[field]}
                  onChange={(e) => setTargets(t => ({ ...t, [field]: e.target.value }))}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function DayPills({ days, activeKey, onSelect, onAdd }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line pb-4">
      {days.map((d) => (
        <button
          key={d.key}
          type="button"
          aria-pressed={activeKey === d.key}
          onClick={() => onSelect(d.key)}
          className={`px-3 py-1.5 rounded-pill text-xs font-bold transition-all flex items-center gap-1 ${activeKey === d.key ? 'bg-ink-950 text-white' : 'bg-black/5 text-ink-700 hover:bg-black/10'}`}
        >
          Day {d.dayNumber}
          {d.isCompleted && <CheckCircle2 size={12} aria-label="completed" />}
        </button>
      ))}
      <button type="button" onClick={onAdd} className="btn-secondary text-xs py-1 px-3 flex items-center gap-1">
        <Plus size={12} aria-hidden="true" /> Add Day
      </button>
    </div>
  )
}

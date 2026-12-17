import { useState, useRef, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Camera, Image as ImageIcon, RotateCcw, AlertCircle, Upload, UtensilsCrossed, Info } from 'lucide-react'
import { useAuth } from '../../../shared/context/AuthContext'
import { useToast } from '../../../shared/context/ToastContext'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { PageHeader } from '../../../shared/components/EditorialPrimitives'
import EmptyState from '../../../shared/components/EmptyState'
import Button from '../../../shared/components/Button'
import { Input, Select } from '../../../shared/components/Input'
import { SkeletonCard } from '../../../shared/components/Skeleton'
import PlanRequiredNotice from '../components/PlanRequiredNotice'
import { isPlanRequired } from '../utils/apiErrors'
import { downscaleImage } from '../utils/downscaleImage'
import { todayFor } from '../utils/localDay'

const MEAL_SLOTS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks']

// Same limits the API enforces on POST /food-ai/log.
const LIMITS = {
  calories: [0, 5000, 'Calories'],
  protein: [0, 500, 'Protein'],
  carbs: [0, 1000, 'Carbs'],
  fat: [0, 500, 'Fat']
}

const toDraft = (analysis) => ({
  name: analysis?.name || '',
  calories: String(Math.round(Number(analysis?.calories) || 0)),
  protein: String(Math.round(Number(analysis?.macros?.protein) || 0)),
  carbs: String(Math.round(Number(analysis?.macros?.carbs) || 0)),
  fat: String(Math.round(Number(analysis?.macros?.fat) || 0))
})

const validateDraft = (draft) => {
  const errors = {}
  const name = draft.name.trim()
  if (!name) errors.name = 'Give the meal a name.'
  else if (name.length > 100) errors.name = 'Keep the name under 100 characters.'
  for (const [key, [min, max, label]] of Object.entries(LIMITS)) {
    const raw = draft[key]
    const v = Number(raw)
    if (raw === '' || !Number.isFinite(v) || v < min || v > max) errors[key] = `${label} must be between ${min} and ${max}.`
  }
  return errors
}

function MacroBar({ label, value, max, tone }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0
  return (
    <div className="flex items-center gap-4">
      <span className="text-[12px] font-medium text-ink-500 w-16">{label}</span>
      <div
        className="flex-1 h-2 rounded-full overflow-hidden bg-black/[0.06]"
        role="img"
        aria-label={`${label}: ${value} grams`}
      >
        <div className={`h-full rounded-full transition-all duration-700 ease-out ${tone}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="font-bold text-xs text-ink-950 w-12 text-right tabular-nums">{value}g</span>
    </div>
  )
}

const QuotaLine = ({ quota }) => {
  if (!quota) return null
  return (
    <p className="text-xs font-semibold text-ink-700 tabular-nums" aria-live="polite">
      {quota.remaining} of {quota.limit} scans left today
    </p>
  )
}

export default function FoodAIPage() {
  const { user } = useAuth()
  const toast = useToast()
  const fileInputRef = useRef(null)
  const today = todayFor(user)

  const [locked, setLocked] = useState(false)
  const [quota, setQuota] = useState(null)

  const [history, setHistory] = useState([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState('')

  const [preparing, setPreparing] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [logging, setLogging] = useState(false)
  const [imagePreview, setImagePreview] = useState(null)
  const [scan, setScan] = useState(null) // { scanId, imageUrl }
  const [draft, setDraft] = useState(null)
  const [draftErrors, setDraftErrors] = useState({})
  const [mealSlot, setMealSlot] = useState('') // '' = let the server pick from the time of day
  const [error, setError] = useState('')
  const [notFood, setNotFood] = useState(false)
  const [dragOver, setDragOver] = useState(false)

  // ─── Initial load: quota + today's scans ───
  const applyHistory = useCallback((res) => {
    setHistory(Array.isArray(res?.data?.data) ? res.data.data : [])
    setHistoryError('')
    setHistoryLoading(false)
  }, [])

  const applyHistoryError = useCallback((err) => {
    if (isPlanRequired(err)) setLocked(true)
    else setHistoryError(errorMessage(err, 'Could not load your scans.'))
    setHistoryLoading(false)
  }, [])

  const applyQuota = useCallback((res) => {
    if (res?.data?.foodScan) setQuota(res.data.foodScan)
  }, [])

  useEffect(() => {
    let alive = true
    apiClient.get(`/food-ai/history?date=${today}`).then(
      (res) => { if (alive) applyHistory(res) },
      (err) => { if (alive) applyHistoryError(err) }
    )
    apiClient.get('/food-ai/quota').then(
      (res) => { if (alive) applyQuota(res) },
      () => {} // the quota line is optional; analysis still reports it
    )
    return () => { alive = false }
  }, [today, applyHistory, applyHistoryError, applyQuota])

  const retryHistory = () => {
    setHistoryLoading(true)
    setHistoryError('')
    apiClient.get(`/food-ai/history?date=${today}`).then(applyHistory, applyHistoryError)
  }

  // ─── Scan ───
  const handleUploadClick = () => fileInputRef.current?.click()

  const handleReset = () => {
    setAnalyzing(false)
    setScan(null)
    setDraft(null)
    setDraftErrors({})
    setImagePreview(null)
    setError('')
    setNotFood(false)
  }

  const processFile = async (file) => {
    if (!file) return
    handleReset()
    let dataUri
    try {
      setPreparing(true)
      dataUri = await downscaleImage(file, { maxSize: 1600, quality: 0.85 })
    } catch (err) {
      setError(err.message || 'That file could not be read as an image.')
      return
    } finally {
      setPreparing(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }

    setImagePreview(dataUri)
    setAnalyzing(true)
    try {
      const { data } = await apiClient.post('/food-ai/analyze-image', { imageBase64: dataUri })
      if (data.notFood) {
        setNotFood(true)
        return
      }
      setScan({ scanId: data.scanId, imageUrl: data.imageUrl })
      setDraft(toDraft(data.analysis))
      if (data.quota) setQuota(data.quota)
    } catch (err) {
      if (isPlanRequired(err)) {
        setLocked(true)
      } else {
        // 429 carries the server's own message ("You have reached today's limit…").
        setError(errorMessage(err, 'We could not analyse that photo. Please try again.'))
        if (err?.status === 429 && quota) setQuota({ ...quota, remaining: 0 })
      }
      setImagePreview(null)
    } finally {
      setAnalyzing(false)
    }
  }

  const handleFileChange = (e) => processFile(e.target.files?.[0])

  const handleDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    processFile(e.dataTransfer.files?.[0])
  }

  const updateDraft = (key) => (e) => {
    const value = e.target.value
    setDraft(prev => ({ ...prev, [key]: value }))
    setDraftErrors(prev => ({ ...prev, [key]: undefined }))
  }

  // ─── Log ───
  const handleLogMeal = async () => {
    if (!draft) return
    const errors = validateDraft(draft)
    setDraftErrors(errors)
    if (Object.keys(errors).length) return

    const payload = {
      name: draft.name.trim(),
      calories: Number(draft.calories),
      macros: { protein: Number(draft.protein), carbs: Number(draft.carbs), fat: Number(draft.fat) }
    }
    if (scan?.scanId) payload.scanId = scan.scanId
    if (mealSlot) payload.mealSlot = mealSlot

    try {
      setLogging(true)
      setError('')
      // The API also adds the item to today's nutrition log, so nothing else to call here.
      const { data } = await apiClient.post('/food-ai/log', payload)
      if (data?.data) setHistory(prev => [data.data, ...prev])
      toast.success(`Added to ${data?.slot || 'your'} log for today.`)
      handleReset()
    } catch (err) {
      if (isPlanRequired(err)) setLocked(true)
      else setError(errorMessage(err, 'Could not log this meal.'))
    } finally {
      setLogging(false)
    }
  }

  const macroValues = draft
    ? { protein: Number(draft.protein) || 0, carbs: Number(draft.carbs) || 0, fat: Number(draft.fat) || 0 }
    : { protein: 0, carbs: 0, fat: 0 }
  const maxMacro = Math.max(macroValues.protein, macroValues.carbs, macroValues.fat, 1)
  const outOfScans = quota && quota.remaining <= 0
  const busy = preparing || analyzing

  if (locked) {
    return (
      <div className="relative max-w-4xl mx-auto min-h-[500px] pb-20 space-y-6 pt-2">
        <PageHeader eyebrow="Food AI" title="Food Analysis" subtitle="Estimate calories and macros from a photo of your meal." />
        <PlanRequiredNotice
          title="Food AI is part of a paid plan"
          message="Upgrade to scan meal photos for calorie and macro estimates and add them to your nutrition log in one step."
        />
      </div>
    )
  }

  return (
    <div className="relative max-w-4xl mx-auto min-h-[500px] pb-20 space-y-6 pt-2">
      <PageHeader
        eyebrow="Food AI"
        title="Food Analysis"
        subtitle="Estimate calories and macros from a photo of your meal."
        action={<QuotaLine quota={quota} />}
      />

      {error && (
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 border border-[#B42318]/20 text-[#B42318] text-sm font-semibold" role="alert">
          <AlertCircle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-snug">{error}</p>
        </div>
      )}

      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        aria-label="Upload meal photo"
      />

      {/* ── Not food ── */}
      {notFood && !busy && (
        <div className="glass-l1 rounded-[24px] p-8 text-center flex flex-col items-center gap-3" role="status">
          {imagePreview && (
            <img src={imagePreview} alt="The photo you uploaded" className="w-28 h-28 rounded-2xl object-cover border border-white/60" />
          )}
          <h2 className="text-base font-bold text-ink-950">That photo doesn't look like food</h2>
          <p className="text-sm text-ink-500 max-w-sm">Try a clear, well-lit photo of the plate taken from above.</p>
          <Button variant="secondary" size="sm" onClick={handleReset}>
            <RotateCcw size={13} className="mr-1.5" aria-hidden="true" /> Try another photo
          </Button>
        </div>
      )}

      {/* ── Upload drop zone ── */}
      {!draft && !busy && !notFood && (
        <div
          onDragOver={(e) => { e.preventDefault(); if (!outOfScans) setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={outOfScans ? (e) => e.preventDefault() : handleDrop}
          onClick={outOfScans ? undefined : handleUploadClick}
          onKeyDown={(e) => { if (!outOfScans && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); handleUploadClick() } }}
          role="button"
          tabIndex={outOfScans ? -1 : 0}
          aria-disabled={outOfScans || undefined}
          aria-label="Choose a meal photo to analyse, or drop one here"
          className={`glass-l1 rounded-[24px] p-8 md:p-14 text-center transition-all border-2 border-dashed ${
            outOfScans
              ? 'border-black/10 opacity-60 cursor-not-allowed'
              : dragOver
                ? 'border-ink-950 bg-white/80 cursor-pointer'
                : 'border-black/15 hover:border-ink-950/40 hover:bg-white/60 cursor-pointer'
          }`}
        >
          <div className="flex flex-col items-center max-w-md mx-auto">
            <div className="w-16 h-16 rounded-full bg-ink-950 text-white flex items-center justify-center mb-5 shadow-sm" aria-hidden="true">
              <Camera size={26} />
            </div>
            <h2 className="text-lg font-bold text-ink-950 mb-1">
              {outOfScans ? "You've used today's scans" : 'Drop a meal photo here'}
            </h2>
            <p className="text-sm text-ink-500 mb-6">
              {outOfScans ? 'Your scans reset tomorrow. You can still add food by hand in the nutrition tracker.' : 'JPG, PNG or WebP. Large photos are resized before upload.'}
            </p>
            {outOfScans ? (
              <Link to="/dashboard/nutrition" className="text-sm font-bold text-ink-950 underline underline-offset-4">Open nutrition tracker</Link>
            ) : (
              <span className="inline-flex items-center h-11 px-6 rounded-full bg-[#0B0B0C] text-white text-xs font-bold uppercase tracking-[0.12em]" aria-hidden="true">
                <Upload size={14} className="mr-2" /> Select photo
              </span>
            )}
          </div>
        </div>
      )}

      {/* ── Analyzing ── */}
      {busy && (
        <div className="glass-l1 rounded-[24px] p-12 text-center flex flex-col items-center" role="status" aria-live="polite">
          {imagePreview && (
            <div className="w-32 h-32 rounded-2xl overflow-hidden mb-6 border border-white/60 shadow-sm">
              <img src={imagePreview} alt="Meal being analysed" className="w-full h-full object-cover" />
            </div>
          )}
          <div className="w-8 h-8 border-2 border-ink-950 border-t-transparent rounded-full animate-spin mb-4" aria-hidden="true" />
          <h2 className="text-base font-bold text-ink-950 mb-1">{preparing ? 'Preparing photo' : 'Analysing meal'}</h2>
          <p className="text-xs text-ink-500 max-w-xs">This usually takes a few seconds.</p>
        </div>
      )}

      {/* ── Result (editable before logging) ── */}
      {draft && !busy && (
        <div className="glass-l2 rounded-[24px] p-6 md:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-black/10">
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-ink-500">AI estimate</p>
              <h2 className="text-2xl font-bold text-ink-950 capitalize">{draft.name || 'Unnamed meal'}</h2>
            </div>
            <Button variant="secondary" size="sm" onClick={handleReset}>
              <RotateCcw size={13} className="mr-1.5" aria-hidden="true" /> New photo
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {imagePreview && (
              <div className="md:col-span-5 h-56 rounded-2xl overflow-hidden border border-white/60 shadow-sm">
                <img src={imagePreview} alt={draft.name || 'Your meal'} className="w-full h-full object-cover" />
              </div>
            )}

            <div className={imagePreview ? 'md:col-span-7 space-y-5' : 'md:col-span-12 space-y-5'}>
              <div className="space-y-3.5">
                <MacroBar label="Protein" value={macroValues.protein} max={maxMacro} tone="bg-ink-950" />
                <MacroBar label="Carbs" value={macroValues.carbs} max={maxMacro} tone="bg-ink-700" />
                <MacroBar label="Fat" value={macroValues.fat} max={maxMacro} tone="bg-ink-500" />
              </div>
              <p className="flex items-start gap-2 text-xs text-ink-500 leading-relaxed">
                <Info size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                These numbers are an estimate from the photo. Check them and correct anything that looks off before you log.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="col-span-2 md:col-span-5">
              <Input label="Meal name" value={draft.name} onChange={updateDraft('name')} maxLength={100} error={draftErrors.name} />
            </div>
            <Input label="Calories (kcal)" type="number" inputMode="numeric" min="0" max="5000" value={draft.calories} onChange={updateDraft('calories')} error={draftErrors.calories} />
            <Input label="Protein (g)" type="number" inputMode="numeric" min="0" max="500" value={draft.protein} onChange={updateDraft('protein')} error={draftErrors.protein} />
            <Input label="Carbs (g)" type="number" inputMode="numeric" min="0" max="1000" value={draft.carbs} onChange={updateDraft('carbs')} error={draftErrors.carbs} />
            <Input label="Fat (g)" type="number" inputMode="numeric" min="0" max="500" value={draft.fat} onChange={updateDraft('fat')} error={draftErrors.fat} />
            <Select label="Meal" value={mealSlot} onChange={(e) => setMealSlot(e.target.value)}>
              <option value="">By time of day</option>
              {MEAL_SLOTS.map(slot => <option key={slot} value={slot}>{slot}</option>)}
            </Select>
          </div>

          <div className="pt-4 border-t border-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-ink-500">Logging adds this to today's nutrition log.</p>
            <Button onClick={handleLogMeal} loading={logging} className="w-full sm:w-auto">
              Log meal
            </Button>
          </div>
        </div>
      )}

      {/* ── Today's scans ── */}
      <section className="glass-l1 rounded-[24px] p-6 space-y-4" aria-labelledby="food-ai-history-title">
        <div className="flex items-center justify-between border-b border-black/10 pb-3">
          <h2 id="food-ai-history-title" className="text-sm font-bold text-ink-950 uppercase tracking-wider">
            Logged today
          </h2>
          {history.length > 0 && (
            <span className="text-xs font-semibold text-ink-500 tabular-nums">
              {history.length} {history.length === 1 ? 'meal' : 'meals'}
            </span>
          )}
        </div>

        {historyLoading ? (
          <SkeletonCard lines={3} />
        ) : historyError ? (
          <div className="text-center py-6 space-y-3" role="alert">
            <p className="text-sm font-semibold text-ink-950">{historyError}</p>
            <Button variant="secondary" size="sm" onClick={retryHistory}>Retry</Button>
          </div>
        ) : history.length === 0 ? (
          <EmptyState
            icon={UtensilsCrossed}
            title="Nothing logged from a photo today"
            description="Scan a meal above, check the numbers, and log it to add it to today's nutrition log."
          />
        ) : (
          <ul className="space-y-2">
            {history.map((item, i) => (
              <li
                key={item._id || `meal-${i}`}
                className="bg-white/60 border border-white/70 p-3.5 rounded-2xl flex items-center gap-4"
              >
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-black/5 shrink-0 border border-black/10">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-ink-300" aria-hidden="true">
                      <ImageIcon size={18} />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-ink-950 truncate capitalize">{item.name || 'Logged meal'}</h3>
                  <p className="text-xs text-ink-500 font-medium mt-0.5 tabular-nums">
                    {item.loggedAt ? new Date(item.loggedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                    {item.macros ? ` · P ${Math.round(item.macros.protein || 0)}g · C ${Math.round(item.macros.carbs || 0)}g · F ${Math.round(item.macros.fat || 0)}g` : ''}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-base font-extrabold text-ink-950 tabular-nums">{Math.round(item.calories || 0)}</span>
                  <span className="text-[12px] font-medium text-ink-500 ml-1">kcal</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

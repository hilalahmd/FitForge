const fs = require('fs');
const path = require('path');

const targetPath = path.resolve('frontend/src/features/client/pages/FoodAIPage.jsx');

const content = `import { useState, useRef, useEffect } from 'react'
import { Camera, Image as ImageIcon, RotateCcw, Lock, AlertCircle, Upload, Edit2, Info, Sparkles, UtensilsCrossed, ChevronRight } from 'lucide-react'
import { useAuth } from '../../../shared/context/AuthContext'
import { useNavigate } from 'react-router-dom'
import API from '../../../shared/utils/api'
import { addMealItem } from '../services/nutrition.service'
import { PageHeader, LabelBox, MetaCorner, StatTile } from '../../../shared/components/EditorialPrimitives'
import EmptyState from '../../../shared/components/EmptyState'

// ─── Greyscale ramp macro bar ─────────────────────────────────────────────
function AIMacroBar({ label, value, max, tone = 'ink-950', delay = 0 }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0
  const [animated, setAnimated] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setAnimated(true), delay)
    return () => clearTimeout(t)
  }, [delay])

  const barBg = tone === 'ink-950' ? 'bg-ink-950' : tone === 'ink-700' ? 'bg-ink-700' : 'bg-ink-500'

  return (
    <div className="flex items-center gap-4">
      <span className="text-[12px] font-medium text-ink-500 w-16">{label}</span>
      <div
        className="flex-1 h-2 rounded-full overflow-hidden bg-black/[0.06]"
        role="progressbar"
        aria-valuenow={value}
        aria-label={\`\${label}: \${value}g\`}
      >
        <div
          className={\`h-full rounded-full transition-all duration-700 ease-out \${barBg}\`}
          style={{ width: animated ? \`\${pct}%\` : '0%' }}
        />
      </div>
      <span className="font-bold text-xs text-ink-950 w-12 text-right tabular-nums">{value || 0}g</span>
    </div>
  )
}

export default function FoodAIPage() {
  const navigate = useNavigate()
  const { role, subscriptionTier } = useAuth()
  const fileInputRef = useRef(null)

  const [analyzing, setAnalyzing] = useState(false)
  const [result, setResult] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [error, setError] = useState(null)
  const [loggedMeals, setLoggedMeals] = useState([])
  const [dragOver, setDragOver] = useState(false)
  const [selectedMealIndex, setSelectedMealIndex] = useState("1") // Default to Lunch

  const isFreeClient = role === 'user' && subscriptionTier === 'free'

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const res = await fetch(\`\${API}/food-ai/history\`, { credentials: 'include' })
        if (res.ok) {
          const data = await res.json()
          setLoggedMeals(Array.isArray(data) ? data : [])
        }
      } catch (err) {
        console.error('Failed to load food AI history', err)
      }
    }
    if (!isFreeClient) fetchHistory()
  }, [isFreeClient])

  const handleUploadClick = () => {
    if (fileInputRef.current) fileInputRef.current.click()
  }

  const processFile = async (file) => {
    if (!file) return
    const reader = new FileReader()
    reader.onloadend = async () => {
      const base64String = reader.result
      setImagePreview(base64String)
      setAnalyzing(true)
      setError(null)

      try {
        const res = await fetch(\`\${API}/food-ai/analyze-image\`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ imageBase64: base64String })
        })

        const data = await res.json()
        if (!res.ok) throw new Error(data.error || data.message || 'Failed to analyze image')

        setResult(data.analysis)
      } catch (err) {
        console.error(err)
        setError(err.message)
        setImagePreview(null)
      } finally {
        setAnalyzing(false)
        if (fileInputRef.current) fileInputRef.current.value = ''
      }
    }
    reader.readAsDataURL(file)
  }

  const handleFileChange = (e) => processFile(e.target.files?.[0])

  const handleDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    processFile(e.dataTransfer.files?.[0])
  }

  const handleReset = () => {
    setAnalyzing(false)
    setResult(null)
    setImagePreview(null)
    setError(null)
  }

  const handleLogMeal = async () => {
    if (!result) return
    try {
      setAnalyzing(true)
      const res = await fetch(\`\${API}/food-ai/log\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: result.name || 'Unknown Meal',
          calories: result.calories,
          macros: result.macros,
          imageUrl: imagePreview
        })
      })

      if (!res.ok) throw new Error('Failed to save meal to database')

      const savedMeal = await res.json()
      setLoggedMeals(prev => [savedMeal, ...prev])

      // Save to Nutrition Tracker
      const dateString = new Date().toLocaleDateString('en-CA')
      const nutritionItem = {
        name: result.name || 'Unknown Meal',
        calories: result.calories,
        protein: result.macros?.protein || 0,
        carbs: result.macros?.carbs || 0,
        fat: result.macros?.fat || 0
      }
      await addMealItem(dateString, Number(selectedMealIndex), nutritionItem)

      handleReset()
    } catch (err) {
      setError(err.message)
    } finally {
      setAnalyzing(false)
    }
  }

  const maxMacro = result
    ? Math.max(result.macros?.carbs || 0, result.macros?.protein || 0, result.macros?.fat || 0, 1)
    : 1

  return (
    <div className="relative max-w-4xl mx-auto min-h-[500px] pb-20 space-y-6 pt-2">
      {/* ── Page Header ── */}
      <PageHeader
        eyebrow="AI COMPUTER VISION"
        title="Food Analysis"
        callout="Instant macro breakdown from photo"
        action={
          <div className="flex items-center gap-2">
            <MetaCorner section="VISION ENGINE" counter="v2.4" />
          </div>
        }
      />

      <div className="relative">
        {/* ── Free tier lock overlay ── */}
        {isFreeClient && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center text-center p-8 rounded-panel bg-white/85 backdrop-blur-xl border border-white/80 shadow-card">
            <div className="w-14 h-14 rounded-full bg-ink-950 text-white flex items-center justify-center mb-4">
              <Lock size={22} />
            </div>
            <h3 className="text-xl font-bold text-ink-950 mb-2 font-display">AI Vision Locked</h3>
            <p className="text-sm text-ink-500 max-w-sm mb-6 leading-relaxed">
              Upgrade to a premium plan to unlock instant AI nutritional breakdowns and automated macro logging.
            </p>
            <button
              onClick={() => navigate('/plans')}
              className="btn-primary"
            >
              Explore Plans
            </button>
          </div>
        )}

        <div className={\`space-y-6 \${isFreeClient ? 'filter blur-sm pointer-events-none select-none' : ''}\`}>
          {/* ── Error banner ── */}
          {error && (
            <div
              className="flex items-center gap-3 p-4 rounded-tile bg-red-50 border border-danger/20 text-danger text-sm font-semibold"
              role="alert"
            >
              <AlertCircle size={18} className="shrink-0 text-danger" />
              <p className="leading-snug">{error}</p>
            </div>
          )}

          <input
            type="file"
            accept="image/*"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
            aria-label="Upload meal photo"
          />

          {/* ── Upload drop zone ── */}
          {!result && !analyzing && (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={handleUploadClick}
              className={\`glass-l1 rounded-panel p-8 md:p-14 text-center cursor-pointer transition-all border-dashed \${
                dragOver
                  ? 'border-ink-950 bg-white/80 scale-[1.01]'
                  : 'border-black/15 hover:border-ink-950/40 hover:bg-white/60'
              }\`}
              role="button"
              tabIndex={0}
              aria-label="Drag and drop meal photo or click to upload"
              onKeyDown={(e) => e.key === 'Enter' && handleUploadClick()}
            >
              <div className="flex flex-col items-center max-w-md mx-auto">
                <div className="w-16 h-16 rounded-full bg-ink-950 text-white flex items-center justify-center mb-5 shadow-sm">
                  <Camera size={26} />
                </div>
                <h3 className="text-lg font-bold text-ink-950 mb-1">
                  Drag and drop your meal photo
                </h3>
                <p className="text-sm text-ink-500 mb-6">
                  Supports JPG, PNG, WebP up to 10MB
                </p>
                <div className="btn-primary pointer-events-none">
                  <Upload size={14} className="mr-2" />
                  Select Photo
                </div>
              </div>
            </div>
          )}

          {/* ── Analyzing state ── */}
          {analyzing && !result && (
            <div className="glass-l1 rounded-panel p-12 text-center flex flex-col items-center">
              {imagePreview && (
                <div className="w-32 h-32 rounded-tile overflow-hidden mb-6 relative border border-white/60 shadow-sm">
                  <img src={imagePreview} alt="Analyzing preview" className="w-full h-full object-cover filter grayscale contrast-125" />
                  <div className="absolute inset-x-0 h-1 bg-ink-950 top-0 animate-pulse" />
                </div>
              )}
              <div className="w-8 h-8 border-2 border-ink-950 border-t-transparent rounded-full animate-spin mb-4" />
              <h4 className="text-base font-bold text-ink-950 mb-1">Analyzing Meal</h4>
              <p className="text-xs text-ink-500 max-w-xs">
                Scanning dish composition, portion sizing, and estimated macronutrients...
              </p>
            </div>
          )}

          {/* ── Analysis Result ── */}
          {result && (
            <div className="glass-l2 rounded-panel p-6 md:p-8 space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-line">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="eyebrow text-ink-500">IDENTIFIED DISH</span>
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-ink-950 text-white">
                      {result.confidence || 92}% MATCH
                    </span>
                  </div>
                  <h3 className="text-2xl font-bold text-ink-950 capitalize">{result.name}</h3>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleReset}
                    className="btn-secondary text-xs py-2 px-3.5"
                  >
                    <RotateCcw size={13} className="mr-1.5" />
                    New Photo
                  </button>
                </div>
              </div>

              {/* Layout: Image + Macros */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                {imagePreview && (
                  <div className="md:col-span-5 h-56 rounded-tile overflow-hidden border border-white/60 shadow-sm">
                    <img src={imagePreview} alt={result.name} className="w-full h-full object-cover" />
                  </div>
                )}

                <div className={imagePreview ? "md:col-span-7 space-y-5" : "md:col-span-12 space-y-5"}>
                  <div className="glass-tile p-5 rounded-tile flex items-center justify-between">
                    <div>
                      <span className="eyebrow text-ink-500">ESTIMATED ENERGY</span>
                      <div className="flex items-baseline gap-1 mt-1">
                        <span className="text-4xl font-extrabold text-ink-950 font-display tabular-nums">
                          {result.calories}
                        </span>
                        <span className="text-sm font-semibold text-ink-500">kcal</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3.5 pt-1">
                    <AIMacroBar label="Protein" value={result.macros?.protein || 0} max={maxMacro} tone="ink-950" delay={50} />
                    <AIMacroBar label="Carbs"   value={result.macros?.carbs   || 0} max={maxMacro} tone="ink-700" delay={120} />
                    <AIMacroBar label="Fat"     value={result.macros?.fat     || 0} max={maxMacro} tone="ink-500" delay={180} />
                  </div>
                </div>
              </div>

              {/* Log actions */}
              <div className="pt-4 border-t border-line flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-ink-500 font-medium">Log into:</span>
                  <select
                    value={selectedMealIndex}
                    onChange={(e) => setSelectedMealIndex(e.target.value)}
                    className="h-10 px-3 rounded-control text-xs font-semibold bg-white/80 border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
                    aria-label="Select meal slot"
                  >
                    <option value="0">Breakfast</option>
                    <option value="1">Lunch</option>
                    <option value="2">Dinner</option>
                    <option value="3">Snacks</option>
                  </select>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={handleLogMeal}
                    disabled={analyzing}
                    className="btn-primary w-full sm:w-auto"
                  >
                    {analyzing ? 'Logging...' : 'Confirm & Log Meal'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── Recent Analyses History ── */}
          <div className="glass-l1 rounded-panel p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="text-sm font-bold text-ink-950 uppercase tracking-wider">
                Recent Scans
              </h3>
              {loggedMeals.length > 0 && (
                <span className="text-xs font-semibold text-ink-500 tabular-nums">
                  {loggedMeals.length} records
                </span>
              )}
            </div>

            {loggedMeals.length === 0 ? (
              <EmptyState
                icon={UtensilsCrossed}
                title="No meal scans yet"
                description="Upload a photo above to automatically identify dish macronutrients and track calories."
              />
            ) : (
              <div className="space-y-2">
                {loggedMeals.map((item, i) => (
                  <div
                    key={item._id || item.id || \`meal-\${i}\`}
                    className="glass-tile p-3.5 rounded-tile flex items-center gap-4 transition-all hover:bg-white/70"
                  >
                    <div className="w-12 h-12 rounded-control overflow-hidden bg-black/5 shrink-0 border border-black/10">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-ink-300">
                          <ImageIcon size={18} />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-bold text-ink-950 truncate capitalize">
                        {item.name || 'Logged Meal'}
                      </h4>
                      <p className="text-xs text-ink-500 font-medium mt-0.5">
                        {item.loggedAt
                          ? new Date(item.loggedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' · ' + new Date(item.loggedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })
                          : 'Logged recently'}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-base font-extrabold text-ink-950 tabular-nums">
                        {item.calories}
                      </span>
                      <span className="text-[11px] font-medium text-ink-500 ml-1">kcal</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
`;

fs.writeFileSync(targetPath, content, 'utf8');
console.log('FoodAIPage successfully rewritten!');

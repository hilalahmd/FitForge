import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, Loader2, ArrowRight, Camera, AlertCircle, ChevronRight, Zap, Target, Trophy, Clock } from 'lucide-react'
import API from '../../../shared/utils/api'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import { EditorialHeadline, LabelBox, LabelStack, MetaCorner, StatTile } from '../../../shared/components/EditorialPrimitives'

const SLOTS = ['front', 'back', 'left', 'right']
const SLOT_LABELS = { front: 'Front View', back: 'Back View', left: 'Left Side', right: 'Right Side' }
const TIMELINE_KEYS = ['threeMonths', 'sixMonths', 'oneYear']

function GeneratedImage({ prompt, altText, originalImage }) {
  const [imageUrl, setImageUrl] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchImage = async () => {
      try {
        setLoading(true)
        const res = await fetch(`${API}/transformation/generate-image`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ 
            prompt,
            originalImageBase64: originalImage 
          })
        })
        const data = await res.json()
        if (data.imageUrl) {
          setImageUrl(data.imageUrl)
        }
      } catch (err) {
        console.error('Error fetching image:', err)
      } finally {
        setLoading(false)
      }
    }
    if (prompt) fetchImage()
  }, [prompt, originalImage])

  if (loading) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-black/40 backdrop-blur-md text-white p-4 text-center">
        <Loader2 size={24} className="animate-spin text-white mb-2" />
        <span className="text-xs font-semibold tracking-wider uppercase">Generating AI Physique Projection...</span>
      </div>
    )
  }
  if (!imageUrl) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-black/40 text-ink-500 text-xs font-medium">
        Failed to render image
      </div>
    )
  }

  return <img src={imageUrl} alt={altText} className="w-full h-full object-cover relative z-10" />
}

const TIMELINE_CONFIG = {
  threeMonths: {
    label: '3 Months',
    short: '3M',
    icon: Clock,
    desc: 'Foundation & adaptation',
    silhouettePhase: 1,
  },
  sixMonths: {
    label: '6 Months',
    short: '6M',
    icon: Target,
    desc: 'Muscular density & definition',
    silhouettePhase: 2,
  },
  oneYear: {
    label: '1 Year',
    short: '1Y',
    icon: Trophy,
    desc: 'Peak transformation',
    silhouettePhase: 3,
  },
}

/* ── Progressive body silhouette SVG (Monochrome Greyscale) ───────────────── */
function TransformedSilhouette({ phase = 1, goal = 'Both' }) {
  const shoulderW = phase === 1 ? 80 : phase === 2 ? 90 : 100
  const waistW    = phase === 1 ? 55 : phase === 2 ? 48 : 40
  const hipW      = phase === 1 ? 62 : phase === 2 ? 60 : 58
  const neckW     = 18
  const headR     = 20

  const showMuscles = goal === 'Build Muscle' || goal === 'Both'
  const muscleLine  = phase >= 2 && showMuscles

  return (
    <svg viewBox="0 0 160 340" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={`bodyGrad-${phase}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E2024" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#0B0B0C" stopOpacity="0.95" />
        </linearGradient>
      </defs>

      {/* Head */}
      <circle cx="80" cy="28" r={headR} fill={`url(#bodyGrad-${phase})`} stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
      {/* Neck */}
      <rect x={80 - neckW/2} y="46" width={neckW} height="14" rx="4" fill={`url(#bodyGrad-${phase})`} stroke="rgba(255,255,255,0.15)" strokeWidth="1" />

      {/* Torso */}
      <path
        d={`M${80-shoulderW/2},62 Q${80-shoulderW/2-8},90 ${80-waistW/2},130 Q${80-hipW/2-4},148 ${80-hipW/2},165 L${80+hipW/2},165 Q${80+hipW/2+4},148 ${80+waistW/2},130 Q${80+shoulderW/2+8},90 ${80+shoulderW/2},62 Z`}
        fill={`url(#bodyGrad-${phase})`}
        stroke="rgba(255,255,255,0.25)"
        strokeWidth="1.2"
      />

      {/* Abs lines */}
      {phase >= 2 && (goal === 'Lose Fat' || goal === 'Both') && [100, 115].map((y, i) => (
        <line key={i} x1={80-12} y1={y} x2={80+12} y2={y} stroke="rgba(255,255,255,0.4)" strokeWidth="1.5" strokeLinecap="round" />
      ))}
      {phase >= 3 && (goal === 'Lose Fat' || goal === 'Both') && (
        <line x1={80} y1="95" x2={80} y2="130" stroke="rgba(255,255,255,0.4)" strokeWidth="1.5" strokeLinecap="round" />
      )}

      {/* Chest separation */}
      {muscleLine && (
        <line x1={80-2} y1="68" x2={80-2} y2="90" stroke="rgba(255,255,255,0.4)" strokeWidth="1.5" strokeLinecap="round" />
      )}

      {/* Arms */}
      <path
        d={`M${80-shoulderW/2+4},68 Q${80-shoulderW/2-12},100 ${80-shoulderW/2-8},145 L${80-shoulderW/2+4},145 Q${80-shoulderW/2+6},100 ${80-shoulderW/2+8},68 Z`}
        fill={`url(#bodyGrad-${phase})`}
        stroke="rgba(255,255,255,0.15)"
        strokeWidth="1"
      />
      <path
        d={`M${80+shoulderW/2-4},68 Q${80+shoulderW/2+12},100 ${80+shoulderW/2+8},145 L${80+shoulderW/2-4},145 Q${80+shoulderW/2-6},100 ${80+shoulderW/2-8},68 Z`}
        fill={`url(#bodyGrad-${phase})`}
        stroke="rgba(255,255,255,0.15)"
        strokeWidth="1"
      />

      {/* Forearms */}
      <path
        d={`M${80-shoulderW/2-7},145 Q${80-shoulderW/2-14},170 ${80-shoulderW/2-10},195 L${80-shoulderW/2-2},195 Q${80-shoulderW/2+2},170 ${80-shoulderW/2+5},145 Z`}
        fill={`url(#bodyGrad-${phase})`}
      />
      <path
        d={`M${80+shoulderW/2+7},145 Q${80+shoulderW/2+14},170 ${80+shoulderW/2+10},195 L${80+shoulderW/2+2},195 Q${80+shoulderW/2-2},170 ${80+shoulderW/2-5},145 Z`}
        fill={`url(#bodyGrad-${phase})`}
      />

      {/* Legs */}
      <path
        d={`M${80-hipW/2+4},165 Q${80-hipW/2-6},200 ${80-hipW/2-4},250 L${80-hipW/2+14},250 Q${80-hipW/2+10},200 ${80-hipW/2+16},165 Z`}
        fill={`url(#bodyGrad-${phase})`}
        stroke="rgba(255,255,255,0.15)"
        strokeWidth="1"
      />
      <path
        d={`M${80+hipW/2-4},165 Q${80+hipW/2+6},200 ${80+hipW/2+4},250 L${80+hipW/2-14},250 Q${80+hipW/2-10},200 ${80+hipW/2-16},165 Z`}
        fill={`url(#bodyGrad-${phase})`}
        stroke="rgba(255,255,255,0.15)"
        strokeWidth="1"
      />

      {/* Calves */}
      <path
        d={`M${80-hipW/2-2},250 Q${80-hipW/2-8},280 ${80-hipW/2-4},315 L${80-hipW/2+10},315 Q${80-hipW/2+8},280 ${80-hipW/2+16},250 Z`}
        fill={`url(#bodyGrad-${phase})`}
      />
      <path
        d={`M${80+hipW/2+2},250 Q${80+hipW/2+8},280 ${80+hipW/2+4},315 L${80+hipW/2-10},315 Q${80+hipW/2-8},280 ${80+hipW/2-16},250 Z`}
        fill={`url(#bodyGrad-${phase})`}
      />
    </svg>
  )
}

export default function TransformPreviewPage() {
  const navigate = useNavigate()
  const fileRefs = useRef({})

  const [uploads, setUploads]     = useState({ front: null, back: null, left: null, right: null })
  const [previews, setPreviews]   = useState({ front: null, back: null, left: null, right: null })
  const [goal, setGoal]           = useState('')
  const [timeline, setTimeline]   = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError]         = useState(null)
  const [result, setResult]       = useState(null)
  const [activeTab, setActiveTab] = useState('threeMonths')

  const handleUploadClick = (slot) => fileRefs.current[slot]?.click()

  const handleFileChange = (slot, e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onloadend = () => {
      setUploads(prev  => ({ ...prev,  [slot]: reader.result }))
      setPreviews(prev => ({ ...prev, [slot]: reader.result }))
    }
    reader.readAsDataURL(file)
  }

  const allUploaded  = SLOTS.every(s => uploads[s] !== null)
  const canGenerate  = allUploaded && goal !== '' && timeline !== ''

  const handleGenerate = async () => {
    setIsGenerating(true)
    setError(null)
    try {
      const res = await fetch(`${API}/transformation/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ images: uploads, goal, timeline })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Analysis failed')
      setResult(data.analysis)
      setActiveTab('threeMonths')
    } catch (err) {
      setError(err.message)
    } finally {
      setIsGenerating(false)
    }
  }

  const handleReset = () => {
    setUploads({ front: null, back: null, left: null, right: null })
    setPreviews({ front: null, back: null, left: null, right: null })
    setGoal(''); setTimeline(''); setResult(null); setError(null)
  }

  return (
    <div className="min-h-screen bg-canvas-gradient text-ink-950 font-editorial pt-24 pb-20 relative">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* ── Editorial Header ── */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="flex justify-center mb-4">
            <MetaCorner leftText="AI PHYSIQUE LAB" rightText="FITFORGE EDITORIAL" />
          </div>
          <div className="mb-4">
            <EditorialHeadline as="h1" size="display-l" align="center">
              See Your Transformation<br />Before You Start.
            </EditorialHeadline>
          </div>
          <div className="flex justify-center mb-6">
            <LabelStack labels={["AI-POWERED PREDICTIONS", "3M · 6M · 1 YEAR MILESTONES"]} />
          </div>
          <p className="text-ink-500 font-medium text-base sm:text-lg max-w-xl mx-auto">
            Upload 4 standard angles, choose your body objective, and evaluate your projected anatomical composition.
          </p>
        </div>

        {/* ── Error Banner ── */}
        {error && (
          <div className="bg-status-danger/10 border border-status-danger/30 text-status-danger p-4 rounded-xl flex items-center gap-3 mb-8 shadow-sm">
            <AlertCircle size={20} className="shrink-0" />
            <p className="text-sm font-semibold">{error}</p>
          </div>
        )}

        {/* ── Upload & Goal Form ── */}
        {!result && (
          <Card variant="glass-l2" className="p-6 sm:p-10 space-y-10">
            {/* Step 1: Uploads */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold uppercase tracking-widest text-ink-950 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-ink-950 text-white flex items-center justify-center text-xs font-bold">1</span>
                  Upload 4 Reference Photos
                </h2>
                <span className="text-xs text-ink-500 font-mono">
                  {Object.values(uploads).filter(Boolean).length} / 4 READY
                </span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {SLOTS.map(slot => (
                  <div key={slot}>
                    <input 
                      type="file" 
                      accept="image/*" 
                      capture="environment"
                      ref={el => fileRefs.current[slot] = el}
                      onChange={e => handleFileChange(slot, e)}
                      className="hidden"
                    />
                    <div
                      onClick={() => handleUploadClick(slot)}
                      className={`relative flex flex-col items-center justify-center border-2 border-dashed rounded-2xl cursor-pointer transition-all duration-300 overflow-hidden aspect-[3/4] ${
                        previews[slot]
                          ? 'border-ink-950 bg-black/5'
                          : 'border-ink-950/20 bg-white/40 hover:border-ink-950/50 hover:bg-white/60'
                      }`}
                    >
                      {previews[slot] ? (
                        <>
                          <img src={previews[slot]} alt={slot} className="absolute inset-0 w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-ink-950/50 backdrop-blur-[2px] flex flex-col items-center justify-center p-2 text-center">
                            <CheckCircle2 size={24} className="text-white mb-1.5" />
                            <span className="text-white font-semibold text-xs tracking-wide">{SLOT_LABELS[slot]}</span>
                            <span className="text-white/70 text-[10px] mt-0.5">Click to replace</span>
                          </div>
                        </>
                      ) : (
                        <div className="p-4 text-center flex flex-col items-center justify-center">
                          <div className="w-10 h-10 rounded-full bg-white/80 border border-white flex items-center justify-center mb-3 shadow-sm">
                            <Camera size={18} className="text-ink-700" />
                          </div>
                          <span className="text-ink-950 font-semibold text-xs uppercase tracking-wider">{SLOT_LABELS[slot]}</span>
                          <span className="text-ink-500 text-[11px] mt-1">Tap to capture or upload</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-line" />

            {/* Step 2: Goal */}
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-widest text-ink-950 flex items-center gap-2 mb-4">
                <span className="w-6 h-6 rounded-full bg-ink-950 text-white flex items-center justify-center text-xs font-bold">2</span>
                Select Primary Objective
              </h2>
              <div className="flex flex-wrap gap-3">
                {['Lose Fat', 'Build Muscle', 'Both'].map(g => (
                  <button 
                    key={g} 
                    type="button"
                    onClick={() => setGoal(g)}
                    className={`px-6 py-3 rounded-full text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                      goal === g
                        ? 'bg-ink-950 text-white shadow-md'
                        : 'bg-white/60 hover:bg-white text-ink-700 border border-white/80'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-line" />

            {/* Step 3: Timeline */}
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-widest text-ink-950 flex items-center gap-2 mb-4">
                <span className="w-6 h-6 rounded-full bg-ink-950 text-white flex items-center justify-center text-xs font-bold">3</span>
                Select Projection Horizon
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { key: '3 Months', icon: Clock, desc: 'Foundation & adaptation' },
                  { key: '6 Months', icon: Target, desc: 'Visible density & cut' },
                  { key: '1 Year',   icon: Trophy, desc: 'Peak anatomical change' },
                ].map(t => {
                  const Icon = t.icon
                  const active = timeline === t.key
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setTimeline(t.key)}
                      className={`p-4 rounded-xl text-left transition-all duration-200 cursor-pointer border flex flex-col justify-between ${
                        active
                          ? 'bg-ink-950 text-white border-ink-950 shadow-md'
                          : 'bg-white/60 hover:bg-white text-ink-950 border-white/80'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs uppercase tracking-widest font-mono opacity-80">MILESTONE</span>
                        <Icon size={16} className={active ? 'text-white' : 'text-ink-500'} />
                      </div>
                      <div>
                        <div className="text-base font-bold font-syne">{t.key}</div>
                        <div className={`text-xs mt-0.5 ${active ? 'text-white/70' : 'text-ink-500'}`}>{t.desc}</div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Action Row */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
              <p className="text-xs text-ink-500 order-2 sm:order-1">
                {!allUploaded ? 'Please upload all 4 angles to unlock synthesis.' : 'AI visual synthesizer is ready.'}
              </p>
              <Button
                variant="primary"
                onClick={handleGenerate}
                disabled={!canGenerate || isGenerating}
                loading={isGenerating}
                className="w-full sm:w-auto order-1 sm:order-2"
              >
                <Zap size={16} />
                Generate Transformation Projection
              </Button>
            </div>
          </Card>
        )}

        {/* ── Results Section ── */}
        {result && (
          <div className="space-y-8">
            {/* Current Baseline Card */}
            <Card variant="glass-l2" className="p-6 sm:p-8 flex flex-col sm:flex-row gap-6 items-start">
              <div className="w-full sm:w-36 shrink-0">
                <span className="text-[10px] font-bold uppercase tracking-widest text-ink-500 mb-2 block font-mono">Current Baseline</span>
                <div className="aspect-[3/4] rounded-xl overflow-hidden border border-line bg-black/10">
                  <img src={previews.front} alt="Baseline Before" className="w-full h-full object-cover" />
                </div>
              </div>
              <div className="flex-1">
                <div className="inline-block px-2.5 py-0.5 bg-ink-950 text-white text-[10px] font-bold tracking-wider uppercase rounded mb-2">
                  AI Anatomical Audit
                </div>
                <h2 className="text-2xl font-black font-syne text-ink-950 uppercase mb-4">Starting Point Analysis</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    ['Est. Body Fat', result.currentAnalysis?.estimatedBodyFat],
                    ['Somatic Type', result.currentAnalysis?.bodyType],
                    ['Key Strengths', result.currentAnalysis?.visibleStrengths],
                    ['Priority Areas', result.currentAnalysis?.keyAreas],
                  ].map(([label, val]) => (
                    <div key={label} className="bg-white/70 rounded-xl p-3 border border-line">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-ink-500 mb-1">{label}</p>
                      <p className="text-xs font-bold text-ink-950 leading-snug">{val}</p>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            {/* Timeline Tabs */}
            <div>
              <div className="flex justify-between items-end mb-4">
                <div>
                  <h2 className="text-xl font-black font-syne uppercase text-ink-950">Projection Horizon</h2>
                  <p className="text-xs text-ink-500">Toggle milestone to evaluate projected anatomical shift.</p>
                </div>
                <LabelBox text="PROJECTED OUTCOMES" />
              </div>

              <div className="flex gap-2 p-1.5 bg-white/50 backdrop-blur-md rounded-2xl border border-line">
                {TIMELINE_KEYS.map(key => {
                  const item = TIMELINE_CONFIG[key]
                  const Icon = item.icon
                  const active = activeTab === key
                  return (
                    <button
                      key={key}
                      onClick={() => setActiveTab(key)}
                      className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-xs uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                        active
                          ? 'bg-ink-950 text-white shadow-sm'
                          : 'text-ink-700 hover:text-ink-950 hover:bg-white/40'
                      }`}
                    >
                      <Icon size={14} />
                      <span className="hidden sm:inline">{item.label}</span>
                      <span className="sm:hidden">{item.short}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Active Timeline Content */}
            {TIMELINE_KEYS.map(key => {
              if (activeTab !== key) return null
              const t = result.timelines[key]
              const item = TIMELINE_CONFIG[key]

              return (
                <div key={key} className="space-y-6">
                  {/* Visual Side-by-Side */}
                  <Card variant="glass-l2" className="p-6 sm:p-8">
                    <div className="flex items-center justify-between mb-6">
                      <span className="text-xs font-black uppercase tracking-widest text-ink-950 flex items-center gap-2">
                        <item.icon size={15} />
                        {item.label} Anatomical Projection
                      </span>
                      <span className="text-xs text-ink-500 font-mono">PHASE {item.silhouettePhase} / 3</span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 sm:gap-8 items-end">
                      {/* Before */}
                      <div>
                        <div className="inline-block px-2.5 py-0.5 bg-white border border-line rounded text-[10px] font-bold text-ink-700 uppercase tracking-wider mb-2">
                          Day 0 · Baseline
                        </div>
                        <div className="aspect-[3/4] bg-black/10 rounded-2xl border border-line overflow-hidden relative">
                          <img src={previews.front} alt="Baseline" className="w-full h-full object-cover" />
                          <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-ink-950/80 to-transparent p-3 text-white">
                            <p className="text-[10px] font-bold uppercase tracking-wider">{result.currentAnalysis?.estimatedBodyFat} fat</p>
                          </div>
                        </div>
                      </div>

                      {/* After */}
                      <div>
                        <div className="inline-block px-2.5 py-0.5 bg-ink-950 text-white rounded text-[10px] font-bold uppercase tracking-wider mb-2">
                          {item.label} · AI Projected
                        </div>
                        <div className="aspect-[3/4] rounded-2xl border border-ink-950/30 overflow-hidden relative flex items-center justify-center bg-ink-950">
                          {t.imagePrompt ? (
                            <GeneratedImage prompt={t.imagePrompt} altText={`Projected ${item.label}`} originalImage={previews.front} />
                          ) : (
                            <div className="w-4/5 h-5/6 relative z-10">
                              <TransformedSilhouette phase={item.silhouettePhase} goal={goal} />
                            </div>
                          )}
                          <div className="absolute bottom-0 inset-x-0 p-3 bg-gradient-to-t from-black/90 to-transparent text-white z-20">
                            <p className="text-[10px] font-mono uppercase tracking-wider text-white/70">{t?.projectedBodyFat} projected</p>
                            <p className="font-bold text-xs">{t?.projectedMuscleMass}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Card>

                  {/* 4 Stat Tiles */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <StatTile label="Projected Fat" value={t?.projectedBodyFat || '—'} sub="Target level" />
                    <StatTile label="Est. Fat Loss" value={t?.fatLoss || '—'} sub="Cumulative" />
                    <StatTile label="Muscle Accrual" value={t?.projectedMuscleMass || '—'} sub="Lean mass" />
                    <StatTile label="Weekly Volume" value={`${t?.workoutsPerWeek || 4}x`} sub="Sessions / week" />
                  </div>

                  {/* Nutrition & Strategy */}
                  <div className="grid sm:grid-cols-3 gap-6">
                    <Card variant="glass-l2" className="p-6">
                      <h3 className="text-xs font-black uppercase tracking-widest text-ink-950 mb-4 font-mono">Daily Caloric Targets</h3>
                      <div className="space-y-3">
                        {[
                          ['Target Calories', `${t?.weeklyCalories} kcal`],
                          ['Target Protein', `${t?.weeklyProtein}g`],
                          ['Training Frequency', `${t?.workoutsPerWeek}x / week`],
                        ].map(([label, val]) => (
                          <div key={label} className="flex justify-between items-center py-1.5 border-b border-line last:border-0">
                            <span className="text-xs text-ink-700">{label}</span>
                            <span className="text-xs font-bold text-ink-950 font-mono">{val}</span>
                          </div>
                        ))}
                      </div>
                    </Card>

                    <Card variant="glass-l2" className="p-6 col-span-1 sm:col-span-2">
                      <h3 className="text-xs font-black uppercase tracking-widest text-ink-950 mb-2 font-mono">Periodization Milestones</h3>
                      <p className="text-xs text-ink-700 mb-4 leading-relaxed">{t?.keyChanges}</p>
                      <div className="space-y-2">
                        {t?.milestones?.map((m, i) => (
                          <div key={i} className="flex items-center gap-2.5 text-xs text-ink-950 font-medium">
                            <span className="w-4 h-4 rounded-full bg-ink-950 text-white flex items-center justify-center text-[10px] shrink-0 font-bold">
                              {i + 1}
                            </span>
                            <span>{m}</span>
                          </div>
                        ))}
                      </div>
                    </Card>
                  </div>

                  {/* Motivation Callout */}
                  <div className="p-4 rounded-xl bg-white/70 border border-line flex items-center gap-3">
                    <item.icon size={18} className="text-ink-950 shrink-0" />
                    <p className="text-xs font-medium text-ink-700 italic">"{t?.motivationNote}"</p>
                  </div>
                </div>
              )
            })}

            {/* Bottom Actions */}
            <div className="flex flex-col sm:flex-row gap-4 items-center pt-4">
              <Button variant="secondary" onClick={handleReset} className="w-full sm:w-auto">
                Reset & Scan Another
              </Button>
              <Button variant="primary" onClick={() => navigate('/trainers')} className="w-full sm:flex-1">
                Book a Verified Coach to Execute This Plan
                <ArrowRight size={16} />
              </Button>
            </div>

            <p className="text-center text-ink-500 text-[11px] pb-4">
              AI-generated projection is for physiological illustration only. Actual adaptations require progressive overload, strict macronutrient compliance, and recuperation.
            </p>
          </div>
        )}

      </div>
    </div>
  )
}

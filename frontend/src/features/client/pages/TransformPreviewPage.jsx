import { useState, useRef } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Loader2, ArrowRight, Camera, AlertCircle, Clock, Target, Trophy, ImageIcon, RotateCcw } from 'lucide-react'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { useAuth } from '../../../shared/context/AuthContext'
import { loginPathWithReturn } from '../../../shared/utils/navigation'
import Button from '../../../shared/components/Button'
import { PageHeader } from '../../../shared/components/EditorialPrimitives'
import { downscaleImage } from '../utils/downscaleImage'

const GOALS = ['Lose Fat', 'Build Muscle', 'Both']
const TIMELINE_KEYS = ['threeMonths', 'sixMonths', 'oneYear']
const TIMELINE_CONFIG = {
  threeMonths: { label: '3 Months', short: '3M', icon: Clock },
  sixMonths: { label: '6 Months', short: '6M', icon: Target },
  oneYear: { label: '1 Year', short: '1Y', icon: Trophy }
}
const IDLE_IMAGES = { threeMonths: { status: 'idle' }, sixMonths: { status: 'idle' }, oneYear: { status: 'idle' } }

const CARD = 'bg-white/75 backdrop-blur-md border border-glass-border shadow-sm rounded-3xl'

function ErrorBanner({ children }) {
  return (
    <div className="bg-red-50 border border-status-danger/25 text-status-danger p-4 rounded-2xl flex items-start gap-3" role="alert">
      <AlertCircle size={20} className="shrink-0 mt-0.5" aria-hidden="true" />
      <p className="text-sm font-semibold">{children}</p>
    </div>
  )
}

export default function TransformPreviewPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const fileRef = useRef(null)

  const [photo, setPhoto] = useState(null) // downscaled data URI, kept only in memory
  const [preparing, setPreparing] = useState(false)
  const [goal, setGoal] = useState('')
  const [consent, setConsent] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState('')
  const [run, setRun] = useState(null) // { runId, analysis }
  const [expired, setExpired] = useState(false)
  const [activeTab, setActiveTab] = useState('threeMonths')
  const [images, setImages] = useState(IDLE_IMAGES)

  // The route sits behind sign-in, but the API is client-only, so guard here too.
  if (!user) return <Navigate to={loginPathWithReturn('/transform-preview')} replace />
  if (user.role !== 'user') {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center space-y-3" role="status">
        <h1 className="text-2xl font-black uppercase tracking-tight">For client accounts</h1>
        <p className="text-sm text-ink-500">The physique preview is only available to client accounts.</p>
      </div>
    )
  }

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (fileRef.current) fileRef.current.value = ''
    if (!file) return
    setError('')
    try {
      setPreparing(true)
      setPhoto(await downscaleImage(file, { maxSize: 1600, quality: 0.85 }))
    } catch (err) {
      setError(err.message || 'That file could not be read as an image.')
    } finally {
      setPreparing(false)
    }
  }

  const canAnalyze = Boolean(photo) && goal !== '' && consent && !analyzing && !preparing

  const handleAnalyze = async () => {
    if (!canAnalyze) return
    setAnalyzing(true)
    setError('')
    try {
      const { data } = await apiClient.post('/transformation/analyze', { image: photo, goal, consent: true })
      setRun({ runId: data.runId, analysis: data.analysis })
      setImages(IDLE_IMAGES)
      setExpired(false)
      setActiveTab('threeMonths')
    } catch (err) {
      if (err?.status === 422) setError(errorMessage(err, 'We could not see a full body in that photo. Try a well-lit, full-length photo.'))
      else if (err?.status === 503) setError(errorMessage(err, 'The physique preview is not available right now. Please try again later.'))
      else setError(errorMessage(err, 'Analysis failed. Please try again.'))
    } finally {
      setAnalyzing(false)
    }
  }

  const generateImage = async (timeline) => {
    if (!run || !photo) return
    setImages(prev => ({ ...prev, [timeline]: { status: 'loading' } }))
    try {
      const { data } = await apiClient.post('/transformation/generate-image', { runId: run.runId, timeline, image: photo })
      setImages(prev => ({ ...prev, [timeline]: { status: 'done', url: data.imageUrl } }))
    } catch (err) {
      if (err?.status === 404) setExpired(true)
      const fallback = err?.status === 503
        ? 'Projected images are not available right now.'
        : 'Could not generate the image.'
      setImages(prev => ({ ...prev, [timeline]: { status: 'error', error: errorMessage(err, fallback) } }))
    }
  }

  const handleReset = () => {
    setPhoto(null)
    setGoal('')
    setConsent(false)
    setRun(null)
    setError('')
    setExpired(false)
    setImages(IDLE_IMAGES)
  }

  const analysis = run?.analysis
  const current = analysis?.currentAnalysis
  const t = analysis?.timelines?.[activeTab]
  const tab = TIMELINE_CONFIG[activeTab]
  const img = images[activeTab]

  return (
    <div className="max-w-5xl mx-auto pb-20 pt-2 space-y-8">
      <PageHeader
        eyebrow="Physique preview"
        title="See where training could take you"
        subtitle="Upload one full-body photo and pick a goal. You get an estimate of where you are now and what realistic progress could look like at 3, 6 and 12 months."
      />

      {error && <ErrorBanner>{error}</ErrorBanner>}

      {/* ── Photo, goal and consent ── */}
      {!run && (
        <div className={`${CARD} p-6 sm:p-10 space-y-10`}>
          <section aria-labelledby="tp-step-photo">
            <h2 id="tp-step-photo" className="text-sm font-semibold uppercase tracking-widest text-ink-950 flex items-center gap-2 mb-2">
              <span className="w-6 h-6 rounded-full bg-ink-950 text-white flex items-center justify-center text-xs font-bold" aria-hidden="true">1</span>
              One full-body photo
            </h2>
            <p className="text-sm text-ink-500 mb-4">Stand facing the camera in good light, with your whole body in the frame from head to feet.</p>

            <input
              id="tp-photo"
              aria-label="Choose a full-body photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              ref={fileRef}
              onChange={handleFileChange}
              className="sr-only"
            />
            <div className="flex flex-col sm:flex-row gap-5 items-start">
              <div className="w-40 aspect-[3/4] rounded-2xl overflow-hidden border-2 border-dashed border-ink-950/20 bg-white/40 flex items-center justify-center shrink-0">
                {preparing ? (
                  <Loader2 size={22} className="animate-spin text-ink-500" aria-label="Preparing photo" />
                ) : photo ? (
                  <img src={photo} alt="Your full-body photo" className="w-full h-full object-cover" />
                ) : (
                  <Camera size={24} className="text-ink-500" aria-hidden="true" />
                )}
              </div>
              <div className="space-y-2">
                <Button variant={photo ? 'secondary' : 'primary'} size="sm" onClick={() => fileRef.current?.click()} disabled={preparing || analyzing}>
                  {photo ? 'Choose a different photo' : 'Choose photo'}
                </Button>
                <p className="text-xs text-ink-500">JPG, PNG or WebP. Large photos are resized on your device before upload.</p>
              </div>
            </div>
          </section>

          <div className="border-t border-black/10" />

          <section aria-labelledby="tp-step-goal">
            <h2 id="tp-step-goal" className="text-sm font-semibold uppercase tracking-widest text-ink-950 flex items-center gap-2 mb-4">
              <span className="w-6 h-6 rounded-full bg-ink-950 text-white flex items-center justify-center text-xs font-bold" aria-hidden="true">2</span>
              Your goal
            </h2>
            <div className="flex flex-wrap gap-3" role="radiogroup" aria-labelledby="tp-step-goal">
              {GOALS.map(g => (
                <button
                  key={g}
                  type="button"
                  role="radio"
                  aria-checked={goal === g}
                  onClick={() => setGoal(g)}
                  className={`px-6 py-3 rounded-pill text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-950 focus-visible:ring-offset-2 ${
                    goal === g ? 'bg-ink-950 text-white shadow-md' : 'bg-white/60 hover:bg-white text-ink-700 border border-black/10'
                  }`}
                >
                  {g === 'Both' ? 'Lose fat and build muscle' : g}
                </button>
              ))}
            </div>
          </section>

          <div className="border-t border-black/10" />

          <section aria-labelledby="tp-step-consent" className="space-y-4">
            <h2 id="tp-step-consent" className="text-sm font-semibold uppercase tracking-widest text-ink-950 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-ink-950 text-white flex items-center justify-center text-xs font-bold" aria-hidden="true">3</span>
              Your consent
            </h2>
            <label htmlFor="tp-consent" className="flex items-start gap-3 cursor-pointer">
              <input
                id="tp-consent"
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-1 w-4 h-4 accent-ink-950 shrink-0"
              />
              <span className="text-sm text-ink-700 leading-relaxed">
                I agree that my photo is sent to Google Gemini for analysis and to Stability AI to draw the projected images.
                FitForge does not store the photo. The written analysis is kept for 24 hours so the images can be generated, then deleted.
              </span>
            </label>
          </section>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-ink-500 order-2 sm:order-1">
              {!photo ? 'Add a photo to continue.' : !goal ? 'Choose a goal to continue.' : !consent ? 'Tick the consent box to continue.' : 'Ready to analyse.'}
            </p>
            <Button variant="primary" onClick={handleAnalyze} disabled={!canAnalyze} loading={analyzing} className="w-full sm:w-auto order-1 sm:order-2">
              Analyse photo
            </Button>
          </div>
        </div>
      )}

      {/* ── Results ── */}
      {run && analysis && (
        <div className="space-y-8">
          <div className={`${CARD} p-6 sm:p-8 flex flex-col sm:flex-row gap-6 items-start`}>
            <div className="w-full sm:w-36 shrink-0">
              <span className="text-[12px] font-bold uppercase tracking-widest text-ink-500 mb-2 block">Your photo</span>
              <div className="aspect-[3/4] rounded-xl overflow-hidden border border-black/10 bg-black/10">
                <img src={photo} alt="Your full-body photo" className="w-full h-full object-cover" />
              </div>
            </div>
            <div className="flex-1">
              <h2 className="text-2xl font-black text-ink-950 uppercase mb-1">Where you are now</h2>
              <p className="text-xs text-ink-500 mb-4">An AI estimate from one photo. Treat it as a rough guide, not a measurement.</p>
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  ['Estimated body fat', current?.estimatedBodyFat],
                  ['Body type', current?.bodyType],
                  ['Strengths', current?.visibleStrengths],
                  ['Areas to focus on', current?.keyAreas]
                ].map(([label, val]) => (
                  <div key={label} className="bg-white/70 rounded-xl p-3 border border-black/10">
                    <dt className="text-[12px] font-bold uppercase tracking-wider text-ink-500 mb-1">{label}</dt>
                    <dd className="text-xs font-bold text-ink-950 leading-snug">{val || 'Not available'}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <div>
            <h2 className="text-xl font-black uppercase text-ink-950 mb-1">Projected progress</h2>
            <p className="text-xs text-ink-500 mb-4">Pick a timeline to see the projection.</p>
            <div className="flex gap-2 p-1.5 bg-white/50 backdrop-blur-md rounded-2xl border border-black/10" role="tablist" aria-label="Timeline">
              {TIMELINE_KEYS.map(key => {
                const item = TIMELINE_CONFIG[key]
                const Icon = item.icon
                const active = activeTab === key
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    id={`tp-tab-${key}`}
                    aria-selected={active}
                    aria-controls="tp-panel"
                    onClick={() => setActiveTab(key)}
                    className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-xs uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                      active ? 'bg-ink-950 text-white shadow-sm' : 'text-ink-700 hover:text-ink-950 hover:bg-white/40'
                    }`}
                  >
                    <Icon size={14} aria-hidden="true" />
                    <span className="hidden sm:inline">{item.label}</span>
                    <span className="sm:hidden">{item.short}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {t && (
            <div id="tp-panel" role="tabpanel" aria-labelledby={`tp-tab-${activeTab}`} className={`${CARD} p-6 sm:p-8 space-y-6`}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8">
                <div>
                  <span className="inline-block px-2.5 py-0.5 bg-white border border-black/10 rounded text-[12px] font-bold text-ink-700 uppercase tracking-wider mb-2">Now</span>
                  <div className="aspect-[3/4] bg-black/10 rounded-2xl border border-black/10 overflow-hidden">
                    <img src={photo} alt="Your photo today" className="w-full h-full object-cover" />
                  </div>
                </div>
                <div>
                  <span className="inline-block px-2.5 py-0.5 bg-ink-950 text-white rounded text-[12px] font-bold uppercase tracking-wider mb-2">
                    {t.label || tab.label} · projected
                  </span>
                  <div className="aspect-[3/4] rounded-2xl border border-black/10 overflow-hidden flex items-center justify-center bg-white/50">
                    {img.status === 'done' ? (
                      <img src={img.url} alt={`AI projection of you after ${tab.label.toLowerCase()} of training`} className="w-full h-full object-cover" />
                    ) : img.status === 'loading' ? (
                      <div className="flex flex-col items-center gap-2 text-ink-500 p-4 text-center" role="status">
                        <Loader2 size={24} className="animate-spin" aria-hidden="true" />
                        <span className="text-xs font-semibold">Drawing the projection. This can take up to a minute.</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-3 p-6 text-center">
                        <ImageIcon size={28} className="text-ink-300" aria-hidden="true" />
                        {img.status === 'error' && <p className="text-xs font-semibold text-status-danger" role="alert">{img.error}</p>}
                        {expired ? (
                          <p className="text-xs text-ink-500">This preview has expired. Start again to generate images.</p>
                        ) : (
                          <>
                            <p className="text-xs text-ink-500">Images are drawn on request. You can generate up to 3 a day.</p>
                            <Button size="sm" onClick={() => generateImage(activeTab)}>
                              {img.status === 'error' ? 'Try again' : 'Generate image'}
                            </Button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white/70 rounded-xl p-4 border border-black/10">
                  <dt className="text-[12px] font-bold uppercase tracking-wider text-ink-500 mb-1">Projected body fat</dt>
                  <dd className="text-lg font-black text-ink-950">{t.projectedBodyFat || 'Not available'}</dd>
                </div>
                <div className="bg-white/70 rounded-xl p-4 border border-black/10 sm:col-span-2">
                  <dt className="text-[12px] font-bold uppercase tracking-wider text-ink-500 mb-1">What could change</dt>
                  <dd className="text-sm text-ink-700 leading-relaxed">{t.keyChanges}</dd>
                </div>
              </dl>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-4 items-center pt-2">
            <Button variant="secondary" onClick={handleReset} className="w-full sm:w-auto">
              <RotateCcw size={14} className="mr-1.5" aria-hidden="true" /> Start again
            </Button>
            <Button variant="primary" onClick={() => navigate('/trainers')} className="w-full sm:flex-1">
              Find a coach to plan the work <ArrowRight size={16} className="ml-1.5" aria-hidden="true" />
            </Button>
          </div>

          <p className="text-center text-ink-500 text-xs pb-4">
            Projections are AI illustrations of what consistent training might do. Real results depend on your training, food, sleep and genetics.
          </p>
        </div>
      )}
    </div>
  )
}

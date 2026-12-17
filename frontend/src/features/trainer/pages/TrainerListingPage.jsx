import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Search, ShieldCheck, Star, Activity, Users, ChevronLeft, ChevronRight } from 'lucide-react'
import { apiClient } from '../../../shared/utils/api'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import Avatar from '../../../shared/components/Avatar'
import EmptyState from '../../../shared/components/EmptyState'
import { SkeletonCard } from '../../../shared/components/Skeleton'
import { EditorialHeadline, LabelBox, MetaCorner, PlusChip } from '../../../shared/components/EditorialPrimitives'
import LoadError from '../components/LoadError'
import { formatINR } from '../utils/coach'

const FILTER_TAGS = ['All', 'HIIT', 'Strength', 'Yoga', 'Boxing', 'CrossFit', 'Running']
const LANGUAGES = ['English', 'Hindi', 'Malayalam', 'Tamil', 'Kannada', 'Telugu']
const PAGE_SIZE = 24

const selectClass = 'h-12 pl-4 pr-9 rounded-2xl text-xs font-bold uppercase tracking-wider border border-line bg-white/70 backdrop-blur-md text-ink-950 shadow-sm cursor-pointer focus:outline-none focus:border-ink-950 focus:ring-2 focus:ring-black/10'

export default function TrainerListingPage() {
  const navigate = useNavigate()
  const gridRef = useRef(null)
  const [searchParams, setSearchParams] = useSearchParams()
  // The coach type lives in the URL (?type=wellness) so links and the back button keep it.
  const coachType = searchParams.get('type') === 'wellness' ? 'wellness' : 'trainer'

  const [activeTag, setActiveTag] = useState('All')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [language, setLanguage] = useState('')
  const [priceSort, setPriceSort] = useState('')
  const [minRating, setMinRating] = useState('')
  const [page, setPage] = useState(1)

  const [result, setResult] = useState({ data: [], total: 0, pages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  // Arriving with ?type=wellness (e.g. from the landing page): bring the grid into view once.
  const [scrollOnLoad] = useState(() => searchParams.get('type') === 'wellness')
  useEffect(() => {
    if (!scrollOnLoad) return
    const t = setTimeout(() => gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300)
    return () => clearTimeout(t)
  }, [scrollOnLoad])

  // Debounce the search box.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [searchInput])

  useEffect(() => {
    let alive = true
    const run = async () => {
      try {
        const { data } = await apiClient.get('/trainers', {
          params: {
            type: coachType,
            tag: activeTag !== 'All' ? activeTag : undefined,
            search: search || undefined,
            language: language || undefined,
            rating: minRating || undefined,
            priceSort: priceSort || undefined,
            page,
            limit: PAGE_SIZE
          }
        })
        if (!alive) return
        setResult({ data: data.data || [], total: data.total || 0, pages: Math.max(1, data.pages || 1) })
        setError(null)
      } catch (err) {
        if (alive) setError(err)
      } finally {
        if (alive) setLoading(false)
      }
    }
    run()
    return () => { alive = false }
  }, [coachType, activeTag, search, language, minRating, priceSort, page, reloadKey])

  const changeFilter = (setter) => (value) => {
    setter(value)
    setPage(1)
    setLoading(true)
  }

  const chooseType = (type) => {
    setSearchParams(type === 'wellness' ? { type: 'wellness' } : {}, { replace: true })
    setPage(1)
    setLoading(true)
    setTimeout(() => gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100)
  }

  const resetFilters = () => {
    setActiveTag('All')
    setSearchInput('')
    setSearch('')
    setLanguage('')
    setPriceSort('')
    setMinRating('')
    setPage(1)
    setLoading(true)
  }

  const goToPage = (p) => {
    setPage(p)
    setLoading(true)
    gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const retry = () => {
    setLoading(true)
    setError(null)
    setReloadKey(k => k + 1)
  }

  const trainers = result.data

  return (
    <div className="min-h-screen bg-canvas-gradient text-ink-950 font-editorial pt-24 pb-20 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* Header */}
        <div className="flex flex-col items-center text-center mb-12 sm:mb-16">
          <div className="w-full max-w-4xl mb-4">
            <MetaCorner leftText="COACH ROSTER" rightText="APPROVED COACHES" />
          </div>

          <div className="mb-4">
            <EditorialHeadline as="h1" size="display-xl" align="center">
              Find Your Coach.
            </EditorialHeadline>
          </div>

          <div className="flex flex-wrap justify-center gap-2 mb-8">
            <LabelBox text="CERTIFIED COACHES" />
            <LabelBox text="NUTRITION & WORKOUT PLANS" />
            <LabelBox text="CHAT WITH YOUR COACH" />
          </div>

          {/* Coach type toggle */}
          <div className="p-1 bg-white/60 backdrop-blur-md rounded-full border border-line flex items-center shadow-sm" role="group" aria-label="Coach type">
            {[
              { value: 'trainer', label: 'Personal Trainers', icon: Users },
              { value: 'wellness', label: 'Wellness Coaches', icon: Activity }
            ].map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                aria-pressed={coachType === value}
                onClick={() => chooseType(value)}
                className={`flex items-center justify-center gap-2 px-6 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                  coachType === value ? 'bg-ink-950 text-white shadow-md' : 'text-ink-700 hover:text-ink-950 hover:bg-white/40'
                }`}
              >
                <Icon size={15} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          <p className="text-xs text-ink-500 mt-3 max-w-md">
            {coachType === 'trainer'
              ? 'Personal trainers offer the Wellness plan and the Personal Training plan with live video sessions.'
              : 'Wellness coaches offer the Wellness plan: coach chat, nutrition and workout plans, no live sessions.'}
          </p>
        </div>

        {/* Search and filters (always visible; native controls work with keyboard and touch) */}
        <div className="mb-10 relative z-20">
          <div className="flex flex-col md:flex-row gap-4 mb-6">
            <div className="flex-1 relative">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-500" aria-hidden="true" />
              <input
                type="search"
                aria-label="Search coaches by name or specialty"
                placeholder="Search by name or specialty..."
                maxLength={80}
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                className="w-full h-12 pl-11 pr-4 bg-white/70 backdrop-blur-md border border-line rounded-2xl text-sm text-ink-950 placeholder-ink-500 focus:outline-none focus:border-ink-950 focus:ring-2 focus:ring-black/10 transition-all shadow-sm"
              />
            </div>

            <div className="flex gap-2.5 flex-wrap">
              <label className="sr-only" htmlFor="coach-language">Language</label>
              <select id="coach-language" className={selectClass} value={language} onChange={e => changeFilter(setLanguage)(e.target.value)}>
                <option value="">Any language</option>
                {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
              </select>

              <label className="sr-only" htmlFor="coach-price">Sort by price</label>
              <select id="coach-price" className={selectClass} value={priceSort} onChange={e => changeFilter(setPriceSort)(e.target.value)}>
                <option value="">Most reviewed</option>
                <option value="asc">Price: low to high</option>
                <option value="desc">Price: high to low</option>
              </select>

              <label className="sr-only" htmlFor="coach-rating">Minimum rating</label>
              <select id="coach-rating" className={selectClass} value={minRating} onChange={e => changeFilter(setMinRating)(e.target.value)}>
                <option value="">Any rating</option>
                <option value="4">4.0+ stars</option>
                <option value="4.5">4.5+ stars</option>
                <option value="5">5.0 stars</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2" role="group" aria-label="Specialty">
            {FILTER_TAGS.map(tag => (
              <button
                key={tag}
                type="button"
                aria-pressed={activeTag === tag}
                onClick={() => changeFilter(setActiveTag)(tag)}
                className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all duration-200 cursor-pointer ${
                  activeTag === tag ? 'bg-ink-950 text-white shadow-sm' : 'bg-white/60 hover:bg-white text-ink-700 border border-line'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* Coaches grid */}
        <div ref={gridRef} className="scroll-mt-24">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : error ? (
            <LoadError error={error} onRetry={retry} title="Could not load coaches" />
          ) : trainers.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No coaches match your filters"
              description="Try a different specialty, language or rating."
              actionLabel="Reset all filters"
              onAction={resetFilters}
            />
          ) : (
            <>
              <p className="text-xs text-ink-500 mb-4" aria-live="polite">
                {result.total} coach{result.total === 1 ? '' : 'es'} found
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {trainers.map(t => {
                  const photo = t.profilePhoto || t.avatar
                  const isWellness = t.role === 'wellness_coach'
                  const price = isWellness ? t.pricing?.wellnessMonthly : t.pricing?.personalTrainingMonthly
                  return (
                    <li key={t._id}>
                      <Card variant="l2" padding="none" className="group flex flex-col overflow-hidden h-full transition-all duration-300 hover:shadow-xl hover:-translate-y-1">
                        <div className="relative h-72 bg-ink-950 overflow-hidden">
                          {photo ? (
                            <img
                              src={photo}
                              alt={t.name}
                              loading="lazy"
                              className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500 ease-out"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Avatar name={t.name || 'Coach'} size="xl" className="scale-150" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />

                          <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-md px-3 py-1 rounded-full flex items-center gap-1.5 shadow-sm">
                            {t.rating != null ? (
                              <>
                                <Star size={13} className="fill-ink-950 text-ink-950" aria-hidden="true" />
                                <span className="text-xs font-bold text-ink-950">
                                  {t.rating.toFixed(1)}<span className="sr-only"> out of 5</span>
                                </span>
                                <span className="text-xs text-ink-500">({t.reviewCount} review{t.reviewCount === 1 ? '' : 's'})</span>
                              </>
                            ) : (
                              <span className="text-xs font-bold text-ink-950">New · no reviews yet</span>
                            )}
                          </div>

                          <div className="absolute bottom-4 left-5 right-5 text-white">
                            <div className="flex items-center gap-1.5 mb-1">
                              <h2 className="text-2xl font-bold font-syne uppercase tracking-tight truncate drop-shadow-sm">{t.name}</h2>
                              <ShieldCheck size={18} className="text-white shrink-0" aria-label="Approved coach" />
                            </div>
                            <p className="text-xs text-white/80 font-medium">
                              {isWellness ? 'Wellness Coach' : 'Personal Trainer'}
                              {t.languagesSpoken?.length ? ` · ${t.languagesSpoken.join(' · ')}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="p-5 flex-1 flex flex-col justify-between">
                          {t.specialties?.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 mb-6">
                              {t.specialties.slice(0, 3).map(tag => (
                                <span key={tag} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white/80 border border-line rounded-full text-xs font-semibold text-ink-700">
                                  <PlusChip />
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="pt-4 border-t border-line flex items-center justify-between gap-3">
                            <div>
                              <div className="text-xl font-black font-syne text-ink-950">{formatINR(price)}</div>
                              <span className="text-xs text-ink-500 font-medium">
                                {isWellness ? 'Wellness, per month' : 'Personal Training, per month'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button variant="secondary" size="sm" onClick={() => navigate(`/trainers/${t._id}`)} aria-label={`View ${t.name}'s profile`}>
                                View
                              </Button>
                              <Button variant="primary" size="sm" onClick={() => navigate(`/plans?trainerId=${t._id}`)} aria-label={`Subscribe with ${t.name}`}>
                                Subscribe
                              </Button>
                            </div>
                          </div>
                        </div>
                      </Card>
                    </li>
                  )
                })}
              </ul>

              {result.pages > 1 && (
                <nav className="flex items-center justify-center gap-3 mt-10" aria-label="Pages">
                  <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => goToPage(page - 1)} aria-label="Previous page">
                    <ChevronLeft size={14} aria-hidden="true" />
                  </Button>
                  <span className="text-xs font-bold text-ink-700">Page {page} of {result.pages}</span>
                  <Button variant="secondary" size="sm" disabled={page >= result.pages} onClick={() => goToPage(page + 1)} aria-label="Next page">
                    <ChevronRight size={14} aria-hidden="true" />
                  </Button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

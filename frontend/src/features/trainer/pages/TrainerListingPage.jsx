import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Search, ShieldCheck, Star, ChevronDown, Activity, Users, Filter, CheckCircle2 } from 'lucide-react'
import API from '../../../shared/utils/api'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import EmptyState from '../../../shared/components/EmptyState'
import { SkeletonCard } from '../../../shared/components/Skeleton'
import { EditorialHeadline, LabelBox, LabelStack, MetaCorner, PlusChip } from '../../../shared/components/EditorialPrimitives'

const FILTER_TAGS = ['All', 'Wellness', 'HIIT', 'Strength', 'Yoga', 'Boxing', 'CrossFit', 'Running']

export default function TrainerListingPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const gridRef = useRef(null)

  const [activeTag, setActiveTag] = useState('All')
  const [coachType, setCoachType] = useState('trainer') // 'trainer' or 'wellness'
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedFilters, setSelectedFilters] = useState({
    language: 'Any language',
    price: 'Any price',
    rating: 'Any rating'
  })
  const [trainers, setTrainers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Auto-filter to Wellness if arriving from ?type=wellness
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (params.get('type') === 'wellness') {
      setCoachType('wellness')
      setTimeout(() => {
        gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 300)
    }
  }, [location.search])

  useEffect(() => {
    const fetchTrainers = async () => {
      try {
        setLoading(true)

        const params = new URLSearchParams()
        if (coachType) params.append('type', coachType)
        if (activeTag && activeTag !== 'All') params.append('tag', activeTag)
        if (searchQuery) params.append('search', searchQuery)
        if (selectedFilters.language && selectedFilters.language !== 'Any language') params.append('language', selectedFilters.language)
        if (selectedFilters.rating && selectedFilters.rating !== 'Any rating') params.append('rating', selectedFilters.rating)
        if (selectedFilters.price && selectedFilters.price !== 'Any price') params.append('priceSort', selectedFilters.price)

        const res = await fetch(`${API}/trainers?${params.toString()}`, {
          credentials: 'include'
        })
        if (!res.ok) throw new Error('Failed to load trainers')
        const data = await res.json()

        const mapped = data.map(t => {
          const rawImage = t.profilePhoto || t.userId?.avatar
          const imageUrl = rawImage 
            ? (rawImage.startsWith('http') ? rawImage : `${API}${rawImage}`) 
            : `https://placehold.co/400x500/111111/FFFFFF/png?text=${encodeURIComponent((t.userId?.name || 'COACH').split(' ')[0])}`

          return {
            id: t._id,
            name: t.userId?.name || 'Unknown',
            role: t.role === 'wellness_coach' ? 'Wellness Coach' : 'Personal Trainer',
            languages: t.languagesSpoken || [],
            rating: t.rating || 0,
            reviews: t.reviewCount || 0,
            price: t.role === 'wellness_coach'
              ? t.pricing?.wellnessMonthly || 0
              : t.pricing?.personalTrainingMonthly || 0,
            tags: t.specialties || [],
            image: imageUrl
          }
        })

        setTrainers(mapped)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    const timer = setTimeout(() => {
      fetchTrainers()
    }, 300)

    return () => clearTimeout(timer)
  }, [coachType, activeTag, searchQuery, selectedFilters])

  return (
    <div className="min-h-screen bg-canvas-gradient text-ink-950 font-editorial pt-24 pb-20 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* ── Editorial Header (REF-A) ── */}
        <div className="flex flex-col items-center text-center mb-12 sm:mb-16">
          <div className="w-full max-w-4xl mb-4">
            <MetaCorner leftText="COACH ROSTER" rightText="CERTIFIED · LIVE 1-ON-1" />
          </div>

          <div className="mb-4">
            <EditorialHeadline as="h1" size="display-xl" align="center">
              Find Your Coach.
            </EditorialHeadline>
          </div>

          <div className="flex flex-wrap justify-center gap-2 mb-8">
            <LabelBox text="ELITE ATHLETES" />
            <LabelBox text="TAILORED NUTRITION & WORKOUTS" />
            <LabelBox text="DAILY ACCOUNTABILITY" />
          </div>

          {/* Segmented Control Toggle */}
          <div className="p-1 bg-white/60 backdrop-blur-md rounded-full border border-line flex items-center shadow-sm">
            <button
              type="button"
              onClick={() => {
                setCoachType('trainer')
                setTimeout(() => gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100)
              }}
              className={`flex items-center justify-center gap-2 px-6 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                coachType === 'trainer'
                  ? 'bg-ink-950 text-white shadow-md'
                  : 'text-ink-700 hover:text-ink-950 hover:bg-white/40'
              }`}
            >
              <Users size={15} />
              Personal Trainers
            </button>
            <button
              type="button"
              onClick={() => {
                setCoachType('wellness')
                setTimeout(() => gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100)
              }}
              className={`flex items-center justify-center gap-2 px-6 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                coachType === 'wellness'
                  ? 'bg-ink-950 text-white shadow-md'
                  : 'text-ink-700 hover:text-ink-950 hover:bg-white/40'
              }`}
            >
              <Activity size={15} />
              Wellness Coaches
            </button>
          </div>
        </div>

        {/* ── Search & Filter Bar ── */}
        <div className="mb-10 relative z-20">
          <div className="flex flex-col md:flex-row gap-4 mb-6">
            {/* Search Input */}
            <div className="flex-1 relative">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-500" />
              <input
                type="text"
                placeholder="Search by name, discipline, or certification..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-4 py-3.5 bg-white/70 backdrop-blur-md border border-line rounded-2xl text-sm text-ink-950 placeholder-ink-500 focus:outline-none focus:border-ink-950 focus:ring-2 focus:ring-ink-950/10 transition-all shadow-sm"
              />
            </div>

            {/* 3 Dropdown Filters */}
            <div className="flex gap-2.5 flex-wrap">
              {[
                { keyName: 'language', label: 'Any language', options: ['Any language', 'English', 'Hindi', 'Malayalam'] },
                { keyName: 'price', label: 'Any price', options: ['Any price', 'Low to High', 'High to Low'] },
                { keyName: 'rating', label: 'Any rating', options: ['Any rating', '4.0+ Stars', '4.5+ Stars', '5.0 Stars'] }
              ].map(filter => (
                <div key={filter.keyName} className="relative group">
                  <button
                    type="button"
                    className={`px-4 py-3.5 rounded-2xl text-xs font-bold uppercase tracking-wider border flex items-center gap-2 transition-all cursor-pointer shadow-sm ${
                      selectedFilters[filter.keyName] !== filter.label
                        ? 'bg-ink-950 text-white border-ink-950'
                        : 'bg-white/70 backdrop-blur-md text-ink-700 border-line hover:border-ink-950/40'
                    }`}
                  >
                    <Filter size={13} />
                    <span>{selectedFilters[filter.keyName]}</span>
                    <ChevronDown size={14} className="opacity-70 group-hover:rotate-180 transition-transform duration-200" />
                  </button>

                  <div className="absolute top-full left-0 mt-1.5 w-48 bg-white/95 backdrop-blur-xl border border-line rounded-2xl shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-dropdown py-1">
                    {filter.options.map(opt => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setSelectedFilters({ ...selectedFilters, [filter.keyName]: opt })}
                        className={`w-full text-left px-4 py-2.5 text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                          selectedFilters[filter.keyName] === opt
                            ? 'bg-ink-950 text-white'
                            : 'text-ink-700 hover:bg-black/5 hover:text-ink-950'
                        }`}
                      >
                        <span>{opt}</span>
                        {selectedFilters[filter.keyName] === opt && <CheckCircle2 size={13} className="text-white" />}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Tag Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide">
            {FILTER_TAGS.map(tag => (
              <button
                key={tag}
                type="button"
                onClick={() => setActiveTag(tag)}
                className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all duration-200 cursor-pointer ${
                  activeTag === tag
                    ? 'bg-ink-950 text-white shadow-sm'
                    : 'bg-white/60 hover:bg-white text-ink-700 border border-line'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* ── Coaches Grid ── */}
        <div ref={gridRef}>
          {loading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : error ? (
            <Card variant="glass-l2" className="p-12 text-center">
              <p className="text-sm font-semibold text-status-danger mb-4">{error}</p>
              <Button variant="primary" onClick={() => window.location.reload()}>
                Retry
              </Button>
            </Card>
          ) : trainers.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No coaches match your filters"
              description="Try adjusting your specialty tags, price range, or language preferences."
              actionLabel="Reset All Filters"
              onAction={() => {
                setActiveTag('All')
                setSearchQuery('')
                setSelectedFilters({ language: 'Any language', price: 'Any price', rating: 'Any rating' })
              }}
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {trainers.map(t => (
                <Card
                  key={t.id}
                  variant="glass-l2"
                  className="group flex flex-col overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1"
                >
                  {/* Photo Container */}
                  <div className="relative h-72 bg-ink-950 overflow-hidden">
                    <img
                      src={t.image}
                      alt={t.name}
                      loading="lazy"
                      className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500 ease-out"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/20 to-transparent" />

                    {/* Rating Chip */}
                    <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-md px-3 py-1 rounded-full flex items-center gap-1.5 shadow-sm">
                      <Star size={13} className="fill-ink-950 text-ink-950" />
                      <span className="text-xs font-bold text-ink-950">{t.rating || '5.0'}</span>
                      {t.reviews > 0 && <span className="text-[10px] text-ink-500">({t.reviews})</span>}
                    </div>

                    {/* Name & Role overlay */}
                    <div className="absolute bottom-4 left-5 right-5 text-white">
                      <div className="flex items-center gap-1.5 mb-1">
                        <h2 className="text-2xl font-bold font-syne uppercase tracking-tight truncate drop-shadow-sm">
                          {t.name}
                        </h2>
                        <ShieldCheck size={18} className="text-white shrink-0" />
                      </div>
                      <p className="text-xs text-white/80 font-medium">
                        {t.role} · {(t.languages?.length ? t.languages : ['English']).join(' · ')}
                      </p>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    {/* Tags with PlusChips */}
                    <div className="flex flex-wrap items-center gap-2 mb-6">
                      {(t.tags?.length ? t.tags : ['Strength', 'Conditioning']).slice(0, 3).map((tag, idx) => (
                        <span key={idx} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white/80 border border-line rounded-full text-[11px] font-semibold text-ink-700">
                          <PlusChip />
                          {tag}
                        </span>
                      ))}
                    </div>

                    {/* Pricing & Actions */}
                    <div className="pt-4 border-t border-line flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xl font-black font-syne text-ink-950">
                          ₹{t.price?.toLocaleString('en-IN') || 2999}
                        </div>
                        <span className="text-[11px] text-ink-500 font-medium">per month</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate(`/trainers/${t.id}`)}
                        >
                          View
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => navigate(`/plans?trainerId=${t.id}`)}
                        >
                          Subscribe
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  )
}

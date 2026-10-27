import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, ShieldCheck, Star } from 'lucide-react'
import API from '../../../shared/utils/api'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import { EditorialHeadline, LabelBox, LabelStack, MetaCorner, PlusChip, StatTile } from '../../../shared/components/EditorialPrimitives'

export default function TrainerPublicProfilePage() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [t, setT] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const fetchTrainer = async () => {
      try {
        setLoading(true)
        const res = await fetch(`${API}/trainers/${id}`, {
          credentials: 'include'
        })
        if (!res.ok) throw new Error('Failed to load trainer')
        const data = await res.json()

        setT({
          id: data._id,
          name: data.userId?.name || 'Unknown',
          role: data.role === 'wellness_coach' ? 'Wellness Coach' : 'Personal Trainer',
          rating: data.rating || 5.0,
          clients: data.clientsCount || 12,
          experience: data.experience ? `${data.experience} yrs` : '5 yrs',
          response: '98%',
          languages: data.languagesSpoken || ['English'],
          specialties: data.specialties || ['Strength', 'Mobility', 'Conditioning'],
          bio: data.bio || 'Dedicated to functional biomechanics, evidence-based nutrition periodization, and sustainable body recomposition.',
          heroImage: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80',
          avatar: data.profilePhoto || data.userId?.avatar || `https://placehold.co/400x500/111111/FFFFFF/png?text=${encodeURIComponent((data.userId?.name || 'COACH').split(' ')[0])}`,
          wellnessPrice: data.pricing?.wellnessMonthly || 1999,
          personalPrice: data.pricing?.personalTrainingMonthly || 3499,
          availability: data.availability || [
            { day: 'Mon', times: ['9:00', '11:00'] },
            { day: 'Tue', times: ['9:00'] },
            { day: 'Wed', times: ['11:00'] },
            { day: 'Thu', times: ['9:00', '11:00'] },
            { day: 'Fri', times: ['9:00'] },
            { day: 'Sat', times: [] },
            { day: 'Sun', times: [] }
          ]
        })
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchTrainer()
  }, [id])

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas-gradient text-ink-950 flex items-center justify-center font-editorial">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-ink-950 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs uppercase tracking-widest font-mono text-ink-500">Loading Coach Dossier...</p>
        </div>
      </div>
    )
  }

  if (error || !t) {
    return (
      <div className="min-h-screen bg-canvas-gradient text-ink-950 flex items-center justify-center font-editorial p-6">
        <Card variant="glass-l2" className="p-10 text-center max-w-md">
          <p className="text-sm font-semibold text-status-danger mb-4">{error || 'Coach not found'}</p>
          <Button variant="primary" onClick={() => navigate('/trainers')}>
            Back to Coaches
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-canvas-gradient text-ink-950 font-editorial pt-24 pb-20 relative">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* Back Link & Meta */}
        <div className="flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={() => navigate('/trainers')}
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-700 hover:text-ink-950 transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} />
            Back to Coach Roster
          </button>
          <MetaCorner leftText="PROFILE VERIFIED" rightText={`FITFORGE · ${t.role.toUpperCase()}`} />
        </div>

        {/* ── Hero Profile Header Card ── */}
        <Card variant="glass-l2" className="p-0 overflow-hidden mb-8">
          {/* Header Backdrop */}
          <div className="h-56 sm:h-64 w-full bg-ink-950 relative overflow-hidden">
            <img
              src={t.heroImage}
              alt="Gym Studio Backdrop"
              className="w-full h-full object-cover opacity-35 grayscale"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/40 to-transparent" />
            <div className="absolute top-4 right-4">
              <span className="px-3 py-1 bg-white/90 backdrop-blur-md rounded-full text-xs font-bold text-ink-950 flex items-center gap-1.5 shadow-sm">
                <Star size={13} className="fill-ink-950 text-ink-950" />
                {t.rating || '5.0'}
              </span>
            </div>
          </div>

          {/* Profile Details Bar */}
          <div className="px-6 sm:px-10 pb-8 relative">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-6">
              <div className="-mt-16 sm:-mt-20 relative z-10 flex items-end gap-5">
                <img
                  src={t.avatar}
                  alt={t.name}
                  className="w-28 h-28 sm:w-36 sm:h-36 rounded-3xl object-cover border-4 border-white shadow-xl bg-ink-950"
                />
                <div className="mb-2">
                  <div className="flex items-center gap-2">
                    <h1 className="text-2xl sm:text-4xl font-black font-syne uppercase text-ink-950 tracking-tight">
                      {t.name}
                    </h1>
                    <ShieldCheck size={22} className="text-ink-950 shrink-0" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-widest text-ink-500 mt-0.5">
                    {t.role} · {(t.languages?.length ? t.languages : ['English']).join(' · ')}
                  </p>
                </div>
              </div>

              <Button
                variant="primary"
                onClick={() => navigate(`/plans?trainerId=${t.id}`)}
                className="w-full sm:w-auto"
              >
                Start Coaching
              </Button>
            </div>
          </div>
        </Card>

        {/* ── Content Grid ── */}
        <div className="grid lg:grid-cols-3 gap-8">

          {/* Left Column (Stats, Bio, Availability) */}
          <div className="lg:col-span-2 space-y-6">

            {/* 4 Stat Tiles */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <StatTile label="Experience" value={t.experience} sub="Coaching" />
              <StatTile label="Athletes" value={`${t.clients}+`} sub="Active / Alumni" />
              <StatTile label="Rating" value={`${t.rating} ★`} sub="Verified Reviews" />
              <StatTile label="Response" value={t.response} sub="Avg. within 2h" />
            </div>

            {/* About & Philosophy */}
            <Card variant="glass-l2" className="p-6 sm:p-8">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-black uppercase tracking-widest text-ink-950 font-mono">
                  Methodology & Philosophy
                </h2>
                <LabelBox text="COACH BIO" />
              </div>
              <p className="text-ink-700 text-sm leading-relaxed mb-6 font-medium">
                {t.bio}
              </p>

              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-ink-500 block mb-2 font-mono">
                  Specialties & Languages
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {[...t.specialties, ...t.languages].map(tag => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/80 border border-line rounded-full text-xs font-semibold text-ink-700"
                    >
                      <PlusChip />
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </Card>

            {/* Availability Grid */}
            <Card variant="glass-l2" className="p-6 sm:p-8">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-sm font-black uppercase tracking-widest text-ink-950 font-mono">
                  Weekly Live Availability
                </h2>
                <span className="text-xs text-ink-500 font-mono">IST (UTC+5:30)</span>
              </div>

              <div className="grid grid-cols-7 gap-2 text-center">
                {t.availability.map((day, i) => (
                  <div key={i} className="flex flex-col gap-2">
                    <span className="text-[11px] font-bold text-ink-500 uppercase tracking-wider">{day.day}</span>
                    {day.times.includes('9:00') ? (
                      <div className="py-2 text-[10px] font-bold text-ink-950 bg-ink-950/10 border border-ink-950/20 rounded-lg">
                        9:00
                      </div>
                    ) : (
                      <div className="py-2 bg-black/5 rounded-lg text-[10px] text-ink-300 font-mono">—</div>
                    )}
                    {day.times.includes('11:00') ? (
                      <div className="py-2 text-[10px] font-bold text-ink-950 bg-ink-950/10 border border-ink-950/20 rounded-lg">
                        11:00
                      </div>
                    ) : (
                      <div className="py-2 bg-black/5 rounded-lg text-[10px] text-ink-300 font-mono">—</div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Right Column (2 Pricing Tiers) */}
          <div className="space-y-6">

            {/* Wellness Plan Card */}
            <Card variant="glass-l2" className="p-6 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-ink-500 block mb-1 font-mono">Tier 01</span>
                <h3 className="text-lg font-bold font-syne text-ink-950 mb-1">Wellness Advisory</h3>
                <div className="mb-4">
                  <span className="text-3xl font-black font-syne text-ink-950">₹{t.wellnessPrice.toLocaleString('en-IN')}</span>
                  <span className="text-xs text-ink-500 font-medium"> / month</span>
                </div>
                <ul className="space-y-2.5 mb-6">
                  <li className="flex items-center gap-2 text-xs text-ink-700 font-medium">
                    <Check size={14} className="text-ink-950 shrink-0" /> 2 live review consultations / mo
                  </li>
                  <li className="flex items-center gap-2 text-xs text-ink-700 font-medium">
                    <Check size={14} className="text-ink-950 shrink-0" /> Full macronutrient architecture
                  </li>
                  <li className="flex items-center gap-2 text-xs text-ink-700 font-medium">
                    <Check size={14} className="text-ink-950 shrink-0" /> Asynchronous weekly check-ins
                  </li>
                </ul>
              </div>
              <Button
                variant="secondary"
                onClick={() => navigate(`/plans?trainerId=${t.id}`)}
                className="w-full"
              >
                Select Wellness Plan
              </Button>
            </Card>

            {/* Personal Training Card (Emphasized) */}
            <Card variant="glass-l2" className="p-6 border-ink-950/40 relative shadow-xl flex flex-col justify-between bg-white/75">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-ink-500 font-mono">Tier 02</span>
                  <LabelBox text="MOST POPULAR" />
                </div>
                <h3 className="text-xl font-black font-syne text-ink-950 mb-1">Personal Training</h3>
                <div className="mb-4">
                  <span className="text-3xl font-black font-syne text-ink-950">₹{t.personalPrice.toLocaleString('en-IN')}</span>
                  <span className="text-xs text-ink-500 font-medium"> / month</span>
                </div>
                <ul className="space-y-2.5 mb-6">
                  <li className="flex items-center gap-2 text-xs text-ink-950 font-semibold">
                    <Check size={14} className="text-ink-950 shrink-0" /> 12 1-on-1 live video workouts
                  </li>
                  <li className="flex items-center gap-2 text-xs text-ink-950 font-semibold">
                    <Check size={14} className="text-ink-950 shrink-0" /> Real-time biometric form correction
                  </li>
                  <li className="flex items-center gap-2 text-xs text-ink-950 font-semibold">
                    <Check size={14} className="text-ink-950 shrink-0" /> Daily WhatsApp/chat accountability
                  </li>
                  <li className="flex items-center gap-2 text-xs text-ink-950 font-semibold">
                    <Check size={14} className="text-ink-950 shrink-0" /> Dynamic weekly plan adaptation
                  </li>
                </ul>
              </div>
              <Button
                variant="primary"
                onClick={() => navigate(`/plans?trainerId=${t.id}`)}
                className="w-full"
              >
                Subscribe to Personal Training
              </Button>
            </Card>

          </div>

        </div>

      </div>
    </div>
  )
}

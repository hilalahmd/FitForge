import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, ShieldCheck, Star, MessageSquare } from 'lucide-react'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { useAuth } from '../../../shared/context/AuthContext'
import { useToast } from '../../../shared/context/ToastContext'
import { loginPathWithReturn } from '../../../shared/utils/navigation'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import Avatar from '../../../shared/components/Avatar'
import EmptyState from '../../../shared/components/EmptyState'
import Skeleton from '../../../shared/components/Skeleton'
import { Textarea } from '../../../shared/components/Input'
import { LabelBox, MetaCorner, PlusChip, StatTile } from '../../../shared/components/EditorialPrimitives'
import LoadError from '../components/LoadError'
import { formatINR, formatDate } from '../utils/coach'

// What each plan includes (shared/security/plans.js on the server).
const WELLNESS_FEATURES = [
  'Chat with your coach',
  'Workout and diet plans built by your coach',
  'AI food photo scanner',
  'AI fitness assistant'
]
const PT_FEATURES = [
  'Everything in the Wellness plan',
  'Live video sessions booked from your coach’s open slots',
  'Small sessions of up to 3 people'
]

function Stars({ value, size = 13 }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map(n => (
        <Star key={n} size={size} aria-hidden="true" className={n <= Math.round(value) ? 'fill-ink-950 text-ink-950' : 'text-ink-300'} />
      ))}
    </span>
  )
}

export default function TrainerPublicProfilePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const toast = useToast()

  const [t, setT] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [reviewError, setReviewError] = useState('')
  const [reviewDone, setReviewDone] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let alive = true
    const run = async () => {
      try {
        const { data } = await apiClient.get(`/trainers/${id}`)
        if (!alive) return
        setT(data.data || null)
        setError(null)
      } catch (err) {
        if (alive) setError(err)
      } finally {
        if (alive) setLoading(false)
      }
    }
    run()
    return () => { alive = false }
  }, [id, reloadKey])

  const retry = () => {
    setLoading(true)
    setError(null)
    setReloadKey(k => k + 1)
  }

  const choosePlan = (plan) => {
    const target = `/dashboard/subscription?trainerId=${id}&plan=${plan}`
    if (!user) return navigate(loginPathWithReturn(target))
    navigate(target, { state: { plan, trainerId: id } })
  }

  const submitReview = async (e) => {
    e.preventDefault()
    setReviewError('')
    if (rating < 1 || rating > 5) return setReviewError('Choose a rating from 1 to 5 stars.')
    if (comment.length > 1000) return setReviewError('Your review can be at most 1000 characters.')
    setSubmitting(true)
    try {
      await apiClient.post(`/trainers/${id}/review`, { rating, comment: comment.trim() })
      toast.success('Thanks for your review')
      setReviewDone(true)
      setReloadKey(k => k + 1)
    } catch (err) {
      if (err?.status === 409) {
        setReviewDone(true)
        toast.info('You have already reviewed this coach.')
      } else if (err?.status === 403) {
        setReviewError('You can review a coach after training with them.')
      } else {
        setReviewError(errorMessage(err))
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas-gradient pt-24 pb-20" aria-busy="true">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    )
  }

  if (error || !t) {
    return (
      <div className="min-h-screen bg-canvas-gradient text-ink-950 flex items-center justify-center font-editorial p-6">
        <div className="max-w-md w-full space-y-4">
          {error?.status === 404 ? (
            <EmptyState title="Coach not found" description="This coach is not available right now." actionLabel="Back to coaches" actionHref="/trainers" />
          ) : (
            <LoadError error={error} onRetry={retry} title="Could not load this coach" />
          )}
        </div>
      </div>
    )
  }

  const isTrainer = t.role === 'trainer'
  const roleLabel = isTrainer ? 'Personal Trainer' : 'Wellness Coach'
  const photo = t.profilePhoto || t.avatar
  const reviews = t.reviews || []
  const isClient = user?.role === 'user'
  const canReview = isClient && user?.assignedTrainer?._id === t._id && !reviewDone

  return (
    <div className="min-h-screen bg-canvas-gradient text-ink-950 font-editorial pt-24 pb-20 relative">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        <div className="flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={() => navigate('/trainers')}
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-700 hover:text-ink-950 transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Back to coaches
          </button>
          <MetaCorner leftText="APPROVED COACH" rightText={roleLabel.toUpperCase()} />
        </div>

        {/* Profile header */}
        <Card variant="l2" padding="none" className="overflow-hidden mb-8">
          <div className="h-40 sm:h-48 w-full bg-ink-950 relative">
            <div className="absolute top-4 right-4">
              <span className="px-3 py-1 bg-white/90 backdrop-blur-md rounded-pill text-xs font-bold text-ink-950 flex items-center gap-1.5 shadow-sm">
                {t.rating != null ? (
                  <>
                    <Star size={13} className="fill-ink-950 text-ink-950" aria-hidden="true" />
                    {t.rating.toFixed(1)} · {t.reviewCount} review{t.reviewCount === 1 ? '' : 's'}
                  </>
                ) : 'No reviews yet'}
              </span>
            </div>
          </div>

          <div className="px-6 sm:px-10 pb-8 relative">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
              <div className="-mt-16 sm:-mt-20 relative z-10 flex items-end gap-5">
                {photo ? (
                  <img
                    src={photo}
                    alt={t.name}
                    className="w-28 h-28 sm:w-36 sm:h-36 rounded-3xl object-cover border-4 border-white shadow-xl bg-ink-950"
                  />
                ) : (
                  <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-3xl border-4 border-white shadow-xl bg-ink-950 flex items-center justify-center">
                    <Avatar name={t.name || 'Coach'} size="xl" />
                  </div>
                )}
                <div className="mb-2">
                  <div className="flex items-center gap-2">
                    <h1 className="text-2xl sm:text-4xl font-black font-syne uppercase text-ink-950 tracking-tight">{t.name}</h1>
                    <ShieldCheck size={22} className="text-ink-950 shrink-0" aria-label="Approved coach" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-widest text-ink-500 mt-0.5">
                    {roleLabel}
                    {t.languagesSpoken?.length ? ` · ${t.languagesSpoken.join(' · ')}` : ''}
                  </p>
                </div>
              </div>

              <Button variant="primary" onClick={() => choosePlan(isTrainer ? 'personal_training' : 'wellness')} className="w-full sm:w-auto">
                Start Coaching
              </Button>
            </div>
          </div>
        </Card>

        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <StatTile label="Experience" value={t.experience != null ? `${t.experience} yr${t.experience === 1 ? '' : 's'}` : '—'} subtext={t.experience != null ? 'Coaching' : 'Not stated'} />
              <StatTile label="Clients" value={String(t.activeClients ?? 0)} subtext="Training now" />
              <StatTile
                label="Rating"
                value={t.rating != null ? `${t.rating.toFixed(1)} ★` : '—'}
                subtext={t.rating != null ? `${t.reviewCount} review${t.reviewCount === 1 ? '' : 's'}` : 'No reviews yet'}
              />
              <StatTile label="On FitForge" value={t.memberSince ? formatDate(t.memberSince, { month: 'short', year: 'numeric' }) : '—'} subtext="Member since" />
            </div>

            <Card variant="l2" padding="lg">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-black uppercase tracking-widest text-ink-950 font-mono">About</h2>
                <LabelBox text="COACH BIO" />
              </div>
              <p className="text-ink-700 text-sm leading-relaxed mb-6 font-medium whitespace-pre-line">
                {t.bio || 'This coach has not written a bio yet.'}
              </p>

              {(t.specialties?.length > 0 || t.languagesSpoken?.length > 0) && (
                <div className="space-y-3">
                  {t.specialties?.length > 0 && (
                    <div>
                      <span className="text-xs font-bold uppercase tracking-widest text-ink-500 block mb-2 font-mono">Specialties</span>
                      <div className="flex flex-wrap items-center gap-2">
                        {t.specialties.map(tag => (
                          <span key={tag} className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/80 border border-line rounded-pill text-xs font-semibold text-ink-700">
                            <PlusChip />
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {t.languagesSpoken?.length > 0 && (
                    <div>
                      <span className="text-xs font-bold uppercase tracking-widest text-ink-500 block mb-2 font-mono">Languages</span>
                      <p className="text-sm text-ink-700">{t.languagesSpoken.join(', ')}</p>
                    </div>
                  )}
                </div>
              )}
            </Card>

            {/* Reviews */}
            <Card variant="l2" padding="lg">
              <h2 className="text-sm font-black uppercase tracking-widest text-ink-950 font-mono mb-4">
                Reviews {t.reviewCount ? `(${t.reviewCount})` : ''}
              </h2>

              {canReview && (
                <form onSubmit={submitReview} className="glass-tile rounded-tile p-4 space-y-3 mb-6">
                  <fieldset>
                    <legend className="text-[12px] font-bold uppercase tracking-[0.16em] text-ink-500 mb-2">Your rating</legend>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map(n => (
                        <label key={n} className="cursor-pointer p-1">
                          <input
                            type="radio"
                            name="review-rating"
                            value={n}
                            checked={rating === n}
                            onChange={() => setRating(n)}
                            className="sr-only peer"
                          />
                          <Star
                            size={24}
                            aria-hidden="true"
                            className={`${n <= rating ? 'fill-ink-950 text-ink-950' : 'text-ink-300'} peer-focus-visible:ring-2 peer-focus-visible:ring-black rounded`}
                          />
                          <span className="sr-only">{n} star{n === 1 ? '' : 's'}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <Textarea
                    label="Your review (optional)"
                    rows={3}
                    maxLength={1000}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={`How has training with ${t.name?.split(' ')[0] || 'this coach'} gone?`}
                  />
                  {reviewError && <p role="alert" className="text-sm text-status-danger">{reviewError}</p>}
                  <div className="flex justify-end">
                    <Button type="submit" size="sm" loading={submitting} disabled={submitting}>Post Review</Button>
                  </div>
                </form>
              )}
              {isClient && user?.assignedTrainer?._id !== t._id && (
                <p className="text-xs text-ink-500 mb-4">Reviews can be left by this coach's current clients.</p>
              )}

              {reviews.length === 0 ? (
                <EmptyState icon={MessageSquare} title="No reviews yet" description="Reviews from this coach's clients will appear here." className="!p-6" />
              ) : (
                <ul className="space-y-4">
                  {reviews.map((r, i) => (
                    <li key={`${r.date}-${i}`} className="flex gap-3 border-b border-line pb-4 last:border-0 last:pb-0">
                      <Avatar src={r.clientAvatar} name={r.clientName || 'Client'} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-ink-950">{r.clientName || 'Client'}</span>
                          <Stars value={r.rating} />
                          {r.date && <span className="text-xs text-ink-500">{formatDate(r.date)}</span>}
                        </div>
                        {r.comment && <p className="text-sm text-ink-700 mt-1 whitespace-pre-line">{r.comment}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {/* Plans */}
          <div className="space-y-6">
            <Card variant="l2" padding="md" className="flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-bold font-syne text-ink-950 mb-1">Wellness</h3>
                <div className="mb-4">
                  <span className="text-3xl font-black font-syne text-ink-950">{formatINR(t.pricing?.wellnessMonthly)}</span>
                  <span className="text-xs text-ink-500 font-medium"> / 30 days</span>
                </div>
                <ul className="space-y-2.5 mb-6">
                  {WELLNESS_FEATURES.map(f => (
                    <li key={f} className="flex items-center gap-2 text-xs text-ink-700 font-medium">
                      <Check size={14} className="text-ink-950 shrink-0" aria-hidden="true" /> {f}
                    </li>
                  ))}
                </ul>
              </div>
              <Button variant={isTrainer ? 'secondary' : 'primary'} onClick={() => choosePlan('wellness')} className="w-full">
                Choose Wellness
              </Button>
            </Card>

            {isTrainer && t.pricing?.personalTrainingMonthly != null && (
              <Card variant="l2" padding="md" className="flex flex-col justify-between">
                <div>
                  <h3 className="text-xl font-black font-syne text-ink-950 mb-1">Personal Training</h3>
                  <div className="mb-4">
                    <span className="text-3xl font-black font-syne text-ink-950">{formatINR(t.pricing.personalTrainingMonthly)}</span>
                    <span className="text-xs text-ink-500 font-medium"> / 30 days</span>
                  </div>
                  <ul className="space-y-2.5 mb-6">
                    {PT_FEATURES.map(f => (
                      <li key={f} className="flex items-center gap-2 text-xs text-ink-950 font-semibold">
                        <Check size={14} className="text-ink-950 shrink-0" aria-hidden="true" /> {f}
                      </li>
                    ))}
                  </ul>
                </div>
                <Button variant="primary" onClick={() => choosePlan('personal_training')} className="w-full">
                  Choose Personal Training
                </Button>
              </Card>
            )}

            {user && !isClient && (
              <p className="text-xs text-ink-500">Only client accounts can buy a coaching plan.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

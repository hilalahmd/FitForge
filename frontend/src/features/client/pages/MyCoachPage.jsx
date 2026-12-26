import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  MessageSquare,
  CalendarDays,
  Video,
  AlertCircle,
  Lock,
  Sparkles,
  ChevronRight,
  Bot,
  Star,
  UserCheck,
  Flag
} from 'lucide-react'
import { useAuth } from '../../../shared/context/AuthContext'
import { useToast } from '../../../shared/context/ToastContext'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { PageHeader, StatTile } from '../../../shared/components/EditorialPrimitives'
import Modal from '../../../shared/components/Modal'
import EmptyState from '../../../shared/components/EmptyState'
import Avatar from '../../../shared/components/Avatar'
import Button from '../../../shared/components/Button'
import { SkeletonStat } from '../../../shared/components/Skeleton'
import { PLANS } from '../utils/plans'
import { formatDate, formatDay, formatTime, sessionPhase, useNow } from '../utils/sessionTime'

const REPORT_REASONS = [
  'Unprofessional behavior',
  'Inappropriate language or content',
  'Not responding or late',
  'Spam or advertising',
  'Other'
]

const controlClass = 'w-full p-3 rounded-control text-sm font-medium bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20'

export default function MyCoachPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { subscriptionTier, user } = useAuth()

  const coach = user?.assignedTrainer || null
  const tz = user?.timezone
  const hasPlan = subscriptionTier === 'wellness' || subscriptionTier === 'personal_training'
  const hasLiveSessions = subscriptionTier === 'personal_training' && coach?.role === 'trainer'

  const now = useNow()
  const [bookings, setBookings] = useState([])
  const [openSlotCount, setOpenSlotCount] = useState(null)
  const [coachNotice, setCoachNotice] = useState(null)
  const [loadState, setLoadState] = useState({ loading: Boolean(coach), error: null })

  // Report state
  const [showReportModal, setShowReportModal] = useState(false)
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0])
  const [reportDetails, setReportDetails] = useState('')
  const [isSubmittingReport, setIsSubmittingReport] = useState(false)

  // Rating state
  const [showRatingModal, setShowRatingModal] = useState(false)
  const [rating, setRating] = useState(5)
  const [ratingComment, setRatingComment] = useState('')
  const [isSubmittingRating, setIsSubmittingRating] = useState(false)

  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!coach) return undefined
    let active = true
    const load = async () => {
      // Is the coach reachable right now? (409 when not available)
      let notice = null
      try {
        await apiClient.get('/schedule/my-trainer-id')
      } catch (err) {
        if (err.status === 409) notice = errorMessage(err)
        else throw err
      }
      const { data } = await apiClient.get('/schedule/bookings/my')
      let slotCount = null
      if (hasLiveSessions) {
        try {
          const { data: slots } = await apiClient.get('/schedule/slots')
          slotCount = slots.count ?? (slots.data || []).length
        } catch { /* open-slot count is optional */ }
      }
      return { notice, bookings: data.data || [], slotCount }
    }
    load()
      .then((result) => {
        if (!active) return
        setCoachNotice(result.notice)
        setBookings(result.bookings)
        setOpenSlotCount(result.slotCount)
        setLoadState({ loading: false, error: null })
      })
      .catch((err) => { if (active) setLoadState({ loading: false, error: errorMessage(err) }) })
    return () => { active = false }
  }, [coach, hasLiveSessions, reloadKey])

  const retryLoad = () => {
    setLoadState({ loading: true, error: null })
    setReloadKey(k => k + 1)
  }

  const handleReportSubmit = async (e) => {
    e.preventDefault()
    if (reportDetails.trim().length < 10) {
      toast.error('Please describe what happened in at least 10 characters.')
      return
    }
    setIsSubmittingReport(true)
    try {
      const { data } = await apiClient.post('/reports', {
        reportedTrainer: coach._id,
        reason: reportReason,
        details: reportDetails.trim()
      })
      toast.success(data.message || 'Report sent. Our team will review it.')
      setShowReportModal(false)
      setReportDetails('')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setIsSubmittingReport(false)
    }
  }

  const handleRatingSubmit = async (e) => {
    e.preventDefault()
    setIsSubmittingRating(true)
    try {
      const { data } = await apiClient.post(`/trainers/${coach._id}/review`, { rating, comment: ratingComment.trim() })
      toast.success(data.message || 'Thanks for your review')
      setShowRatingModal(false)
      setRatingComment('')
      setRating(5)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setIsSubmittingRating(false)
    }
  }

  // ── No coach yet ────────────────────────────────────────────────────────────
  if (!coach) {
    return (
      <div className="max-w-4xl mx-auto relative min-h-[500px] space-y-6 pb-20 pt-2">
        <PageHeader eyebrow="COACHING" title="My Coach" callout="Your coach, your plan and your live sessions." />
        <div className="glass-l2 rounded-panel">
          <EmptyState
            icon={UserCheck}
            title="You don't have a coach yet"
            description="Choose a coach and buy a Wellness or Personal Training plan. Your coach is assigned as soon as the payment is confirmed."
          >
            <div className="flex flex-wrap justify-center gap-3">
              <Button onClick={() => navigate('/trainers')}>Browse coaches</Button>
              <Button variant="secondary" onClick={() => navigate('/plans')}>Compare plans</Button>
            </div>
          </EmptyState>
        </div>
      </div>
    )
  }

  // ── Derived session data (real bookings only) ───────────────────────────────
  const withSlot = bookings.filter(b => b.slotId && b.slotId.startTime)
  const completed = withSlot.filter(b => b.status === 'accepted' && new Date(b.slotId.endTime).getTime() < now)
  const upcoming = withSlot
    .filter(b => (b.status === 'accepted' || b.status === 'pending') && new Date(b.slotId.endTime).getTime() >= now)
    .sort((a, b) => new Date(a.slotId.startTime) - new Date(b.slotId.startTime))
  const nextSession = upcoming.find(b => b.status === 'accepted')

  const coachRoleLabel = coach.role === 'wellness_coach' ? 'Wellness Coach' : 'Personal Trainer'
  const planName = PLANS[subscriptionTier]?.name || 'Free'
  const renewPath = hasPlan
    ? `/dashboard/subscription?trainerId=${coach._id}&plan=${subscriptionTier}`
    : `/plans?trainerId=${coach._id}`

  return (
    <div className="max-w-4xl mx-auto relative min-h-[500px] space-y-6 pb-20 pt-2">
      <PageHeader eyebrow="COACHING" title="My Coach" callout="Your coach, your plan and your live sessions." />

      {/* Plan ended */}
      {!hasPlan && (
        <div className="glass-l1 rounded-panel p-6 flex flex-col sm:flex-row items-center justify-between gap-5 border border-black/10">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-ink-950 text-white flex items-center justify-center shrink-0">
              <Lock size={20} aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold text-ink-950">Your coaching plan has ended</h3>
              <p className="text-xs text-ink-500 mt-0.5">
                Buy a new plan with {coach.name} to message them and use the AI tools again.
              </p>
            </div>
          </div>
          <Button onClick={() => navigate(renewPath)} className="shrink-0 w-full sm:w-auto">Renew plan</Button>
        </div>
      )}

      {coachNotice && (
        <div role="status" className="glass-l1 rounded-tile p-4 flex items-start gap-3 border border-black/10 text-xs text-ink-700">
          <AlertCircle size={16} className="shrink-0 mt-0.5 text-ink-950" aria-hidden="true" />
          <span>{coachNotice}</span>
        </div>
      )}

      {/* ── Coach Card ── */}
      <div className="glass-l2 rounded-panel p-6 md:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 pb-6 border-b border-line">
          <div className="flex items-center gap-4">
            <Avatar src={coach.profilePhoto} name={coach.name} size="lg" />
            <div>
              <h2 className="text-xl font-bold text-ink-950 mb-1">{coach.name}</h2>
              <p className="text-xs text-ink-500 font-medium">{coachRoleLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button
              size="sm"
              onClick={() => navigate(`/dashboard/chat/${coach.trainerUserId}`)}
              disabled={!hasPlan || !coach.trainerUserId}
              className="w-full sm:w-auto"
            >
              {hasPlan ? <MessageSquare size={14} className="mr-1.5" aria-hidden="true" /> : <Lock size={14} className="mr-1.5" aria-hidden="true" />}
              Message coach
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setShowRatingModal(true)} aria-label="Review your coach" title="Review your coach">
              <Sparkles size={16} aria-hidden="true" />
            </Button>
            <Button variant="danger" size="sm" onClick={() => setShowReportModal(true)} aria-label="Report your coach" title="Report your coach">
              <Flag size={16} aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* ── Quick Actions ── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              icon: MessageSquare,
              title: 'Coach chat',
              text: hasPlan ? 'Messages with your coach' : 'Needs an active plan',
              to: '/dashboard/chat'
            },
            {
              icon: CalendarDays,
              title: 'Schedule',
              text: hasLiveSessions ? 'Book live sessions' : 'Personal Training only',
              to: '/dashboard/schedule'
            },
            {
              icon: Bot,
              title: 'FitForge AI',
              text: hasPlan ? 'Ask the AI assistant' : 'Needs an active plan',
              to: '/dashboard/ai'
            }
          ].map(action => {
            const Icon = action.icon
            return (
              <button
                key={action.title}
                type="button"
                onClick={() => navigate(action.to)}
                className="glass-l1 p-5 rounded-tile text-left transition-all hover:bg-white/70 group flex items-center justify-between"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-full bg-ink-950 text-white flex items-center justify-center shrink-0">
                    <Icon size={16} aria-hidden="true" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-ink-950">{action.title}</h4>
                    <p className="text-xs text-ink-500">{action.text}</p>
                  </div>
                </div>
                <ChevronRight size={16} className="text-ink-300 group-hover:text-ink-950 transition-colors" aria-hidden="true" />
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Live sessions ── */}
      {loadState.loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <SkeletonStat /><SkeletonStat /><SkeletonStat />
        </div>
      ) : loadState.error ? (
        <div className="glass-l1 rounded-panel">
          <EmptyState icon={AlertCircle} title="Sessions could not be loaded" description={loadState.error} actionLabel="Retry" onAction={retryLoad} />
        </div>
      ) : (hasLiveSessions || withSlot.length > 0) && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatTile label="SESSIONS COMPLETED" value={completed.length} subtext="Accepted sessions that have ended" />
            <StatTile
              label="NEXT SESSION"
              value={nextSession ? formatTime(nextSession.slotId.startTime, tz) : '-'}
              subtext={nextSession ? formatDay(nextSession.slotId.startTime, tz) : 'No confirmed session'}
            />
            <StatTile
              label="OPEN SLOTS"
              value={openSlotCount ?? '-'}
              subtext={hasLiveSessions ? 'Bookable times from your trainer' : 'Personal Training only'}
            />
          </div>

          {upcoming.length > 0 && (
            <div className="glass-l2 rounded-panel p-6 space-y-3">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h3 className="text-sm font-bold text-ink-950 uppercase tracking-wider">Upcoming sessions</h3>
                <button type="button" onClick={() => navigate('/dashboard/schedule')} className="text-xs font-semibold text-ink-500 hover:text-ink-950">
                  Open schedule
                </button>
              </div>
              {upcoming.slice(0, 3).map(b => {
                const phase = sessionPhase(b.slotId.startTime, b.slotId.endTime, now)
                return (
                  <div key={b._id} className="flex items-center justify-between gap-3 py-2">
                    <div>
                      <p className="text-sm font-bold text-ink-950 tabular-nums">
                        {formatTime(b.slotId.startTime, tz)} – {formatTime(b.slotId.endTime, tz)}
                      </p>
                      <p className="text-xs text-ink-500">{formatDay(b.slotId.startTime, tz)} · {b.status === 'pending' ? 'Waiting for your coach' : 'Confirmed'}</p>
                    </div>
                    {b.status === 'accepted' && phase === 'open' && hasLiveSessions && (
                      <Button size="sm" onClick={() => navigate(`/dashboard/video/${b.slotId._id}`)}>
                        <Video size={13} className="mr-1.5" aria-hidden="true" /> Join
                      </Button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* ── Plan detail ── */}
      <div className="glass-l1 rounded-panel p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <span className="eyebrow text-ink-500">CURRENT PLAN</span>
          <h3 className="text-lg font-bold text-ink-950 mt-0.5">{planName}</h3>
          <p className="text-xs text-ink-500 mt-0.5">
            {hasPlan
              ? user?.subscriptionExpiresAt
                ? `Access until ${formatDate(user.subscriptionExpiresAt, tz)}. Plans do not renew automatically.`
                : 'No end date on this plan.'
              : 'Coaching features are paused until you buy a new plan.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-pill text-xs font-bold ${hasPlan ? 'bg-ink-950 text-white' : 'bg-black/10 text-ink-700'}`}>
            {hasPlan ? 'Active' : 'Ended'}
          </span>
          <Button variant={hasPlan ? 'secondary' : 'primary'} size="sm" onClick={() => navigate(renewPath)}>
            {hasPlan ? 'Extend' : 'Renew'}
          </Button>
        </div>
      </div>

      {/* ── Report Modal ── */}
      <Modal isOpen={showReportModal} onClose={() => setShowReportModal(false)} title="Report your coach">
        <form onSubmit={handleReportSubmit} className="space-y-4">
          <p className="text-xs text-ink-500">
            Tell our team what happened. Reports are reviewed by the FitForge team.
          </p>

          <div>
            <label htmlFor="report-reason" className="eyebrow block mb-1 text-ink-700">Reason</label>
            <select
              id="report-reason"
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className={`${controlClass} h-11 py-0`}
            >
              {REPORT_REASONS.map(r => <option key={r}>{r}</option>)}
            </select>
          </div>

          <div>
            <label htmlFor="report-details" className="eyebrow block mb-1 text-ink-700">Details</label>
            <textarea
              id="report-details"
              required
              minLength={10}
              maxLength={2000}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="What happened, and when?"
              rows={4}
              className={`${controlClass} resize-none`}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-line">
            <Button variant="secondary" size="sm" onClick={() => setShowReportModal(false)}>Cancel</Button>
            <Button type="submit" variant="danger" size="sm" loading={isSubmittingReport}>Send report</Button>
          </div>
        </form>
      </Modal>

      {/* ── Review Modal ── */}
      <Modal isOpen={showRatingModal} onClose={() => setShowRatingModal(false)} title="Review your coach">
        <form onSubmit={handleRatingSubmit} className="space-y-5">
          <p className="text-xs text-ink-500">
            How is your training with {coach.name}? Your review is shown on their public profile with your first name.
          </p>

          <div className="flex items-center justify-center gap-3 py-2" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={rating === star}
                onClick={() => setRating(star)}
                className="p-1.5 transition-transform hover:scale-110"
                aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
              >
                <Star size={28} className={rating >= star ? 'text-ink-950 fill-ink-950' : 'text-ink-300'} aria-hidden="true" />
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="review-comment" className="eyebrow block mb-1 text-ink-700">Comment (optional)</label>
            <textarea
              id="review-comment"
              value={ratingComment}
              maxLength={1000}
              onChange={(e) => setRatingComment(e.target.value)}
              placeholder="Workouts, communication, punctuality…"
              rows={3}
              className={`${controlClass} resize-none`}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-line">
            <Button variant="secondary" size="sm" onClick={() => setShowRatingModal(false)}>Cancel</Button>
            <Button type="submit" size="sm" loading={isSubmittingRating}>Submit review</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

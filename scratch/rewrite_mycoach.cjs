const fs = require('fs');
const path = require('path');

const targetPath = path.resolve('frontend/src/features/client/pages/MyCoachPage.jsx');

const content = `import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../shared/context/AuthContext'
import {
  UserCheck,
  MessageSquare,
  CalendarDays,
  Video,
  Clock,
  AlertCircle,
  Search,
  CheckCircle2,
  Lock,
  Sparkles,
  ChevronRight,
  Bot,
  Zap,
  Star,
  Check
} from 'lucide-react'
import API from '../../../shared/utils/api'
import { motion, AnimatePresence } from 'framer-motion'
import { PageHeader, LabelBox, MetaCorner, StatTile } from '../../../shared/components/EditorialPrimitives'
import Modal from '../../../shared/components/Modal'
import EmptyState from '../../../shared/components/EmptyState'

// ─── Animated stat counter ─────────────────────────────────────────────
function AnimatedStat({ target, duration = 900, delay = 0 }) {
  const [current, setCurrent] = useState(0)
  const rafRef = useRef(null)
  useEffect(() => {
    const t = setTimeout(() => {
      if (target === 0) { setCurrent(0); return }
      const start = performance.now()
      const tick = (now) => {
        const progress = Math.min((now - start) / duration, 1)
        const eased = 1 - Math.pow(1 - progress, 3)
        setCurrent(Math.round(target * eased))
        if (progress < 1) rafRef.current = requestAnimationFrame(tick)
      }
      rafRef.current = requestAnimationFrame(tick)
    }, delay)
    return () => { clearTimeout(t); cancelAnimationFrame(rafRef.current) }
  }, [target, duration, delay])
  return <>{current}</>
}

export default function MyCoachPage() {
  const navigate = useNavigate()
  const { subscriptionTier, user } = useAuth()
  const [availableSlots, setAvailableSlots] = useState([])
  const [sessions, setSessions] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [feedbackNotice, setFeedbackNotice] = useState(null)

  // Reporting State
  const [showReportModal, setShowReportModal] = useState(false)
  const [reportReason, setReportReason] = useState('Unprofessional behavior')
  const [reportDetails, setReportDetails] = useState('')
  const [isSubmittingReport, setIsSubmittingReport] = useState(false)

  // Rating State
  const [showRatingModal, setShowRatingModal] = useState(false)
  const [rating, setRating] = useState(5)
  const [ratingComment, setRatingComment] = useState('')
  const [isSubmittingRating, setIsSubmittingRating] = useState(false)

  let assignedCoach = {
    name: user?.assignedTrainer?.userId?.name || user?.assignedTrainer?.name || 'Awaiting Assignment',
    role: subscriptionTier === 'wellness' ? 'Wellness Coach' : 'Personal Trainer',
    avatar: user?.assignedTrainer?.profilePhoto || user?.assignedTrainer?.userId?.avatar || null
  }

  let subscription = {
    planName: subscriptionTier === 'wellness' ? 'Wellness Plan' : 'Personal Training',
    renewDate: 'Next Month'
  }

  if (subscriptionTier === 'free' || !subscriptionTier) {
    assignedCoach = { name: 'Sample Coach Profile', role: 'Preview of Premium Coaching', avatar: null }
    subscription = { planName: 'Free Preview Mode', renewDate: 'N/A' }
  }

  const showToast = (msg, type = 'success') => {
    setFeedbackNotice({ msg, type })
    setTimeout(() => setFeedbackNotice(null), 4500)
  }

  useEffect(() => {
    const fetchCoachData = async () => {
      if (subscriptionTier === 'free' || !subscriptionTier) {
        setIsLoading(false)
        return
      }
      try {
        const slotsRes = await fetch(\`\${API}/sessions/slots\`, { credentials: 'include' })
        const slotsData = await slotsRes.json()
        if (slotsData.success) setAvailableSlots(slotsData.data || [])

        const sessionsRes = await fetch(\`\${API}/sessions/my-sessions\`, { credentials: 'include' })
        const sessionsData = await sessionsRes.json()
        if (sessionsData.success) setSessions(sessionsData.data || [])
      } catch (error) {
        console.error('Failed to fetch coach data:', error)
      } finally {
        setIsLoading(false)
      }
    }
    fetchCoachData()
  }, [subscriptionTier])

  const handleReportSubmit = async (e) => {
    e.preventDefault()
    setIsSubmittingReport(true)
    try {
      const res = await fetch(\`\${API}/trainers/\${user?.assignedTrainer?._id}/report\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          reason: reportReason,
          details: reportDetails
        })
      })
      const data = await res.json()
      if (data.success) {
        showToast('Report submitted. Operations will review within 24 hours.')
        setShowReportModal(false)
        setReportDetails('')
      } else {
        showToast(data.message || 'Failed to submit report', 'error')
      }
    } catch (err) {
      console.error(err)
      showToast('An error occurred while submitting the report.', 'error')
    } finally {
      setIsSubmittingReport(false)
    }
  }

  const handleRatingSubmit = async (e) => {
    e.preventDefault()
    setIsSubmittingRating(true)
    try {
      const res = await fetch(\`\${API}/trainers/\${user?.assignedTrainer?._id}/review\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ rating, comment: ratingComment })
      })
      const data = await res.json()
      if (res.ok) {
        showToast('Thank you! Your feedback was submitted.')
        setShowRatingModal(false)
        setRatingComment('')
        setRating(5)
      } else {
        showToast(data.message || 'Failed to submit rating', 'error')
      }
    } catch (err) {
      console.error(err)
      showToast('An error occurred while submitting your rating.', 'error')
    } finally {
      setIsSubmittingRating(false)
    }
  }

  const getSessionStatus = (startTime) => {
    const now = new Date()
    const start = new Date(startTime)
    const diffMin = (start - now) / 60000
    if (diffMin > 15) return { status: 'upcoming', label: \`Starts at \${start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}\`, canJoin: false }
    if (diffMin > -60 && diffMin <= 15) return { status: 'active', label: 'Join Call', canJoin: true }
    return { status: 'past', label: 'Completed', canJoin: false }
  }

  const isAwaitingCoach = assignedCoach.name === 'Awaiting Assignment'

  // Dynamic Stats Calculation
  const pastSessions = sessions.filter(s => new Date(s.startTime) < new Date())
  const statSessions = pastSessions.length
  const upcomingSessions = sessions
    .filter(s => new Date(s.startTime) >= new Date())
    .sort((a, b) => new Date(a.startTime) - new Date(b.startTime))

  let statDaysUntil = '-'
  if (upcomingSessions.length > 0) {
    const nextSession = new Date(upcomingSessions[0].startTime)
    const today = new Date()
    const diffTime = nextSession.getTime() - today.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    statDaysUntil = diffDays <= 0 ? 0 : diffDays
  }

  const statStreak = pastSessions.length > 0 ? 1 : 0

  return (
    <div className="max-w-4xl mx-auto relative min-h-[500px] space-y-6 pb-20 pt-2">
      {/* Toast Notification */}
      <AnimatePresence>
        {feedbackNotice && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-full bg-ink-950 text-white shadow-xl text-xs font-semibold"
          >
            {feedbackNotice.type === 'error' ? (
              <AlertCircle size={15} className="text-danger" />
            ) : (
              <Check size={15} className="text-white" />
            )}
            <span>{feedbackNotice.msg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Page Header ── */}
      <PageHeader
        eyebrow="PERFORMANCE OVERVIEW"
        title="My Coach"
        callout="Dedicated athletic supervision & live calls"
        action={
          <MetaCorner section="ATHLETIC ROSTER" counter="ACTIVE" />
        }
      />

      {/* Free Tier Preview Notice */}
      {subscriptionTier === 'free' && (
        <div className="glass-l1 rounded-panel p-6 flex flex-col sm:flex-row items-center justify-between gap-5 border border-black/10">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-ink-950 text-white flex items-center justify-center shrink-0">
              <Lock size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-ink-950">Premium Coach Preview</h3>
              <p className="text-xs text-ink-500 mt-0.5">
                Upgrade to a Personal Training or Wellness plan to unlock 1-on-1 live video coaching and direct messaging.
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/plans')}
            className="btn-primary shrink-0 w-full sm:w-auto"
          >
            Upgrade Plan
          </button>
        </div>
      )}

      {/* ── Coach Card ── */}
      <div className="glass-l2 rounded-panel p-6 md:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 pb-6 border-b border-line">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-ink-950 text-white flex items-center justify-center text-xl font-bold font-display overflow-hidden shrink-0 border border-black/10">
              {isAwaitingCoach ? (
                <Search size={22} />
              ) : assignedCoach.avatar ? (
                <img src={assignedCoach.avatar} alt={assignedCoach.name} className="w-full h-full object-cover" />
              ) : (
                assignedCoach.name.charAt(0)
              )}
            </div>

            <div>
              <div className="flex items-center gap-2 mb-1">
                <h2 className="text-xl font-bold text-ink-950">{assignedCoach.name}</h2>
                {isAwaitingCoach ? (
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-black/10 text-ink-700">
                    MATCHING
                  </span>
                ) : (
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-ink-950 text-white">
                    VERIFIED
                  </span>
                )}
              </div>
              <p className="text-xs text-ink-500 font-medium">
                {isAwaitingCoach ? 'We are matching you with an expert trainer...' : assignedCoach.role}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={() => {
                if (subscriptionTier === 'free') {
                  showToast('Messaging requires a coaching plan.', 'error')
                  return
                }
                const chatUserId = user?.assignedTrainer?.userId?._id || user?.assignedTrainer?.trainerUserId || user?.assignedTrainer?.userId
                navigate(\`/dashboard/chat/\${chatUserId}\`)
              }}
              className="btn-primary text-xs py-2.5 px-4 w-full sm:w-auto"
            >
              {subscriptionTier === 'free' ? <Lock size={14} className="mr-1.5" /> : <MessageSquare size={14} className="mr-1.5" />}
              Message Coach
            </button>

            {!isAwaitingCoach && subscriptionTier !== 'free' && (
              <>
                <button
                  onClick={() => setShowRatingModal(true)}
                  className="btn-secondary p-2.5 rounded-full"
                  title="Rate Coach"
                  aria-label="Rate Coach"
                >
                  <Sparkles size={16} />
                </button>
                <button
                  onClick={() => setShowReportModal(true)}
                  className="btn-danger p-2.5 rounded-full"
                  title="Report Trainer"
                  aria-label="Report Trainer"
                >
                  <AlertCircle size={16} />
                </button>
              </>
            )}
          </div>
        </div>

        {/* ── Quick Actions ── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={() => {
              if (subscriptionTier === 'free') {
                showToast('Messaging requires a coaching plan.', 'error')
                return
              }
              navigate('/dashboard/chat')
            }}
            className="glass-tile p-5 rounded-tile text-left transition-all hover:bg-white/70 group flex items-center justify-between"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-full bg-ink-950 text-white flex items-center justify-center shrink-0">
                <MessageSquare size={16} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-ink-950">Coach Chat</h4>
                <p className="text-xs text-ink-500">24/7 direct messaging</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-ink-300 group-hover:text-ink-950 transition-colors" />
          </button>

          <button
            onClick={() => navigate('/dashboard/schedule')}
            className="glass-tile p-5 rounded-tile text-left transition-all hover:bg-white/70 group flex items-center justify-between"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-full bg-ink-950 text-white flex items-center justify-center shrink-0">
                <CalendarDays size={16} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-ink-950">Schedule</h4>
                <p className="text-xs text-ink-500">Book upcoming slots</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-ink-300 group-hover:text-ink-950 transition-colors" />
          </button>

          <button
            onClick={() => navigate('/dashboard/ai')}
            className="glass-tile p-5 rounded-tile text-left transition-all hover:bg-white/70 group flex items-center justify-between"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-full bg-ink-950 text-white flex items-center justify-center shrink-0">
                <Bot size={16} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-ink-950">FitForge AI</h4>
                <p className="text-xs text-ink-500">Assistant & diet answers</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-ink-300 group-hover:text-ink-950 transition-colors" />
          </button>
        </div>
      </div>

      {/* ── Stats Row ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatTile
          label="SESSIONS COMPLETED"
          value={<AnimatedStat target={statSessions} delay={0} />}
          sublabel="Total conducted calls"
        />
        <StatTile
          label="DAYS TO NEXT CALL"
          value={statDaysUntil === '-' ? '-' : <AnimatedStat target={statDaysUntil} delay={120} />}
          sublabel="Next confirmed slot"
        />
        <StatTile
          label="TRAINING STREAK"
          value={<AnimatedStat target={statStreak} delay={240} />}
          sublabel="Active weekly consistency"
        />
      </div>

      {/* ── Active Subscription Detail ── */}
      <div className="glass-l1 rounded-panel p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <span className="eyebrow text-ink-500">CURRENT PLAN</span>
          <h3 className="text-lg font-bold text-ink-950 font-display mt-0.5">{subscription.planName}</h3>
          <p className="text-xs text-ink-500 mt-0.5">Renews: {subscription.renewDate}</p>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-ink-950 text-white">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            Active
          </span>
          {subscriptionTier === 'free' && (
            <button
              onClick={() => navigate('/plans')}
              className="btn-primary text-xs py-2 px-3.5"
            >
              Upgrade
            </button>
          )}
        </div>
      </div>

      {/* ── Report Modal ── */}
      <Modal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        title="Report Trainer"
      >
        <form onSubmit={handleReportSubmit} className="space-y-4">
          <p className="text-xs text-ink-500">
            If you are experiencing inappropriate conduct or failure to show for sessions, submit details below for supervisory review.
          </p>

          <div>
            <label className="eyebrow block mb-1 text-ink-700">Reason</label>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full h-11 px-3 rounded-control text-xs font-medium bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
            >
              <option>Unprofessional behavior</option>
              <option>Inappropriate language or content</option>
              <option>Not responding or late</option>
              <option>Spam or advertising</option>
              <option>Other</option>
            </select>
          </div>

          <div>
            <label className="eyebrow block mb-1 text-ink-700">Details</label>
            <textarea
              required
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Provide specific dates and details..."
              rows={4}
              className="w-full p-3 rounded-control text-xs font-medium bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-line">
            <button
              type="button"
              onClick={() => setShowReportModal(false)}
              className="btn-secondary text-xs py-2 px-4"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingReport}
              className="btn-danger text-xs py-2 px-4"
            >
              {isSubmittingReport ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ── Rate Coach Modal ── */}
      <Modal
        isOpen={showRatingModal}
        onClose={() => setShowRatingModal(false)}
        title="Rate Your Coach"
      >
        <form onSubmit={handleRatingSubmit} className="space-y-5">
          <p className="text-xs text-ink-500">
            How was your training experience with {assignedCoach.name}? Your feedback helps maintain our performance standard.
          </p>

          <div className="flex items-center justify-center gap-3 py-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className="p-1.5 transition-transform hover:scale-110"
                aria-label={\`\${star} Stars\`}
              >
                <Star
                  size={28}
                  className={rating >= star ? 'text-ink-950 fill-ink-950' : 'text-ink-300'}
                />
              </button>
            ))}
          </div>

          <div>
            <label className="eyebrow block mb-1 text-ink-700">Review Notes (Optional)</label>
            <textarea
              value={ratingComment}
              onChange={(e) => setRatingComment(e.target.value)}
              placeholder="Share thoughts on workouts, communication, and punctuality..."
              rows={3}
              className="w-full p-3 rounded-control text-xs font-medium bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-line">
            <button
              type="button"
              onClick={() => setShowRatingModal(false)}
              className="btn-secondary text-xs py-2 px-4"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingRating}
              className="btn-primary text-xs py-2 px-4"
            >
              {isSubmittingRating ? 'Saving...' : 'Submit Rating'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
`;

fs.writeFileSync(targetPath, content, 'utf8');
console.log('MyCoachPage successfully rewritten!');

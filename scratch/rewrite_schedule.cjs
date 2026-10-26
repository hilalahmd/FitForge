const fs = require('fs');
const path = require('path');

const targetPath = path.resolve('frontend/src/features/client/pages/SchedulePage.jsx');

const content = `import { useState, useEffect, useCallback } from 'react'
import {
  Calendar as CalendarIcon, Clock, Video, Lock,
  CheckCircle2, XCircle, Loader2, RefreshCw,
  AlertCircle, UserCheck, ChevronRight
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../shared/context/AuthContext'
import Modal from '../../../shared/components/Modal'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'
import EmptyState from '../../../shared/components/EmptyState'

// ── Helpers ───────────────────────────────────────────────────────────────────
const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })

// Can client join the video call?
// Allowed 15 min before slot starts, up to 60 min after
const getJoinStatus = (startTime) => {
  const now   = new Date()
  const start = new Date(startTime)
  const diffMin = (start - now) / 60000

  if (diffMin <= 15 && diffMin > -60) return { canJoin: true,  label: 'Join Call' }
  if (diffMin > 15)                   return { canJoin: false, label: \`Starts \${formatDate(startTime)} at \${formatTime(startTime)}\` }
  return                                     { canJoin: false, label: 'Session Ended' }
}

// Booking status pill styling
const statusPill = {
  pending:   'bg-amber-500/10 text-[#93370D] border border-amber-500/20',
  accepted:  'bg-emerald-500/10 text-[#067647] border border-emerald-500/20',
  rejected:  'bg-red-500/10 text-[#B42318] border border-red-500/20',
  cancelled: 'bg-black/5 text-ink-500 border border-black/10',
}

export default function SchedulePage() {
  const navigate              = useNavigate()
  const { user, subscriptionTier } = useAuth()

  // ── State ─────────────────────────────────────────────────────────────────
  const [trainerUserId, setTrainerUserId] = useState(null)
  const [slots,         setSlots]         = useState([])
  const [myBookings,    setMyBookings]    = useState([])
  const [loadingSlots,  setLoadingSlots]  = useState(false)
  const [loadingBookings, setLoadingBookings] = useState(true)
  const [toastMsg,      setToastMsg]      = useState(null)

  // Browse slots modal
  const [browseOpen,    setBrowseOpen]    = useState(false)
  const [selectedDate,  setSelectedDate]  = useState(new Date().toISOString().split('T')[0])
  const [bookingSlot,   setBookingSlot]   = useState(null)   // slot selected to book
  const [clientNote,    setClientNote]    = useState('')
  const [isRebook,      setIsRebook]      = useState(false)  // is this a rebook attempt?
  const [submitting,    setSubmitting]    = useState(false)
  const [cancelling,    setCancelling]    = useState(null)   // bookingId being cancelled

  const isLocked = subscriptionTier === 'free' || !subscriptionTier

  const [currentTime, setCurrentTime] = useState(new Date())

  // Force re-renders every second for the active countdown timers
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  // ── Fetch trainer's User ID ──────────────────────────────────────────────
  useEffect(() => {
    if (isLocked || !user) return
    const fetchTrainerId = async () => {
      try {
        const res  = await fetch(\`\${API}/schedule/my-trainer-id\`, { credentials: 'include' })
        const data = await res.json()
        if (data.success) setTrainerUserId(data.trainerUserId)
      } catch (err) {
        console.error('Could not fetch trainer ID', err)
      }
    }
    fetchTrainerId()
  }, [user, isLocked])

  // ── Fetch client's own bookings ──────────────────────────────────────────
  const fetchMyBookings = useCallback(async () => {
    if (isLocked || !user) return
    try {
      setLoadingBookings(true)
      const res  = await fetch(\`\${API}/schedule/bookings/my\`, { credentials: 'include' })
      const data = await res.json()
      if (data.success) setMyBookings(data.data || [])
    } catch (err) {
      setToastMsg('Failed to load your bookings.')
    } finally {
      setLoadingBookings(false)
    }
  }, [user, isLocked])

  useEffect(() => {
    fetchMyBookings()
  }, [fetchMyBookings])

  // ── Fetch slots for a given date ─────────────────────────────────────────
  const fetchSlots = useCallback(async (date) => {
    if (!trainerUserId) return
    try {
      setLoadingSlots(true)
      const res  = await fetch(\`\${API}/schedule/slots?trainerId=\${trainerUserId}&date=\${date}\`, { credentials: 'include' })
      const data = await res.json()
      if (data.success) setSlots(data.data || [])
    } catch (err) {
      setToastMsg('Failed to load available slots.')
    } finally {
      setLoadingSlots(false)
    }
  }, [trainerUserId])

  useEffect(() => {
    if (browseOpen && trainerUserId) {
      fetchSlots(selectedDate)
    }
  }, [browseOpen, selectedDate, trainerUserId, fetchSlots])

  // ── Handle booking a slot ────────────────────────────────────────────────
  const handleBookSlot = async () => {
    if (!bookingSlot) return
    try {
      setSubmitting(true)
      const res  = await fetch(\`\${API}/schedule/bookings\`, {
        method:      'POST',
        headers:     { 'Content-Type': 'application/json' },
        credentials: 'include',
        body:        JSON.stringify({
          slotId:     bookingSlot._id,
          clientNote,
          isRebook,
        }),
      })
      const data = await res.json()
      if (data.success) {
        setToastMsg('Session request submitted successfully.')
        setBookingSlot(null)
        setClientNote('')
        setBrowseOpen(false)
        fetchMyBookings()
      } else {
        setToastMsg(data.message || 'Could not book slot.')
      }
    } catch (err) {
      setToastMsg('Booking failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  // ── Handle cancelling a booking ──────────────────────────────────────────
  const handleCancelBooking = async (bookingId) => {
    try {
      setCancelling(bookingId)
      const res  = await fetch(\`\${API}/schedule/bookings/\${bookingId}/cancel\`, {
        method:      'PATCH',
        credentials: 'include',
      })
      const data = await res.json()
      if (data.success) {
        setToastMsg('Booking cancelled.')
        fetchMyBookings()
      } else {
        setToastMsg(data.message || 'Could not cancel booking.')
      }
    } catch (err) {
      setToastMsg('Cancellation failed. Try again.')
    } finally {
      setCancelling(null)
    }
  }

  // Find rejected bookings that are eligible for a free rebook
  const rejectedRebookable = myBookings.find(
    b => b.status === 'rejected' && !b.rebookUsed
  )
  const hasRebookChance = Boolean(rejectedRebookable)

  const handleRebook = () => {
    setIsRebook(true)
    setBrowseOpen(true)
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20 pt-2 min-h-[500px]">
      {/* Page Header */}
      <PageHeader
        eyebrow="CALENDAR & LIVE VIDEO"
        title="Training Schedule"
        callout="Reserve 1-on-1 and group live workouts"
        action={
          <div className="flex items-center gap-3">
            {hasRebookChance && (
              <button
                onClick={handleRebook}
                className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
              >
                <RefreshCw size={13} /> Free Rebook Available
              </button>
            )}
            <button
              onClick={() => { setIsRebook(false); setBrowseOpen(true) }}
              disabled={!trainerUserId}
              className="btn-primary text-xs py-2.5 px-4"
              title={!trainerUserId ? 'No trainer assigned yet' : ''}
            >
              Browse Slots
            </button>
          </div>
        }
      />

      {/* Free Tier Lock Overlay */}
      {isLocked && (
        <div className="glass-l1 rounded-panel p-8 text-center flex flex-col items-center border border-black/10">
          <div className="w-14 h-14 rounded-full bg-ink-950 text-white flex items-center justify-center mb-4">
            <Lock size={22} />
          </div>
          <h3 className="text-xl font-bold text-ink-950 mb-2 font-display">Live Scheduling Locked</h3>
          <p className="text-xs text-ink-500 max-w-sm mb-6 leading-relaxed">
            Schedule live training sessions and join real-time WebRTC coaching calls. Upgrade to Personal Training to unlock.
          </p>
          <button
            onClick={() => navigate('/plans')}
            className="btn-primary"
          >
            Upgrade Plan
          </button>
        </div>
      )}

      {/* Toast Notice */}
      {toastMsg && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-full bg-ink-950 text-white shadow-xl text-xs font-semibold">
          <span>{toastMsg}</span>
          <button onClick={() => setToastMsg(null)} className="ml-2 text-ink-300 hover:text-white">✕</button>
        </div>
      )}

      <div className={\`space-y-6 \${isLocked ? 'filter blur-sm pointer-events-none select-none' : ''}\`}>
        {/* No trainer assigned banner */}
        {!trainerUserId && !isLocked && (
          <div className="glass-tile p-5 rounded-tile flex items-start gap-3.5 border border-amber-500/20 bg-amber-50/50">
            <AlertCircle size={18} className="text-[#93370D] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-[#93370D]">No trainer assigned yet</p>
              <p className="text-xs text-ink-500 mt-0.5">
                A certified trainer is being assigned to your account. You will be able to book live slots once assigned.
              </p>
            </div>
          </div>
        )}

        {/* ── My Bookings List ── */}
        <div className="glass-l2 rounded-panel p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 className="text-sm font-bold text-ink-950 uppercase tracking-wider">
              Confirmed & Pending Bookings
            </h2>
            <span className="text-xs font-semibold text-ink-500 tabular-nums">
              {myBookings.length} sessions
            </span>
          </div>

          {loadingBookings ? (
            <div className="flex items-center justify-center gap-3 py-12 text-ink-500 text-xs">
              <Loader2 size={18} className="animate-spin text-ink-950" />
              <span>Loading schedule...</span>
            </div>
          ) : myBookings.length === 0 ? (
            <EmptyState
              icon={CalendarIcon}
              title="No booked sessions"
              description="Click \\"Browse Slots\\" above to select a training window with your personal coach."
              actionLabel="Browse Slots"
              onAction={() => { setIsRebook(false); setBrowseOpen(true) }}
            />
          ) : (
            <div className="space-y-3">
              {myBookings.map((booking) => {
                const slot = booking.slotId
                const isActive = booking.status === 'accepted'

                return (
                  <div
                    key={booking._id}
                    className="glass-tile p-4 rounded-tile flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all hover:bg-white/70"
                  >
                    <div className="flex items-center gap-4">
                      {slot && (
                        <div className="w-14 h-14 rounded-control bg-black/5 flex flex-col items-center justify-center shrink-0 border border-black/10">
                          <span className="text-[10px] uppercase font-bold text-ink-500">
                            {new Date(slot.startTime).toLocaleDateString([], { month: 'short' })}
                          </span>
                          <span className="text-lg font-black text-ink-950 font-display leading-none">
                            {new Date(slot.startTime).getDate()}
                          </span>
                        </div>
                      )}

                      <div className="min-w-0">
                        {slot ? (
                          <>
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className="text-sm font-bold text-ink-950 tabular-nums">
                                {formatTime(slot.startTime)} – {formatTime(slot.endTime)}
                              </span>
                            </div>
                            <p className="text-xs text-ink-500 font-medium">
                              {formatDate(slot.startTime)}
                            </p>
                          </>
                        ) : (
                          <p className="text-xs text-ink-500">Slot details unavailable</p>
                        )}

                        {booking.rejectionReason && (
                          <p className="text-xs text-[#B42318] mt-1">
                            Note: "{booking.rejectionReason}"
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                      <span className={\`text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider \${statusPill[booking.status] || ''}\`}>
                        {booking.status}
                      </span>

                      {booking.status === 'accepted' && slot && (() => {
                        const now = new Date()
                        const start = new Date(slot.startTime)
                        const diffMin = (start - now) / 60000
                        const canJoin = diffMin <= 15 && diffMin > -60

                        if (canJoin) {
                          return (
                            <button
                              onClick={() => navigate(\`/dashboard/video/\${slot._id}\`)}
                              className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5"
                            >
                              <Video size={13} />
                              Join Call
                            </button>
                          )
                        } else if (diffMin > 15) {
                          const totalSec = Math.floor((start - now) / 1000)
                          const hrs = Math.floor(totalSec / 3600)
                          const mins = Math.floor((totalSec % 3600) / 60)
                          return (
                            <span className="text-[11px] font-semibold text-ink-500 bg-black/5 px-2.5 py-1 rounded-full">
                              Starts in {hrs > 0 ? \`\${hrs}h \${mins}m\` : \`\${mins}m\`}
                            </span>
                          )
                        } else {
                          return (
                            <span className="text-[11px] font-semibold text-ink-300">
                              Ended
                            </span>
                          )
                        }
                      })()}

                      {booking.status === 'pending' && (
                        <button
                          onClick={() => handleCancelBooking(booking._id)}
                          disabled={cancelling === booking._id}
                          className="btn-secondary text-xs py-1.5 px-3"
                        >
                          {cancelling === booking._id ? 'Cancelling...' : 'Cancel'}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Browse Slots Modal ── */}
      <Modal
        isOpen={browseOpen}
        onClose={() => { setBrowseOpen(false); setBookingSlot(null) }}
        title="Available Coaching Slots"
      >
        <div className="space-y-4">
          <div>
            <label className="eyebrow block mb-1 text-ink-700">Select Date</label>
            <input
              type="date"
              value={selectedDate}
              min={new Date().toISOString().split('T')[0]}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
            />
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto pt-2">
            {loadingSlots ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-ink-500">
                <Loader2 size={16} className="animate-spin text-ink-950" />
                <span>Loading available slots...</span>
              </div>
            ) : slots.length === 0 ? (
              <p className="text-center text-xs text-ink-500 py-6">
                No slots open for this date. Please pick another day.
              </p>
            ) : (
              slots.map((slot) => {
                const isSelected = bookingSlot?._id === slot._id
                return (
                  <button
                    key={slot._id}
                    onClick={() => setBookingSlot(slot)}
                    className={\`w-full p-3.5 rounded-tile flex items-center justify-between text-left transition-all border \${
                      isSelected
                        ? 'bg-ink-950 text-white border-ink-950'
                        : 'bg-white/80 border-black/10 text-ink-950 hover:bg-white'
                    }\`}
                  >
                    <div>
                      <span className="text-xs font-bold tabular-nums">
                        {formatTime(slot.startTime)} – {formatTime(slot.endTime)}
                      </span>
                      <span className={\`block text-[11px] mt-0.5 \${isSelected ? 'text-white/70' : 'text-ink-500'}\`}>
                        {slot.type === 'group' ? 'Group Workout' : '1-on-1 Coaching'}
                      </span>
                    </div>

                    <span className={\`text-[11px] font-bold px-2 py-0.5 rounded-full \${
                      isSelected ? 'bg-white/20 text-white' : 'bg-black/5 text-ink-700'
                    }\`}>
                      Select
                    </span>
                  </button>
                )
              })
            )}
          </div>

          {bookingSlot && (
            <div className="pt-3 border-t border-line space-y-3">
              <div>
                <label className="eyebrow block mb-1 text-ink-700">Client Note (Optional)</label>
                <input
                  type="text"
                  placeholder="Focus areas (e.g. form check, recovery, squat critique)..."
                  value={clientNote}
                  onChange={(e) => setClientNote(e.target.value)}
                  className="w-full h-10 px-3 rounded-control text-xs font-medium bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingSlot(null)}
                  className="btn-secondary text-xs py-2 px-3.5"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleBookSlot}
                  className="btn-primary text-xs py-2 px-4"
                >
                  {submitting ? 'Confirming...' : 'Request Slot'}
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  )
}
`;

fs.writeFileSync(targetPath, content, 'utf8');
console.log('SchedulePage successfully rewritten!');

import { useState, useEffect, useCallback } from 'react'
import { Calendar as CalendarIcon, Video, Lock, Loader2, AlertCircle, UserCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../shared/context/AuthContext'
import { useSocket } from '../../../shared/context/SocketContext'
import { useToast, useConfirm } from '../../../shared/context/ToastContext'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import EmptyState from '../../../shared/components/EmptyState'
import { SkeletonCard } from '../../../shared/components/Skeleton'
import { PageHeader, StatusPill } from '../../../shared/components/EditorialPrimitives'
import {
  formatTime, formatDay, formatMonthShort, formatDayOfMonth,
  todayIn, addDays, sessionPhase, countdown, useNow, JOIN_EARLY_MINUTES
} from '../utils/sessionTime'

const isPlanError = (err) => err?.status === 402 || err?.code === 'PLAN_REQUIRED'
const MAX_DAYS_AHEAD = 60
const UPCOMING_LABEL = { pending: 'Requested', accepted: 'Confirmed' }
const PAST_LABEL = { accepted: 'Completed', pending: 'Not answered', rejected: 'Declined' }

function UpgradePanel({ onUpgrade, message }) {
  return (
    <div className="glass-l1 rounded-panel p-8 text-center flex flex-col items-center border border-black/10">
      <div className="w-14 h-14 rounded-full bg-ink-950 text-white flex items-center justify-center mb-4">
        <Lock size={22} aria-hidden="true" />
      </div>
      <h3 className="text-xl font-bold text-ink-950 mb-2">Live sessions are part of Personal Training</h3>
      <p className="text-sm text-ink-500 max-w-sm mb-6 leading-relaxed">
        {message || 'With a Personal Training plan you can book your trainer’s open time slots and join the sessions over live video.'}
      </p>
      <Button onClick={onUpgrade}>See plans</Button>
    </div>
  )
}

export default function SchedulePage() {
  const navigate = useNavigate()
  const socket = useSocket()
  const toast = useToast()
  const confirm = useConfirm()
  const { user, subscriptionTier } = useAuth()
  const tz = user?.timezone
  const now = useNow(30000)

  const coach = user?.assignedTrainer || null
  const hasLiveSessions = subscriptionTier === 'personal_training'

  // Coach (User id) whose slots can be booked
  const [trainerUserId, setTrainerUserId] = useState(null)
  const [trainerNotice, setTrainerNotice] = useState(null)

  // Own bookings
  const [bookings, setBookings] = useState([])
  const [bookingsState, setBookingsState] = useState({ loading: true, error: null })

  // Browse modal
  const [browseOpen, setBrowseOpen] = useState(false)
  // '' = every upcoming open slot; a date narrows the list to that day.
  const [selectedDate, setSelectedDate] = useState('')
  const [slots, setSlots] = useState([])
  const [slotsState, setSlotsState] = useState({ loading: false, error: null, planRequired: null })
  const [bookingSlot, setBookingSlot] = useState(null)
  const [clientNote, setClientNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [cancelling, setCancelling] = useState(null)
  const [planRequired, setPlanRequired] = useState(null)

  // ── Assigned coach's User id ─────────────────────────────────────────────
  useEffect(() => {
    if (!coach) return undefined
    let active = true
    apiClient.get('/schedule/my-trainer-id')
      .then(({ data }) => {
        if (!active) return
        setTrainerUserId(data.trainerUserId)
        setTrainerNotice(data.trainerRole === 'wellness_coach' ? 'Your coach is a wellness coach. Live sessions are offered by personal trainers only.' : null)
      })
      .catch((err) => { if (active) setTrainerNotice(errorMessage(err)) })
    return () => { active = false }
  }, [coach])

  // ── Own bookings ─────────────────────────────────────────────────────────
  const [bookingsKey, setBookingsKey] = useState(0)
  const loadBookings = useCallback(() => setBookingsKey(k => k + 1), [])

  useEffect(() => {
    let active = true
    apiClient.get('/schedule/bookings/my')
      .then(({ data }) => {
        if (!active) return
        setBookings(data.data || [])
        setBookingsState({ loading: false, error: null })
      })
      .catch((err) => { if (active) setBookingsState({ loading: false, error: errorMessage(err) }) })
    return () => { active = false }
  }, [bookingsKey])

  const retryBookings = () => {
    setBookingsState({ loading: true, error: null })
    loadBookings()
  }

  // Live updates when the coach answers a request or cancels a slot.
  useEffect(() => {
    if (!socket) return undefined
    const onAccepted = (p) => { toast.success(p?.message || 'Your session booking was accepted.'); loadBookings() }
    const onRejected = (p) => { toast.warning(p?.reason ? `${p.message} ${p.reason}` : (p?.message || 'A booking was declined.')); loadBookings() }
    socket.on('booking_accepted', onAccepted)
    socket.on('booking_rejected', onRejected)
    return () => {
      socket.off('booking_accepted', onAccepted)
      socket.off('booking_rejected', onRejected)
    }
  }, [socket, toast, loadBookings])

  // ── Open slots for a day ─────────────────────────────────────────────────
  const [slotsKey, setSlotsKey] = useState(0)

  useEffect(() => {
    if (!browseOpen || !trainerUserId) return undefined
    let active = true
    apiClient.get('/schedule/slots', { params: { trainerId: trainerUserId, ...(selectedDate ? { date: selectedDate } : {}) } })
      .then(({ data }) => {
        if (!active) return
        setSlots(data.data || [])
        setSlotsState({ loading: false, error: null, planRequired: null })
      })
      .catch((err) => {
        if (!active) return
        setSlots([])
        setSlotsState({ loading: false, error: errorMessage(err), planRequired: isPlanError(err) ? errorMessage(err) : null })
      })
    return () => { active = false }
  }, [browseOpen, selectedDate, trainerUserId, slotsKey])

  const openBrowse = () => {
    setBookingSlot(null)
    setSlotsState({ loading: true, error: null, planRequired: null })
    setBrowseOpen(true)
  }

  const changeDate = (value) => {
    setBookingSlot(null)
    setSlotsState({ loading: true, error: null, planRequired: null })
    setSelectedDate(value)
  }

  // ── Request a booking ────────────────────────────────────────────────────
  const handleBookSlot = async () => {
    if (!bookingSlot) return
    setSubmitting(true)
    try {
      const { data } = await apiClient.post('/schedule/bookings', {
        slotId: bookingSlot._id,
        ...(clientNote.trim() ? { clientNote: clientNote.trim() } : {})
      })
      toast.success(data.message || 'Booking requested. Your coach will confirm it.')
      setBookingSlot(null)
      setClientNote('')
      setBrowseOpen(false)
      loadBookings()
    } catch (err) {
      if (isPlanError(err)) {
        setBrowseOpen(false)
        setPlanRequired(errorMessage(err))
      } else {
        toast.error(errorMessage(err))
        if (err.status === 409 || err.status === 404) {
          setBookingSlot(null)
          setSlotsKey(k => k + 1)
        }
      }
    } finally {
      setSubmitting(false)
    }
  }

  // ── Cancel a booking ─────────────────────────────────────────────────────
  const handleCancelBooking = async (booking) => {
    const ok = await confirm({
      title: 'Cancel this session?',
      message: booking.status === 'accepted'
        ? 'Your coach has already confirmed this session. Cancelling frees your seat for someone else.'
        : 'Your request will be withdrawn.',
      confirmText: 'Cancel session',
      type: 'danger'
    })
    if (!ok) return
    setCancelling(booking._id)
    try {
      const { data } = await apiClient.patch(`/schedule/bookings/${booking._id}/cancel`)
      toast.success(data.message || 'Booking cancelled')
      loadBookings()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setCancelling(null)
    }
  }

  // ── Derived lists ────────────────────────────────────────────────────────
  const withSlot = bookings.filter(b => b.slotId?.startTime)
  const upcoming = withSlot
    .filter(b => ['pending', 'accepted'].includes(b.status) && new Date(b.slotId.endTime).getTime() >= now)
    .sort((a, b) => new Date(a.slotId.startTime) - new Date(b.slotId.startTime))
  const bookedSlotIds = new Set(upcoming.map(b => String(b.slotId._id)))
  const past = withSlot
    .filter(b => !upcoming.includes(b))
    .sort((a, b) => new Date(b.slotId.startTime) - new Date(a.slotId.startTime))
    .slice(0, 10)

  const today = todayIn(tz)
  const MAX_UPCOMING = 3 // matches the API's limit
  const atLimit = upcoming.length >= MAX_UPCOMING
  const canBrowse = hasLiveSessions && Boolean(trainerUserId) && !trainerNotice && !atLimit
  const showUpgrade = !hasLiveSessions || planRequired

  const renderBooking = (booking, isUpcoming) => {
    const slot = booking.slotId
    const phase = sessionPhase(slot.startTime, slot.endTime, now)
    const started = new Date(slot.startTime).getTime() <= now
    return (
      <li key={booking._id} className="glass-l1 p-4 rounded-tile flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-control bg-black/5 flex flex-col items-center justify-center shrink-0 border border-black/10" aria-hidden="true">
            <span className="text-xs uppercase font-bold text-ink-500">{formatMonthShort(slot.startTime, tz)}</span>
            <span className="text-lg font-black text-ink-950 leading-none">{formatDayOfMonth(slot.startTime, tz)}</span>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink-950 tabular-nums">
              {formatTime(slot.startTime, tz)} – {formatTime(slot.endTime, tz)}
            </p>
            <p className="text-xs text-ink-500 font-medium">
              {formatDay(slot.startTime, tz)}{booking.trainerId?.name ? ` · with ${booking.trainerId.name}` : ''}
            </p>
            {booking.clientNote && <p className="text-xs text-ink-500 mt-1">Your note: {booking.clientNote}</p>}
            {booking.status === 'rejected' && booking.rejectionReason && (
              <p className="text-xs text-status-danger mt-1">Coach&rsquo;s reason: {booking.rejectionReason}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 self-end sm:self-center flex-wrap justify-end">
          <StatusPill
            status={!isUpcoming && booking.status === 'pending' ? 'expired' : booking.status}
            text={(isUpcoming ? UPCOMING_LABEL : PAST_LABEL)[booking.status] || booking.status}
          />

          {isUpcoming && booking.status === 'accepted' && (
            phase === 'open' ? (
              <Button size="sm" onClick={() => navigate(`/dashboard/video/${slot._id}`)}>
                <Video size={13} className="mr-1.5" aria-hidden="true" /> Join session
              </Button>
            ) : (
              <span className="text-xs font-semibold text-ink-500 bg-black/5 px-2.5 py-1 rounded-pill">
                Room opens in {countdown(new Date(slot.startTime).getTime() - JOIN_EARLY_MINUTES * 60000, now)}
              </span>
            )
          )}

          {isUpcoming && booking.status === 'pending' && (
            <span className="text-xs font-semibold text-ink-500">Waiting for your coach</span>
          )}

          {isUpcoming && !started && (
            <Button variant="secondary" size="sm" onClick={() => handleCancelBooking(booking)} loading={cancelling === booking._id}>
              Cancel
            </Button>
          )}
        </div>
      </li>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20 pt-2 min-h-[500px]">
      <PageHeader
        eyebrow="LIVE SESSIONS"
        title="Training Schedule"
        callout={`Book live video sessions with your trainer. Times are shown in ${tz || 'your time zone'}.`}
        action={hasLiveSessions && !planRequired ? (
          <Button onClick={openBrowse} disabled={!canBrowse} title={!canBrowse ? (atLimit ? 'You already have 3 upcoming sessions' : trainerNotice || 'You need a trainer to book sessions') : undefined}>
            Browse open slots
          </Button>
        ) : null}
      />

      {showUpgrade && <UpgradePanel onUpgrade={() => navigate('/plans')} message={planRequired} />}

      {hasLiveSessions && !coach && (
        <div className="glass-l1 rounded-panel">
          <EmptyState
            icon={UserCheck}
            title="You don't have a trainer yet"
            description="Choose a personal trainer and buy a Personal Training plan with them to book live sessions."
            actionLabel="Browse personal trainers"
            onAction={() => navigate('/trainers?type=trainer')}
          />
        </div>
      )}

      {coach && trainerNotice && (
        <div role="status" className="glass-l1 p-5 rounded-tile flex items-start gap-3.5 border border-black/10">
          <AlertCircle size={18} className="text-ink-950 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-sm text-ink-700">{trainerNotice}</p>
        </div>
      )}

      {/* ── My bookings ── */}
      <section className="glass-l2 rounded-panel p-6 space-y-4" aria-labelledby="upcoming-heading">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <h2 id="upcoming-heading" className="text-sm font-bold text-ink-950 uppercase tracking-wider">Upcoming sessions</h2>
          {!bookingsState.loading && !bookingsState.error && (
            <span className="text-xs font-semibold text-ink-500 tabular-nums">
              {atLimit ? 'Limit reached: 3 upcoming sessions. Cancel one or wait for a session to finish to book another.' : `${upcoming.length} of ${MAX_UPCOMING} allowed`}
            </span>
          )}
        </div>

        {bookingsState.loading ? (
          <div className="space-y-3"><SkeletonCard lines={2} /><SkeletonCard lines={2} /></div>
        ) : bookingsState.error ? (
          <EmptyState icon={AlertCircle} title="Your bookings could not be loaded" description={bookingsState.error} actionLabel="Retry" onAction={retryBookings} />
        ) : upcoming.length === 0 ? (
          <EmptyState
            icon={CalendarIcon}
            title="No upcoming sessions"
            description={canBrowse ? 'Pick one of your trainer’s open slots. Your trainer confirms each request.' : 'Booked sessions will appear here.'}
            actionLabel={canBrowse ? 'Browse open slots' : undefined}
            onAction={canBrowse ? openBrowse : undefined}
          />
        ) : (
          <ul className="space-y-3">{upcoming.map(b => renderBooking(b, true))}</ul>
        )}
      </section>

      {past.length > 0 && (
        <section className="glass-l1 rounded-panel p-6 space-y-4" aria-labelledby="past-heading">
          <h2 id="past-heading" className="text-sm font-bold text-ink-950 uppercase tracking-wider border-b border-line pb-3">Past and declined</h2>
          <ul className="space-y-3">{past.map(b => renderBooking(b, false))}</ul>
        </section>
      )}

      {/* ── Browse Slots Modal ── */}
      <Modal
        isOpen={browseOpen}
        onClose={() => { setBrowseOpen(false); setBookingSlot(null) }}
        title="Open slots"
        subtitle={`Times in ${tz || 'your time zone'}`}
      >
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="slot-date" className="eyebrow block text-ink-700">Filter by date (optional)</label>
              {selectedDate && (
                <button type="button" onClick={() => changeDate('')} className="text-xs font-bold underline text-ink-950 cursor-pointer">
                  Show all upcoming
                </button>
              )}
            </div>
            <input
              id="slot-date"
              type="date"
              value={selectedDate}
              min={today}
              max={addDays(today, MAX_DAYS_AHEAD)}
              onChange={(e) => changeDate(e.target.value)}
              className="w-full h-11 px-3 rounded-control text-sm font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
            />
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto pt-2" aria-live="polite">
            {slotsState.loading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-ink-500">
                <Loader2 size={16} className="animate-spin text-ink-950" aria-hidden="true" />
                <span>Loading open slots…</span>
              </div>
            ) : slotsState.planRequired ? (
              <div className="text-center py-6 space-y-3">
                <p className="text-sm text-ink-700">{slotsState.planRequired}</p>
                <Button size="sm" onClick={() => navigate('/plans')}>See plans</Button>
              </div>
            ) : slotsState.error ? (
              <div className="text-center py-6 space-y-3">
                <p className="text-sm text-ink-700">{slotsState.error}</p>
                <Button size="sm" variant="secondary" onClick={() => { setSlotsState({ loading: true, error: null, planRequired: null }); setSlotsKey(k => k + 1) }}>Retry</Button>
              </div>
            ) : slots.length === 0 ? (
              <p className="text-center text-sm text-ink-500 py-6">
                {selectedDate ? 'No open slots on this day. Try another date, or show all upcoming.' : 'Your coach has no open slots right now. Message them to ask for a time.'}
              </p>
            ) : (
              <div role="radiogroup" aria-label="Open slots" className="space-y-2">
                {slots.map((slot) => {
                  const alreadyBooked = bookedSlotIds.has(String(slot._id))
                  const isSelected = bookingSlot?._id === slot._id
                  const seatsLeft = Math.max(0, (slot.capacity || 1) - (slot.bookedCount || 0))
                  return (
                    <button
                      key={slot._id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      aria-disabled={alreadyBooked || undefined}
                      onClick={() => !alreadyBooked && setBookingSlot(slot)}
                      className={`w-full p-3.5 rounded-tile flex items-center justify-between text-left transition-all border ${
                        alreadyBooked
                          ? 'bg-black/5 border-black/10 text-ink-700 cursor-not-allowed'
                          : isSelected ? 'bg-ink-950 text-white border-ink-950' : 'bg-white/80 border-black/10 text-ink-950 hover:bg-white'
                      }`}
                    >
                      <span>
                        <span className="block text-sm font-bold tabular-nums">
                          {selectedDate ? '' : `${formatDay(slot.startTime, tz)} · `}{formatTime(slot.startTime, tz)} – {formatTime(slot.endTime, tz)}
                        </span>
                        <span className={`block text-xs mt-0.5 ${isSelected ? 'text-white/70' : 'text-ink-500'}`}>
                          {slot.capacity > 1 ? `Small group, up to ${slot.capacity} people · ${seatsLeft} ${seatsLeft === 1 ? 'seat' : 'seats'} left` : '1-on-1 session'}
                        </span>
                      </span>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-pill ${isSelected ? 'bg-white/20 text-white' : 'bg-black/5 text-ink-700'}`}>
                        {alreadyBooked ? 'Booked' : isSelected ? 'Selected' : 'Select'}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {bookingSlot && (
            <div className="pt-3 border-t border-line space-y-3">
              <div>
                <label htmlFor="client-note" className="eyebrow block mb-1 text-ink-700">Note for your coach (optional)</label>
                <input
                  id="client-note"
                  type="text"
                  maxLength={500}
                  placeholder="What would you like to work on?"
                  value={clientNote}
                  onChange={(e) => setClientNote(e.target.value)}
                  className="w-full h-10 px-3 rounded-control text-sm font-medium bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Button variant="secondary" size="sm" onClick={() => setBookingSlot(null)}>Back</Button>
                <Button size="sm" loading={submitting} onClick={handleBookSlot}>Request this slot</Button>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  )
}

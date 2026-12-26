import { useState, useEffect, useCallback, useRef } from 'react'
import { CalendarDays, Plus, ChevronDown, ChevronUp, Trash2, Video, Inbox } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import Avatar from '../../../shared/components/Avatar'
import EmptyState from '../../../shared/components/EmptyState'
import { SkeletonCard } from '../../../shared/components/Skeleton'
import { Input, Select, Textarea } from '../../../shared/components/Input'
import { PageHeader, StatusPill } from '../../../shared/components/EditorialPrimitives'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { useAuth } from '../../../shared/context/AuthContext'
import { useToast } from '../../../shared/context/ToastContext'
import { useSocket } from '../../../shared/context/SocketContext'
import LoadError from '../components/LoadError'
import { formatInZone, sessionJoinState, todayISO, addDaysISO, browserTimeZone } from '../utils/coach'

const MAX_DAYS_AHEAD = 60 // the API accepts slot dates from today to 60 days ahead
const MAX_RANGE_DAYS = 14 // how many days one "set availability" may cover here
const MAX_HOURS = 14

const hourLabel = (h) => (h === 0 || h === 24 ? '12:00 AM' : h < 12 ? `${h}:00 AM` : h === 12 ? '12:00 PM' : `${h - 12}:00 PM`)
const START_HOURS = Array.from({ length: 24 }, (_, i) => i)
const END_HOURS = Array.from({ length: 24 }, (_, i) => i + 1)

const slotDay = (slot) => formatInZone(slot.startTime, slot.timezone, { weekday: 'short', month: 'short', day: 'numeric' })
const slotTime = (iso, tz) => formatInZone(iso, tz, { hour: 'numeric', minute: '2-digit' })

export default function TrainerSchedulePage() {
  const { user } = useAuth()

  // Live sessions belong to the Personal Training plan, which only trainers sell.
  if (user?.role !== 'trainer') {
    return (
      <div className="space-y-6 max-w-5xl mx-auto pb-20 pt-2">
        <PageHeader eyebrow="SCHEDULE" title="Schedule & Bookings" />
        <EmptyState
          icon={CalendarDays}
          title="Live sessions are not part of your plan"
          description="Wellness coaches sell the Wellness plan, which has coach chat and plans but no live video sessions, so there is no schedule to manage."
          actionLabel="Back to dashboard"
          actionHref="/trainer/dashboard"
        />
      </div>
    )
  }
  return <ScheduleManager defaultTimeZone={user?.timezone || browserTimeZone() || 'Asia/Kolkata'} />
}

function ScheduleManager({ defaultTimeZone }) {
  const navigate = useNavigate()
  const toast = useToast()
  const socket = useSocket()

  const [slots, setSlots] = useState([])
  const [loadingSlots, setLoadingSlots] = useState(true)
  const [slotsError, setSlotsError] = useState(null)
  const [requests, setRequests] = useState([])
  const [requestsError, setRequestsError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [expandedSlot, setExpandedSlot] = useState(null)
  const [bookingsMap, setBookingsMap] = useState({})
  const [bookingsError, setBookingsError] = useState({})
  const [respondingId, setRespondingId] = useState(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({ fromDate: todayISO(), toDate: todayISO(), workStart: 17, workEnd: 21, capacity: 1 })
  const [formError, setFormError] = useState('')
  const [creating, setCreating] = useState(false)

  const [rejecting, setRejecting] = useState(null) // { bookingId, slotId, clientName }
  const [rejectReason, setRejectReason] = useState('')
  const [rejectError, setRejectError] = useState('')

  const [cancelling, setCancelling] = useState(null) // slot
  const [cancelReason, setCancelReason] = useState('')
  const [cancelBusy, setCancelBusy] = useState(false)

  const reload = useCallback(() => setReloadKey(k => k + 1), [])
  // toast is a new object on every render; socket handlers read the latest one through a ref.
  const toastRef = useRef(toast)
  useEffect(() => { toastRef.current = toast })

  useEffect(() => {
    let alive = true
    const run = async () => {
      const [slotsRes, reqRes] = await Promise.allSettled([
        apiClient.get('/schedule/slots/my'),
        apiClient.get('/schedule/bookings/incoming', { params: { status: 'pending' } })
      ])
      if (!alive) return
      if (slotsRes.status === 'fulfilled') {
        setSlots(slotsRes.value.data.data || [])
        setSlotsError(null)
      } else {
        setSlotsError(slotsRes.reason)
      }
      if (reqRes.status === 'fulfilled') {
        setRequests((reqRes.value.data.data || []).filter(b => b.slotId))
        setRequestsError(null)
      } else {
        setRequestsError(reqRes.reason)
      }
      setBookingsMap({}) // re-fetch per-slot lists on demand
      setLoadingSlots(false)
    }
    run()
    return () => { alive = false }
  }, [reloadKey])

  // A client requested or cancelled a booking: refresh the lists.
  useEffect(() => {
    if (!socket) return
    const onRequested = (payload) => {
      toastRef.current?.info(payload?.clientName ? `${payload.clientName} requested a session` : 'New booking request')
      reload()
    }
    const onCancelled = () => {
      toastRef.current?.info('A client cancelled a booking')
      reload()
    }
    socket.on('booking_requested', onRequested)
    socket.on('booking_cancelled', onCancelled)
    return () => {
      socket.off('booking_requested', onRequested)
      socket.off('booking_cancelled', onCancelled)
    }
  }, [socket, reload])

  // Expanded slot: load its bookings when missing (cleared on every reload).
  useEffect(() => {
    if (!expandedSlot || bookingsMap[expandedSlot]) return
    let alive = true
    const run = async () => {
      try {
        const { data } = await apiClient.get(`/schedule/bookings/slot/${expandedSlot}`)
        if (!alive) return
        setBookingsMap(prev => ({ ...prev, [expandedSlot]: data.data || [] }))
        setBookingsError(prev => ({ ...prev, [expandedSlot]: null }))
      } catch (err) {
        if (alive) setBookingsError(prev => ({ ...prev, [expandedSlot]: err }))
      }
    }
    run()
    return () => { alive = false }
  }, [expandedSlot, bookingsMap])

  const retry = () => {
    setLoadingSlots(true)
    setSlotsError(null)
    reload()
  }

  const retryBookings = (slotId) => {
    setBookingsError(prev => ({ ...prev, [slotId]: null }))
    setBookingsMap(prev => {
      const next = { ...prev }
      delete next[slotId]
      return next
    })
  }

  // ── Create slots ──
  const openCreate = () => {
    setForm(f => ({ ...f, fromDate: todayISO(), toDate: todayISO() }))
    setFormError('')
    setModalOpen(true)
  }

  const handleCreateSlots = async (e) => {
    e.preventDefault()
    const start = Number(form.workStart)
    const end = Number(form.workEnd)
    const today = todayISO()
    if (end <= start) return setFormError('The end hour must be after the start hour.')
    if (end - start > MAX_HOURS) return setFormError(`Add at most ${MAX_HOURS} hours at a time.`)
    if (form.fromDate < today) return setFormError('Choose today or a later date.')
    if (form.toDate < form.fromDate) return setFormError('The last day must be on or after the first day.')
    if (form.toDate > addDaysISO(today, MAX_DAYS_AHEAD)) return setFormError(`You can add slots up to ${MAX_DAYS_AHEAD} days ahead.`)

    const dates = []
    for (let d = form.fromDate; d <= form.toDate; d = addDaysISO(d, 1)) dates.push(d)
    if (dates.length > MAX_RANGE_DAYS) return setFormError(`Choose at most ${MAX_RANGE_DAYS} days at a time.`)

    setFormError('')
    setCreating(true)
    let added = 0
    const failures = []
    for (const date of dates) {
      try {
        const { data } = await apiClient.post('/schedule/slots', {
          date, workStart: start, workEnd: end, capacity: Number(form.capacity), timezone: defaultTimeZone
        })
        added += (data.data || []).length
      } catch (err) {
        failures.push(`${date}: ${errorMessage(err)}`)
      }
    }
    setCreating(false)

    if (failures.length === dates.length) {
      setFormError(failures.join(' '))
      return
    }
    setModalOpen(false)
    if (failures.length) toast.warning(`Some days were skipped. ${failures.join(' ')}`)
    else toast.success(`Availability saved (${added} hour slot${added === 1 ? '' : 's'}).`)
    reload()
  }

  // ── Cancel slot ──
  const confirmCancelSlot = async () => {
    if (!cancelling) return
    setCancelBusy(true)
    try {
      const body = cancelReason.trim() ? { reason: cancelReason.trim() } : {}
      const { data } = await apiClient.patch(`/schedule/slots/${cancelling._id}/cancel`, body)
      toast.success(data.affectedBookings ? `Slot cancelled. ${data.affectedBookings} client(s) were told.` : 'Slot cancelled.')
      setCancelling(null)
      reload()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setCancelBusy(false)
    }
  }

  // ── Respond to a booking ──
  const respond = async (bookingId, body) => {
    setRespondingId(bookingId)
    try {
      await apiClient.patch(`/schedule/bookings/${bookingId}/respond`, body)
      toast.success(body.action === 'accept' ? 'Booking accepted' : 'Booking declined')
      reload()
      return true
    } catch (err) {
      if (err?.status === 409) reload() // already answered elsewhere: show the current state
      toast.error(errorMessage(err))
      return false
    } finally {
      setRespondingId(null)
    }
  }

  const openReject = (booking, slotId) => {
    setRejecting({ bookingId: booking._id, slotId, clientName: booking.clientId?.name || 'this client' })
    setRejectReason('')
    setRejectError('')
  }

  const confirmReject = async () => {
    const reason = rejectReason.trim()
    if (reason.length < 3 || reason.length > 300) {
      setRejectError('Tell the client why, in 3 to 300 characters.')
      return
    }
    const ok = await respond(rejecting.bookingId, { action: 'reject', rejectionReason: reason })
    if (ok) setRejecting(null)
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-20 pt-2">
      <PageHeader
        eyebrow="SCHEDULE"
        title="Schedule & Bookings"
        callout="Open one-hour slots for live sessions and answer booking requests"
        action={
          <Button size="sm" onClick={openCreate}>
            <Plus size={15} className="mr-1.5" aria-hidden="true" /> Set Availability
          </Button>
        }
      />

      {/* Pending requests across all slots */}
      {!loadingSlots && (requestsError ? (
        <p className="text-sm text-status-danger">{errorMessage(requestsError)}</p>
      ) : requests.length > 0 && (
        <section className="glass-l2 rounded-panel p-5 space-y-3" aria-labelledby="pending-heading">
          <h2 id="pending-heading" className="text-sm font-bold text-ink-950 uppercase tracking-wider flex items-center gap-2">
            <Inbox size={15} aria-hidden="true" /> Requests waiting for you ({requests.length})
          </h2>
          {requests.map((b) => (
            <div key={b._id} className="space-y-1">
              <p className="text-xs font-semibold text-ink-500">
                {slotDay(b.slotId)} · {slotTime(b.slotId.startTime, b.slotId.timezone)} to {slotTime(b.slotId.endTime, b.slotId.timezone)}
              </p>
              <BookingRow booking={b} slotId={b.slotId._id} respond={respond} openReject={openReject} respondingId={respondingId} />
            </div>
          ))}
        </section>
      ))}

      {loadingSlots ? (
        <div className="space-y-3">
          <SkeletonCard lines={1} />
          <SkeletonCard lines={1} />
          <SkeletonCard lines={1} />
        </div>
      ) : slotsError ? (
        <LoadError error={slotsError} onRetry={retry} title="Could not load your slots" />
      ) : slots.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No upcoming slots"
          description="Open some hours so your Personal Training clients can book live sessions."
          actionLabel="Set Availability"
          onAction={openCreate}
        />
      ) : (
        <ul className="space-y-3">
          {slots.map((slot) => {
            const isExpanded = expandedSlot === slot._id
            const slotBookings = bookingsMap[slot._id]
            const join = sessionJoinState(slot.startTime, slot.endTime)
            const hasClients = (slot.acceptedCount || 0) > 0
            return (
              <li key={slot._id} className="glass-l2 rounded-panel overflow-hidden">
                <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-ink-950">{slotDay(slot)}</span>
                      <span className="text-sm font-bold text-ink-950 tabular-nums">
                        {slotTime(slot.startTime, slot.timezone)} – {slotTime(slot.endTime, slot.timezone)}
                      </span>
                      <StatusPill variant={slot.status === 'open' ? 'success' : 'neutral'} text={slot.status} />
                    </div>
                    <p className="text-xs text-ink-500 mt-0.5">
                      {slot.bookedCount || 0} of {slot.capacity} seats taken
                      {slot.pendingCount ? ` · ${slot.pendingCount} waiting for you` : ''}
                      {slot.timezone ? ` · ${slot.timezone}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {hasClients && (
                      <Button
                        size="xs"
                        variant={join.canJoin ? 'primary' : 'secondary'}
                        disabled={!join.canJoin}
                        onClick={() => navigate(`/trainer/video/${slot._id}`)}
                      >
                        <Video size={13} className="mr-1" aria-hidden="true" /> {join.label}
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedSlot(isExpanded ? null : slot._id)}
                      aria-expanded={isExpanded}
                      className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
                    >
                      <span>Bookings</span>
                      {slot.pendingCount > 0 && <span className="w-2 h-2 rounded-full bg-status-danger inline-block" aria-label="has pending requests" />}
                      {isExpanded ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setCancelling(slot); setCancelReason('') }}
                      className="text-ink-500 hover:text-status-danger p-2"
                      aria-label={`Cancel the ${slotTime(slot.startTime, slot.timezone)} slot on ${slotDay(slot)}`}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-line bg-black/[0.02] p-5 space-y-3">
                    <span className="eyebrow text-ink-500">Bookings for this slot</span>
                    {bookingsError[slot._id] ? (
                      <div className="flex items-center gap-3">
                        <p className="text-sm text-status-danger">{errorMessage(bookingsError[slot._id])}</p>
                        <Button size="xs" variant="secondary" onClick={() => retryBookings(slot._id)}>Retry</Button>
                      </div>
                    ) : !slotBookings ? (
                      <p className="text-xs text-ink-500 py-2">Loading bookings…</p>
                    ) : slotBookings.length === 0 ? (
                      <p className="text-xs text-ink-500 py-2">No bookings for this slot yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {slotBookings.map((b) => <BookingRow key={b._id} booking={b} slotId={slot._id} respond={respond} openReject={openReject} respondingId={respondingId} />)}
                      </div>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {/* Set availability */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Set Availability">
        <form onSubmit={handleCreateSlots} className="space-y-4">
          <p className="text-xs text-ink-500">
            Creates one-hour slots in {defaultTimeZone}. Hours that have already passed are skipped, and hours you already opened are kept as they are.
          </p>
          {formError && (
            <div role="alert" className="p-3 bg-red-50 text-status-danger border border-red-200 rounded-tile text-xs font-semibold">{formError}</div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="First day"
              type="date"
              required
              min={todayISO()}
              max={addDaysISO(todayISO(), MAX_DAYS_AHEAD)}
              value={form.fromDate}
              onChange={(e) => setForm(f => ({ ...f, fromDate: e.target.value, toDate: f.toDate < e.target.value ? e.target.value : f.toDate }))}
            />
            <Input
              label="Last day"
              type="date"
              required
              min={form.fromDate}
              max={addDaysISO(todayISO(), MAX_DAYS_AHEAD)}
              value={form.toDate}
              onChange={(e) => setForm(f => ({ ...f, toDate: e.target.value }))}
              helperText={`Up to ${MAX_RANGE_DAYS} days`}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="From" value={form.workStart} onChange={(e) => setForm(f => ({ ...f, workStart: Number(e.target.value) }))}>
              {START_HOURS.map(h => <option key={h} value={h}>{hourLabel(h)}</option>)}
            </Select>
            <Select label="Until" value={form.workEnd} onChange={(e) => setForm(f => ({ ...f, workEnd: Number(e.target.value) }))}>
              {END_HOURS.map(h => <option key={h} value={h}>{hourLabel(h)}</option>)}
            </Select>
          </div>
          <Select
            label="Clients per slot"
            value={form.capacity}
            onChange={(e) => setForm(f => ({ ...f, capacity: Number(e.target.value) }))}
            helperText="1 to 3 clients can share a live session"
          >
            {[1, 2, 3].map(n => <option key={n} value={n}>{n}</option>)}
          </Select>
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-line">
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" loading={creating} disabled={creating}>Create Slots</Button>
          </div>
        </form>
      </Modal>

      {/* Decline booking */}
      <Modal isOpen={!!rejecting} onClose={() => setRejecting(null)} title="Decline Booking">
        <div className="space-y-4">
          <p className="text-xs text-ink-500">
            {rejecting?.clientName} will see this reason. Their seat is freed for someone else.
          </p>
          <Textarea
            label="Reason"
            required
            rows={3}
            maxLength={300}
            value={rejectReason}
            error={rejectError || undefined}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. I have a conflict at this time, please book tomorrow's slot"
          />
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button size="sm" onClick={confirmReject} loading={respondingId === rejecting?.bookingId} disabled={respondingId === rejecting?.bookingId}>
              Decline Booking
            </Button>
          </div>
        </div>
      </Modal>

      {/* Cancel slot */}
      <Modal isOpen={!!cancelling} onClose={() => setCancelling(null)} title="Cancel Slot">
        <div className="space-y-4">
          <p className="text-xs text-ink-500 leading-relaxed">
            {cancelling ? `${slotDay(cancelling)}, ${slotTime(cancelling.startTime, cancelling.timezone)}. ` : ''}
            Pending and accepted bookings on this slot are declined and those clients are notified.
          </p>
          <Input
            label="Reason for clients (optional)"
            maxLength={300}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="e.g. I am unwell today"
          />
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setCancelling(null)}>Keep Slot</Button>
            <Button variant="danger" size="sm" onClick={confirmCancelSlot} loading={cancelBusy} disabled={cancelBusy}>Cancel Slot</Button>
          </div>
        </div>
      </Modal>

      <p className="text-xs text-ink-500">
        Session rooms open 10 minutes before the start time. Only your clients on the Personal Training plan can book.
      </p>
    </div>
  )
}

function BookingRow({ booking, slotId, respond, openReject, respondingId }) {
  return (
    <div className="glass-tile p-3.5 rounded-tile flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <Avatar src={booking.clientId?.avatar} name={booking.clientId?.name || 'Client'} size="sm" />
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink-950">{booking.clientId?.name || 'Client'}</p>
          {booking.clientNote && <p className="text-xs text-ink-700 italic mt-0.5">“{booking.clientNote}”</p>}
          {booking.status === 'rejected' && booking.rejectionReason && (
            <p className="text-xs text-ink-500 mt-0.5">Reason: {booking.rejectionReason}</p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <StatusPill status={booking.status} />
        {booking.status === 'pending' && (
          <>
            <Button size="xs" onClick={() => respond(booking._id, { action: 'accept' })} disabled={respondingId === booking._id}>
              Accept
            </Button>
            <Button size="xs" variant="secondary" onClick={() => openReject(booking, slotId)} disabled={respondingId === booking._id}>
              Decline
            </Button>
          </>
        )}
      </div>
    </div>
  )
}

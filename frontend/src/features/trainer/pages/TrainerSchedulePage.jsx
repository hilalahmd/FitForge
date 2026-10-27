import { useState, useEffect, useCallback } from 'react'
import {
  CalendarDays, Plus, Clock, Users, CheckCircle2,
  XCircle, ChevronDown, ChevronUp, Loader2, Trash2,
  AlertCircle, UserCheck, Video
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import Modal from '../../../shared/components/Modal'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'
import EmptyState from '../../../shared/components/EmptyState'

const formatTime = (isoString) =>
  new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })

const formatDate = (isoString) =>
  new Date(isoString).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })

const getJoinStatus = (startTime) => {
  const now   = new Date()
  const start = new Date(startTime)
  const diffMin = (start - now) / 60000

  if (diffMin <= 15 && diffMin > -60) return { canJoin: true,  label: 'Join Call' }
  if (diffMin > 15)                   return { canJoin: false, label: `Starts in ${Math.ceil(diffMin)}m` }
  return                                     { canJoin: false, label: 'Session Ended' }
}

const statusStyles = {
  open:      'bg-emerald-50 text-[#067647] border border-success/20',
  full:      'bg-black/5 text-ink-700 border border-black/10',
  cancelled: 'bg-red-50 text-[#B42318] border border-danger/20',
}

const bookingStatusStyles = {
  pending:   'bg-amber-50 text-[#93370D] border border-amber-500/20',
  accepted:  'bg-emerald-50 text-[#067647] border border-success/20',
  rejected:  'bg-red-50 text-[#B42318] border border-danger/20',
  cancelled: 'bg-black/5 text-ink-500 border border-black/10',
}

export default function TrainerSchedulePage() {
  const [slots, setSlots]             = useState([])
  const [loadingSlots, setLoadingSlots] = useState(true)
  const [modalOpen, setModalOpen]     = useState(false)
  const [toastMsg, setToastMsg]       = useState(null)
  const [expandedSlot, setExpandedSlot] = useState(null)
  const [bookingsMap, setBookingsMap] = useState({})
  const [loadingBookings, setLoadingBookings] = useState({})
  const [respondingId, setRespondingId] = useState(null)

  // Rejection modal state (clean replace for window.prompt)
  const [rejectModalOpen, setRejectModalOpen] = useState(false)
  const [rejectBookingId, setRejectBookingId] = useState(null)
  const [rejectSlotId, setRejectSlotId] = useState(null)
  const [rejectReason, setRejectReason] = useState('')

  // Delete slot confirmation modal state (clean replace for window.confirm)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [slotToDelete, setSlotToDelete] = useState(null)

  const [form, setForm] = useState({
    date: new Date().toISOString().split('T')[0],
    workStart: 17,
    workEnd: 21,
    capacity: 2
  })
  const [creating, setCreating] = useState(false)
  const navigate = useNavigate()

  const fetchSlots = useCallback(async () => {
    try {
      setLoadingSlots(true)
      const res = await fetch(`${API}/schedule/slots/my`, { credentials: 'include' })
      const data = await res.json()
      if (data.success) setSlots(data.data || [])
    } catch (err) {
      setToastMsg('Failed to load slots. Please try again.')
    } finally {
      setLoadingSlots(false)
    }
  }, [])

  useEffect(() => { fetchSlots() }, [fetchSlots])

  const fetchSlotBookings = async (slotId) => {
    if (bookingsMap[slotId]) return
    try {
      setLoadingBookings(prev => ({ ...prev, [slotId]: true }))
      const res = await fetch(`${API}/schedule/slots/${slotId}/bookings`, { credentials: 'include' })
      const data = await res.json()
      if (data.success) {
        setBookingsMap(prev => ({ ...prev, [slotId]: data.data || [] }))
      }
    } catch (err) {
      console.error('Failed to load slot bookings', err)
    } finally {
      setLoadingBookings(prev => ({ ...prev, [slotId]: false }))
    }
  }

  const handleToggleSlot = (slotId) => {
    if (expandedSlot === slotId) {
      setExpandedSlot(null)
    } else {
      setExpandedSlot(slotId)
      fetchSlotBookings(slotId)
    }
  }

  const handleCreateSlots = async (e) => {
    e.preventDefault()
    if (Number(form.workStart) >= Number(form.workEnd)) {
      setToastMsg('End hour must be strictly after start hour.')
      return
    }

    try {
      setCreating(true)
      const res = await fetch(`${API}/schedule/slots/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          date: form.date,
          workStart: Number(form.workStart),
          workEnd: Number(form.workEnd),
          capacity: Number(form.capacity)
        })
      })
      const data = await res.json()
      if (data.success) {
        setToastMsg(`Generated ${data.count} available training slots.`)
        setModalOpen(false)
        fetchSlots()
      } else {
        setToastMsg(data.message || 'Failed to create slots')
      }
    } catch (err) {
      setToastMsg('Network error. Please try again.')
    } finally {
      setCreating(false)
    }
  }

  const handleConfirmDeleteSlot = async () => {
    if (!slotToDelete) return
    try {
      const res = await fetch(`${API}/schedule/slots/${slotToDelete}/cancel`, {
        method: 'PATCH',
        credentials: 'include'
      })
      const data = await res.json()
      if (data.success) {
        setToastMsg('Slot deleted successfully.')
        setDeleteConfirmOpen(false)
        setSlotToDelete(null)
        fetchSlots()
      } else {
        setToastMsg(data.message || 'Failed to delete slot')
      }
    } catch (err) {
      setToastMsg('Network error.')
    }
  }

  const handleRespond = async (bookingId, slotId, action, reason = '') => {
    try {
      setRespondingId(bookingId)
      const body = { action }
      if (action === 'reject' && reason) body.rejectionReason = reason

      const res = await fetch(`${API}/schedule/bookings/${bookingId}/respond`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body)
      })
      const data = await res.json()
      if (data.success) {
        setToastMsg(action === 'accept' ? 'Client request accepted.' : 'Client request declined.')
        setBookingsMap(prev => ({
          ...prev,
          [slotId]: (prev[slotId] || []).map(b =>
            b._id === bookingId ? { ...b, status: action === 'accept' ? 'accepted' : 'rejected' } : b
          )
        }))
        fetchSlots()
      } else {
        setToastMsg(data.message || 'Action failed')
      }
    } catch (err) {
      setToastMsg('Network error.')
    } finally {
      setRespondingId(null)
    }
  }

  const triggerReject = (bookingId, slotId) => {
    setRejectBookingId(bookingId)
    setRejectSlotId(slotId)
    setRejectReason('')
    setRejectModalOpen(true)
  }

  const handleConfirmReject = () => {
    if (rejectBookingId && rejectSlotId) {
      handleRespond(rejectBookingId, rejectSlotId, 'reject', rejectReason)
      setRejectModalOpen(false)
      setRejectBookingId(null)
      setRejectSlotId(null)
    }
  }

  const hourOptions = Array.from({ length: 24 }, (_, i) => {
    const label = i === 0 ? '12:00 AM' : i < 12 ? `${i}:00 AM` : i === 12 ? '12:00 PM' : `${i - 12}:00 PM`
    return { value: i, label }
  })

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-20 pt-2">
      <PageHeader
        eyebrow="CALENDAR & TIME MANAGEMENT"
        title="Schedule & Bookings"
        callout="Configure hourly availability windows and oversee appointment requests"
        action={
          <button
            onClick={() => setModalOpen(true)}
            className="btn-primary text-xs py-2.5 px-4 flex items-center gap-1.5"
          >
            <Plus size={15} /> Set Availability
          </button>
        }
      />

      {toastMsg && (
        <div className="p-4 rounded-tile bg-ink-950 text-white flex items-center justify-between text-xs font-semibold shadow-xl">
          <span>{toastMsg}</span>
          <button onClick={() => setToastMsg(null)} className="text-ink-300 hover:text-white">✕</button>
        </div>
      )}

      {loadingSlots ? (
        <div className="py-24 text-center text-xs text-ink-500 font-semibold">
          Loading availability slots...
        </div>
      ) : slots.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No availability configured"
          description="Click 'Set Availability' above to generate open training slots for clients to book."
          actionLabel="Set Availability"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="space-y-3">
          {slots.map((slot) => {
            const isExpanded = expandedSlot === slot._id
            const slotBookings = bookingsMap[slot._id] || []
            const pendingCount = slotBookings.filter(b => b.status === 'pending').length

            return (
              <div key={slot._id} className="glass-l2 rounded-panel overflow-hidden transition-all">
                <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-control bg-black/5 flex flex-col items-center justify-center shrink-0 border border-black/10">
                      <span className="text-[10px] uppercase font-bold text-ink-500">
                        {new Date(slot.date).toLocaleDateString([], { month: 'short' })}
                      </span>
                      <span className="text-base font-extrabold text-ink-950 font-display leading-none">
                        {new Date(slot.startTime).getUTCDate()}
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-ink-950 tabular-nums">
                          {formatTime(slot.startTime)} – {formatTime(slot.endTime)}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${statusStyles[slot.status] || ''}`}>
                          {slot.status}
                        </span>
                      </div>
                      <p className="text-xs text-ink-500 mt-0.5">
                        Capacity: {slot.bookedCount || 0} / {slot.capacity} athletes booked
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <button
                      onClick={() => handleToggleSlot(slot._id)}
                      className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
                    >
                      <span>Bookings ({slot.bookedCount || 0})</span>
                      {pendingCount > 0 && (
                        <span className="w-2 h-2 rounded-full bg-[#B42318] inline-block" />
                      )}
                      {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>

                    <button
                      onClick={() => {
                        setSlotToDelete(slot._id)
                        setDeleteConfirmOpen(true)
                      }}
                      className="text-ink-400 hover:text-[#B42318] p-2"
                      title="Delete slot"
                      aria-label="Delete slot"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {/* Expanded Bookings Dropdown */}
                {isExpanded && (
                  <div className="border-t border-line bg-black/[0.02] p-5 space-y-3">
                    <span className="eyebrow text-ink-500">APPOINTMENT REQUESTS</span>
                    {loadingBookings[slot._id] ? (
                      <p className="text-xs text-ink-500 py-3">Loading booking requests...</p>
                    ) : slotBookings.length === 0 ? (
                      <p className="text-xs text-ink-500 py-2">No bookings received for this window.</p>
                    ) : (
                      <div className="space-y-2">
                        {slotBookings.map((b) => (
                          <div key={b._id} className="glass-tile p-3.5 rounded-tile flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <p className="text-xs font-bold text-ink-950">{b.userId?.name || 'Athlete'}</p>
                              <p className="text-[11px] text-ink-500">{b.userId?.email}</p>
                              {b.clientNote && (
                                <p className="text-xs text-ink-700 italic mt-1">"{b.clientNote}"</p>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${bookingStatusStyles[b.status] || ''}`}>
                                {b.status}
                              </span>

                              {b.status === 'pending' && (
                                <>
                                  <button
                                    onClick={() => handleRespond(b._id, slot._id, 'accept')}
                                    disabled={respondingId === b._id}
                                    className="btn-primary text-[11px] py-1 px-3"
                                  >
                                    Accept
                                  </button>
                                  <button
                                    onClick={() => triggerReject(b._id, slot._id)}
                                    disabled={respondingId === b._id}
                                    className="btn-secondary text-[11px] py-1 px-3"
                                  >
                                    Decline
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Set Availability Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Set Working Hours"
      >
        <form onSubmit={handleCreateSlots} className="space-y-4">
          <div>
            <label className="eyebrow block mb-1 text-ink-700">Calendar Date</label>
            <input
              type="date"
              value={form.date}
              min={new Date().toISOString().split('T')[0]}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="eyebrow block mb-1 text-ink-700">Start Time</label>
              <select
                value={form.workStart}
                onChange={(e) => setForm({ ...form, workStart: e.target.value })}
                className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none"
              >
                {hourOptions.map((h) => (
                  <option key={h.value} value={h.value}>{h.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="eyebrow block mb-1 text-ink-700">End Time</label>
              <select
                value={form.workEnd}
                onChange={(e) => setForm({ ...form, workEnd: e.target.value })}
                className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none"
              >
                {hourOptions.map((h) => (
                  <option key={h.value} value={h.value}>{h.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="eyebrow block mb-1 text-ink-700">Max Athletes Per Slot</label>
            <input
              type="number"
              min={1}
              max={10}
              value={form.capacity}
              onChange={(e) => setForm({ ...form, capacity: e.target.value })}
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-line">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-secondary text-xs py-2 px-3.5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="btn-primary text-xs py-2 px-4"
            >
              {creating ? 'Generating...' : 'Generate Slots'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reject Reason Modal */}
      <Modal
        isOpen={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Decline Booking Request"
      >
        <div className="space-y-4">
          <p className="text-xs text-ink-500">
            Specify an optional message explaining why this booking cannot be accepted. The athlete will receive this note.
          </p>
          <div>
            <label className="eyebrow block mb-1 text-ink-700">Decline Reason (Optional)</label>
            <input
              type="text"
              placeholder="e.g. Schedule conflict, please book tomorrow's slot"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="w-full h-11 px-3 rounded-control text-xs font-medium bg-white border border-black/15 text-ink-950 focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setRejectModalOpen(false)}
              className="btn-secondary text-xs py-2 px-3.5"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmReject}
              className="btn-primary text-xs py-2 px-4"
            >
              Confirm Decline
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Slot Confirmation Modal */}
      <Modal
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="Remove Training Slot"
      >
        <div className="space-y-4">
          <p className="text-xs text-ink-500 leading-relaxed">
            Are you sure you want to remove this availability slot? Any pending athlete requests for this window will be cancelled.
          </p>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setDeleteConfirmOpen(false)}
              className="btn-secondary text-xs py-2 px-3.5"
            >
              Keep Slot
            </button>
            <button
              type="button"
              onClick={handleConfirmDeleteSlot}
              className="btn-primary text-xs py-2 px-4"
            >
              Confirm Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

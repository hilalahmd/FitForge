import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Check, CreditCard, Info, Calendar, RefreshCw } from 'lucide-react'
import { apiClient, errorMessage } from '../utils/api'
import { useSocket } from '../context/SocketContext'
import { safeRedirect } from '../utils/navigation'

const loadNotifications = () => apiClient.get('/notifications', { params: { limit: 30 } })

const formatWhen = (iso) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

const getIcon = (type) => {
  switch (type) {
    case 'payment': return <CreditCard size={16} className="text-[#067647]" aria-hidden="true" />
    case 'booking': return <Calendar size={16} className="text-[#0B0B0C]" aria-hidden="true" />
    default: return <Info size={16} className="text-[#55595F]" aria-hidden="true" />
  }
}

/**
 * Bell + list of the user's notifications.
 * GET /notifications -> { notifications, unreadCount }; PUT /notifications/:id/read; PUT /notifications/read-all.
 * New ones pushed over the socket (`receive_notification`) are added at the top.
 */
export default function NotificationDropdown() {
  const navigate = useNavigate()
  const socket = useSocket()
  const [isOpen, setIsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const dropdownRef = useRef(null)
  const buttonRef = useRef(null)

  const applyList = useCallback((data) => {
    setNotifications(Array.isArray(data.notifications) ? data.notifications : [])
    setUnreadCount(Number(data.unreadCount) || 0)
    setError('')
  }, [])

  const fetchNotifications = useCallback(async () => {
    try {
      const { data } = await loadNotifications()
      applyList(data)
    } catch (err) {
      setError(errorMessage(err, 'Could not load notifications.'))
    } finally {
      setLoading(false)
    }
  }, [applyList])

  // First load.
  useEffect(() => {
    let cancelled = false
    loadNotifications()
      .then(({ data }) => { if (!cancelled) applyList(data) })
      .catch((err) => { if (!cancelled) setError(errorMessage(err, 'Could not load notifications.')) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [applyList])

  // Close on outside click / Escape.
  useEffect(() => {
    if (!isOpen) return undefined
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) setIsOpen(false)
    }
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [isOpen])

  // Live notifications.
  useEffect(() => {
    if (!socket) return undefined
    const onNotification = (n) => {
      if (!n?._id) return
      setNotifications((prev) => (prev.some((x) => x._id === n._id) ? prev : [n, ...prev]))
      if (!n.isRead) setUnreadCount((c) => c + 1)
    }
    socket.on('receive_notification', onNotification)
    return () => socket.off('receive_notification', onNotification)
  }, [socket])

  const toggleOpen = () => {
    const next = !isOpen
    setIsOpen(next)
    // Most notifications are saved without a live push, so refresh when the list is opened.
    if (next) fetchNotifications()
  }

  const retry = () => {
    setLoading(true)
    fetchNotifications()
  }

  const markAllAsRead = async () => {
    try {
      await apiClient.put('/notifications/read-all')
      setUnreadCount(0)
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
    } catch (err) {
      setError(errorMessage(err, 'Could not mark notifications as read.'))
    }
  }

  const openNotification = async (n) => {
    if (!n.isRead) {
      setNotifications((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)))
      setUnreadCount((c) => Math.max(0, c - 1))
      try {
        await apiClient.put(`/notifications/${n._id}/read`)
      } catch {
        // Put the unread state back if the server did not accept it.
        setNotifications((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: false } : x)))
        setUnreadCount((c) => c + 1)
      }
    }
    const target = safeRedirect(n.link)
    if (target) {
      setIsOpen(false)
      navigate(target)
    }
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        ref={buttonRef}
        onClick={toggleOpen}
        className="relative flex items-center justify-center w-10 h-10 rounded-full text-[#2A2D31] hover:text-[#0B0B0C] hover:bg-black/5 transition-colors cursor-pointer"
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-haspopup="true"
        aria-expanded={isOpen}
      >
        <Bell size={18} aria-hidden="true" />
        {unreadCount > 0 && (
          <span aria-hidden="true" className="absolute top-1 right-1 flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[12px] leading-none font-black text-white bg-[#0B0B0C] rounded-full">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="region"
          aria-label="Notifications"
          className="fixed sm:absolute top-16 sm:top-[120%] right-4 sm:right-0 w-[calc(100vw-2rem)] sm:w-96 rounded-[24px] glass-l3 border border-white/80 shadow-[0_20px_48px_rgba(11,11,12,0.15)] z-dropdown overflow-hidden origin-top-right animate-in fade-in duration-200"
        >
          <div className="p-4 border-b border-black/10 flex justify-between items-center bg-white/40">
            <h3 className="font-bold text-sm text-[#0B0B0C] font-sans uppercase tracking-wider">
              Notifications
            </h3>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="text-[12px] text-[#0B0B0C] font-bold uppercase tracking-wider hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Check size={13} aria-hidden="true" /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[380px] overflow-y-auto" aria-live="polite">
            {loading && notifications.length === 0 ? (
              <div className="p-4 space-y-3" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex gap-3 animate-pulse">
                    <div className="w-8 h-8 rounded-full bg-black/10" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 rounded bg-black/10 w-3/4" />
                      <div className="h-2.5 rounded bg-black/5 w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error && notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#55595F] font-sans space-y-3" role="alert">
                <p>{error}</p>
                <button
                  onClick={retry}
                  className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-[#0B0B0C] hover:underline cursor-pointer"
                >
                  <RefreshCw size={12} aria-hidden="true" /> Retry
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#55595F] font-sans">
                No notifications yet.
              </div>
            ) : (
              <ul className="divide-y divide-black/5">
                {notifications.map((n) => (
                  <li key={n._id}>
                    <button
                      type="button"
                      onClick={() => openNotification(n)}
                      className={`w-full text-left p-4 transition-colors flex items-start gap-3 text-xs font-sans hover:bg-black/[0.04] cursor-pointer ${
                        n.isRead ? 'bg-transparent text-[#55595F]' : 'bg-black/[0.03] text-[#0B0B0C]'
                      }`}
                    >
                      <span className="w-8 h-8 rounded-full bg-black/5 flex items-center justify-center shrink-0 mt-0.5">
                        {getIcon(n.type)}
                      </span>
                      <span className="flex-1 min-w-0">
                        {n.title && <span className="block font-bold leading-snug">{n.title}</span>}
                        {n.message && (
                          <span className={`block leading-snug ${n.title ? 'mt-0.5' : ''} ${n.isRead ? '' : 'font-semibold'}`}>
                            {n.message}
                          </span>
                        )}
                        {n.createdAt && (
                          <span className="text-[12px] text-[#55595F] block mt-1 font-normal">
                            {formatWhen(n.createdAt)}
                          </span>
                        )}
                      </span>
                      {!n.isRead && <span className="sr-only">(unread)</span>}
                      {!n.isRead && <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[#0B0B0C] mt-2 shrink-0" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

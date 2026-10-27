import { useState, useEffect, useRef } from 'react'
import { Bell, Check, CreditCard, Info, Calendar } from 'lucide-react'
import API from '../utils/api'

export default function NotificationDropdown({ theme }) {
  const [isOpen, setIsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const dropdownRef = useRef(null)

  useEffect(() => {
    fetchNotifications()

    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const fetchNotifications = async () => {
    try {
      const res = await fetch(`${API}/notifications`, { credentials: 'include' })
      if (res.ok) {
        const data = await res.json()
        if (data.success) {
          setNotifications(data.notifications || [])
          setUnreadCount(data.unreadCount || 0)
        }
      }
    } catch (err) {
      console.error('Error fetching notifications:', err)
    }
  }

  useEffect(() => {
    fetchNotifications()

    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  const handleOpen = () => {
    setIsOpen(!isOpen)
    if (!isOpen && unreadCount > 0) {
      markAllAsRead()
    }
  }

  const markAllAsRead = async () => {
    try {
      await fetch(`${API}/notifications/read-all`, {
        method: 'PUT',
        credentials: 'include'
      })
      setUnreadCount(0)
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })))
    } catch (err) {
      console.error('Error marking notifications as read:', err)
    }
  }

  const getIcon = (type) => {
    switch (type) {
      case 'payment': return <CreditCard size={16} className="text-[#067647]" />
      case 'booking': return <Calendar size={16} className="text-[#0B0B0C]" />
      default: return <Info size={16} className="text-[#55595F]" />
    }
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={handleOpen}
        className="relative flex items-center justify-center w-10 h-10 rounded-full text-[#2A2D31] hover:text-[#0B0B0C] hover:bg-black/5 transition-colors cursor-pointer"
        aria-label="Notifications"
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex items-center justify-center min-w-[16px] h-4 px-1 text-[9px] font-black text-white bg-[#0B0B0C] rounded-full">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed sm:absolute top-16 sm:top-[120%] right-4 sm:right-0 w-[calc(100vw-2rem)] sm:w-96 rounded-[24px] glass-l3 border border-white/80 shadow-[0_20px_48px_rgba(11,11,12,0.15)] z-dropdown overflow-hidden origin-top-right animate-in fade-in duration-200">
          <div className="p-4 border-b border-black/10 flex justify-between items-center bg-white/40">
            <h3 className="font-bold text-sm text-[#0B0B0C] font-['Inter_Tight'] uppercase tracking-wider">
              Notifications
            </h3>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="text-[11px] text-[#0B0B0C] font-bold uppercase tracking-wider hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Check size={13} /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[380px] overflow-y-auto divide-y divide-black/5">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#55595F] font-['Inter_Tight']">
                No notifications right now.
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n._id || n.id}
                  className={`p-4 transition-colors flex items-start gap-3 text-xs font-['Inter_Tight'] ${
                    n.isRead ? 'bg-transparent text-[#55595F]' : 'bg-black/[0.03] text-[#0B0B0C] font-semibold'
                  }`}
                >
                  <div className="w-8 h-8 rounded-full bg-black/5 flex items-center justify-center shrink-0 mt-0.5">
                    {getIcon(n.type)}
                  </div>
                  <div className="flex-1">
                    <p className="leading-snug">{n.message || n.title}</p>
                    {n.createdAt && (
                      <span className="text-[10px] text-[#9EA3A9] block mt-1 font-normal">
                        {new Date(n.createdAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

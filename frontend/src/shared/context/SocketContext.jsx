import { createContext, useContext, useEffect, useState } from 'react'
import { useAuth } from './AuthContext'
import API from '../utils/api'

const SocketContext = createContext(null)
export const useSocket = () => useContext(SocketContext)

/**
 * Where the realtime server lives:
 * - VITE_SOCKET_URL if set (e.g. https://api.example.com for WebSocket transport);
 * - otherwise the API's origin when VITE_API_URL is absolute (local development);
 * - otherwise this site's own origin, where /socket.io is proxied to the API.
 */
const socketUrl = () => {
  if (import.meta.env.VITE_SOCKET_URL) return import.meta.env.VITE_SOCKET_URL
  if (/^https?:\/\//.test(API)) return new URL(API).origin
  return undefined
}

/** Browser notifications are shown only if the user turned them on in Settings and allowed them. */
const canNotify = (user) =>
  Boolean(user?.notificationPrefs?.push) && typeof Notification !== 'undefined' && Notification.permission === 'granted'

/** Asks the browser for permission. Call this only from a user action (the Settings toggle). */
export const requestNotificationPermission = async () => {
  if (typeof Notification === 'undefined') return 'unsupported'
  if (Notification.permission !== 'default') return Notification.permission
  return Notification.requestPermission()
}

const notify = (title, body, path) => {
  if (document.hasFocus()) return
  const n = new Notification(title, { body: body.length > 100 ? `${body.slice(0, 100)}…` : body, icon: '/favicon.svg', tag: path || title })
  n.onclick = () => { window.focus(); if (path) window.location.assign(path); n.close() }
  setTimeout(() => n.close(), 6000)
}

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null)
  const { user } = useAuth()
  const userId = user?._id
  const role = user?.role

  // The server identifies the user from the session cookie; reconnect only when the account changes.
  // The client library is fetched here, so visitors who are not signed in never download it.
  useEffect(() => {
    if (!userId || role === 'manager') return undefined
    let s = null
    let cancelled = false
    import('socket.io-client')
      .then(({ io }) => {
        if (cancelled) return
        s = io(socketUrl(), { withCredentials: true, transports: ['polling', 'websocket'] })
        setSocket(s)
      })
      .catch(() => { /* offline or a stale deploy: the app works without live updates */ })
    return () => {
      cancelled = true
      s?.disconnect()
      setSocket(null)
    }
  }, [userId, role])

  // Optional browser notifications (off by default).
  useEffect(() => {
    if (!socket || !canNotify(user)) return undefined
    const isCoach = user.role === 'trainer' || user.role === 'wellness_coach'
    const onMessage = (m) => {
      if (user.notificationPrefs?.messages === false) return
      notify(m.senderName || 'New message', m.text || 'Sent you a message', `${isCoach ? '/trainer/chat' : '/dashboard/chat'}/${m.senderId}`)
    }
    const onAccepted = (b) => user.notificationPrefs?.sessionReminders !== false && notify('Session confirmed', b.message || 'Your coach accepted your booking.', '/dashboard/schedule')
    const onRejected = (b) => user.notificationPrefs?.sessionReminders !== false && notify('Booking declined', b.reason || b.message || 'Your coach declined the booking.', '/dashboard/schedule')
    const onRequested = (b) => notify('New booking request', `${b.clientName || 'A client'} asked for a session.`, '/trainer/schedule')
    socket.on('receive_message', onMessage)
    socket.on('booking_accepted', onAccepted)
    socket.on('booking_rejected', onRejected)
    socket.on('booking_requested', onRequested)
    return () => {
      socket.off('receive_message', onMessage)
      socket.off('booking_accepted', onAccepted)
      socket.off('booking_rejected', onRejected)
      socket.off('booking_requested', onRequested)
    }
  }, [socket, user])

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>
}

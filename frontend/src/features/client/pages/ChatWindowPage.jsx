import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import { ArrowLeft, MessageCircle, Lock, Send, CheckCheck, Check, X, AlertCircle, Loader2, PhoneOff } from 'lucide-react'
import { motion } from 'framer-motion'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../../shared/context/AuthContext'
import { useSocket } from '../../../shared/context/SocketContext'
import { useToast } from '../../../shared/context/ToastContext'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import Avatar from '../../../shared/components/Avatar'
import Skeleton from '../../../shared/components/Skeleton'
import { isObjectId } from '../utils/plans'

const PAGE_SIZE = 30
const same = (a, b) => String(a) === String(b)
const isPlanError = (err) => err?.status === 402 || err?.code === 'PLAN_REQUIRED'

/** Adds messages that are not in the list yet (by _id) and keeps the list in time order. */
const mergeMessages = (current, incoming) => {
  const seen = new Set(current.map(m => String(m._id)))
  const added = incoming.filter(m => m && !seen.has(String(m._id)))
  if (added.length === 0) return current
  return [...current, ...added].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
}

const dayLabel = (iso) => {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date(); yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' })
}

const roleLabel = (role) => (role === 'trainer' ? 'Personal trainer' : role === 'wellness_coach' ? 'Wellness coach' : 'Client')

export default function ChatWindowPage() {
  const navigate = useNavigate()
  const { id: otherUserId } = useParams()
  const { user, role, subscriptionTier } = useAuth()
  const socket = useSocket()
  const toast = useToast()

  const isCoach = role === 'trainer' || role === 'wellness_coach'
  const listPath = isCoach ? '/trainer/chat' : '/dashboard/chat'
  const myId = user?._id
  const validId = isObjectId(otherUserId)
  const clientWithoutPlan = role === 'user' && subscriptionTier !== 'wellness' && subscriptionTier !== 'personal_training'

  const [messages, setMessages] = useState([])
  const [contact, setContact] = useState(null)
  const [hasMore, setHasMore] = useState(false)
  const [page, setPage] = useState(1)
  const [loadState, setLoadState] = useState(() => (validId ? { loading: true, error: null } : { loading: false, error: 'This conversation link is not valid.' }))
  const [reloadKey, setReloadKey] = useState(0)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [planBlocked, setPlanBlocked] = useState(null)

  const scrollRef = useRef(null)
  const preserveFrom = useRef(null) // scrollHeight before older messages were prepended
  const lastIdRef = useRef(null)

  // ── History (page 1 = latest messages) ───────────────────────────────────
  useEffect(() => {
    if (!myId || !validId) return undefined
    let active = true
    apiClient.get(`/chat/history/${otherUserId}`, { params: { page: 1, limit: PAGE_SIZE } })
      .then(({ data }) => {
        if (!active) return
        setMessages(data.data || [])
        setContact(data.contact || null)
        setHasMore(Boolean(data.hasMore))
        setPage(1)
        setLoadState({ loading: false, error: null })
        if ((data.data || []).some(m => same(m.senderId, otherUserId) && !m.isRead)) {
          apiClient.put(`/chat/mark-read/${otherUserId}`).catch(() => { /* read receipts are not critical */ })
        }
      })
      .catch((err) => { if (active) setLoadState({ loading: false, error: errorMessage(err) }) })
    return () => { active = false }
  }, [myId, otherUserId, validId, reloadKey])

  const loadOlder = async () => {
    if (loadingOlder || !hasMore) return
    setLoadingOlder(true)
    try {
      const next = page + 1
      const { data } = await apiClient.get(`/chat/history/${otherUserId}`, { params: { page: next, limit: PAGE_SIZE } })
      preserveFrom.current = scrollRef.current?.scrollHeight ?? null
      setMessages(prev => mergeMessages(prev, data.data || []))
      setHasMore(Boolean(data.hasMore))
      setPage(next)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setLoadingOlder(false)
    }
  }

  // ── Realtime ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!socket || !validId) return undefined

    // From the other person to me.
    const onReceive = (m) => {
      if (!same(m.senderId, otherUserId)) return
      setMessages(prev => mergeMessages(prev, [m]))
      apiClient.put(`/chat/mark-read/${otherUserId}`).catch(() => {})
    }
    // Sent by me (this tab or another one) to the other person.
    const onSent = (m) => {
      if (!same(m.receiverId, otherUserId)) return
      setMessages(prev => mergeMessages(prev, [m]))
    }
    const onRead = ({ readerId }) => {
      if (!same(readerId, otherUserId)) return
      setMessages(prev => prev.map(m => (same(m.senderId, myId) && m.status !== 'read' ? { ...m, isRead: true, status: 'read' } : m)))
    }

    socket.on('receive_message', onReceive)
    socket.on('message_sent', onSent)
    socket.on('messages_read_by_receiver', onRead)
    return () => {
      socket.off('receive_message', onReceive)
      socket.off('message_sent', onSent)
      socket.off('messages_read_by_receiver', onRead)
    }
  }, [socket, otherUserId, myId, validId])

  // ── Scrolling: keep position when older messages load, follow new ones ──
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    if (preserveFrom.current != null) {
      el.scrollTop += el.scrollHeight - preserveFrom.current
      preserveFrom.current = null
      return
    }
    const last = messages[messages.length - 1]
    if (last && String(last._id) !== lastIdRef.current) {
      lastIdRef.current = String(last._id)
      el.scrollTop = el.scrollHeight
    }
  }, [messages])

  // ── Send ─────────────────────────────────────────────────────────────────
  const sendMessage = async () => {
    const text = input.trim()
    if (!text || sending) return
    setSending(true)
    setInput('')
    try {
      const { data } = await apiClient.post('/chat/send', { receiverId: otherUserId, text })
      // The server also emits `message_sent`; mergeMessages drops the duplicate.
      if (data.data) setMessages(prev => mergeMessages(prev, [data.data]))
    } catch (err) {
      setInput(text)
      if (isPlanError(err)) setPlanBlocked(errorMessage(err))
      else toast.error(errorMessage(err))
    } finally {
      setSending(false)
    }
  }

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const retry = () => {
    setLoadState({ loading: true, error: null })
    setReloadKey(k => k + 1)
  }

  const contactName = contact?.name || 'Conversation'
  const contactPhoto = contact?.profilePhoto || contact?.avatar || null
  const blockedMessage = planBlocked || (clientWithoutPlan ? 'Sending messages needs an active Wellness or Personal Training plan.' : null)

  return (
    <div className="w-full h-[calc(100dvh-5.5rem)] max-w-7xl mx-auto p-3 sm:p-5 lg:p-6 flex flex-col font-sans">
      <div className="relative w-full h-full bg-white/95 backdrop-blur-2xl rounded-3xl border border-black/10 shadow-[0_20px_50px_rgba(0,0,0,0.06)] overflow-hidden flex flex-col">

        {/* ── Header ── */}
        <div className="px-5 sm:px-6 py-4 border-b border-black/[0.08] flex justify-between items-center bg-white/90 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate(listPath)}
              className="p-2 -ml-2 text-neutral-600 hover:text-neutral-950 hover:bg-black/5 rounded-full transition-colors cursor-pointer"
              aria-label="Back to messages"
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </button>

            {contact ? (
              <Avatar src={contactPhoto} name={contactName} size="md" className="w-11 h-11" />
            ) : (
              <Skeleton className="w-11 h-11" rounded="rounded-full" />
            )}

            <div className="min-w-0">
              <h1 className="font-bold text-neutral-950 text-[16px] leading-tight truncate">
                {loadState.loading ? 'Loading…' : contactName}
              </h1>
              {contact?.role && (
                <p className="text-xs text-neutral-500 font-medium tracking-wide">{roleLabel(contact.role)}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate(isCoach ? '/trainer/dashboard' : '/dashboard')}
            aria-label="Close chat and return to the dashboard"
            className="w-8 h-8 rounded-full bg-black/5 hover:bg-black/10 text-neutral-800 hover:text-black flex items-center justify-center transition-all cursor-pointer border border-black/10 group ml-1"
          >
            <X size={16} className="group-hover:rotate-90 transition-transform duration-200" aria-hidden="true" />
          </button>
        </div>

        {/* ── Messages ── */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 bg-neutral-50/50" aria-live="polite" aria-busy={loadState.loading}>
          {loadState.loading ? (
            <div className="space-y-4" aria-hidden="true">
              <Skeleton className="h-10 w-1/2" rounded="rounded-2xl" />
              <Skeleton className="h-10 w-1/3 ml-auto" rounded="rounded-2xl" />
              <Skeleton className="h-16 w-2/3" rounded="rounded-2xl" />
            </div>
          ) : loadState.error ? (
            <div className="h-full flex flex-col items-center justify-center py-16 text-center" role="alert">
              <AlertCircle size={26} className="text-neutral-800 mb-3" aria-hidden="true" />
              <p className="font-bold text-[16px] text-neutral-950 mb-1">This conversation could not be opened</p>
              <p className="text-xs text-neutral-500 max-w-xs leading-relaxed mb-5">{loadState.error}</p>
              <div className="flex gap-3">
                {validId && (
                  <button type="button" onClick={retry} className="px-5 py-2.5 bg-black text-white rounded-xl text-xs font-bold cursor-pointer">Retry</button>
                )}
                <button type="button" onClick={() => navigate(listPath)} className="px-5 py-2.5 bg-black/5 border border-black/10 rounded-xl text-xs font-bold cursor-pointer">All messages</button>
              </div>
            </div>
          ) : messages.length > 0 ? (
            <>
              {hasMore && (
                <div className="flex justify-center mb-4">
                  <button
                    type="button"
                    onClick={loadOlder}
                    disabled={loadingOlder}
                    className="text-xs font-semibold text-neutral-600 hover:text-neutral-950 bg-white border border-black/10 px-4 py-1.5 rounded-full shadow-xs flex items-center gap-2 cursor-pointer"
                  >
                    {loadingOlder && <Loader2 size={12} className="animate-spin" aria-hidden="true" />}
                    Load earlier messages
                  </button>
                </div>
              )}

              {messages.map((m, index) => {
                const isMe = same(m.senderId, myId)
                const time = new Date(m.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
                const prev = messages[index - 1]
                const showDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString()
                const next = messages[index + 1]
                const isGroupedWithNext = next && same(next.senderId, m.senderId) &&
                  new Date(next.createdAt) - new Date(m.createdAt) < 60000 &&
                  new Date(next.createdAt).toDateString() === new Date(m.createdAt).toDateString()

                return (
                  <div key={m._id}>
                    {showDay && (
                      <div className="flex items-center gap-3 my-5">
                        <div className="flex-1 h-px bg-black/[0.06]" />
                        <span className="text-xs font-bold text-neutral-500 bg-white border border-black/10 px-3 py-1 rounded-full uppercase tracking-wider shadow-xs">
                          {dayLabel(m.createdAt)}
                        </span>
                        <div className="flex-1 h-px bg-black/[0.06]" />
                      </div>
                    )}

                    {m.type === 'call_declined' || m.type === 'call_missed' ? (
                      // Older call notices (calling no longer exists); shown as a plain note.
                      <div className="flex justify-center mb-4">
                        <span className="inline-flex items-center gap-2 text-xs text-neutral-500 bg-white border border-black/10 rounded-full px-3 py-1">
                          <PhoneOff size={12} aria-hidden="true" /> {m.text} · {time}
                        </span>
                      </div>
                    ) : (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex flex-col ${isGroupedWithNext ? 'mb-1' : 'mb-4'} ${isMe ? 'items-end' : 'items-start'}`}
                      >
                        <div className={`flex items-end ${isMe ? 'flex-row-reverse' : 'flex-row'} max-w-[85%] sm:max-w-[70%]`}>
                          {!isMe && (
                            <div className="flex-shrink-0 w-8 mr-2 flex justify-center">
                              {!isGroupedWithNext ? <Avatar src={contactPhoto} name={contactName} size="xs" className="w-7 h-7" /> : <div className="w-7" />}
                            </div>
                          )}

                          <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} min-w-0`}>
                            <div
                              className={`px-4 py-2.5 text-[14.5px] leading-relaxed shadow-xs break-words whitespace-pre-wrap rounded-2xl ${
                                isMe
                                  ? `bg-black text-white rounded-tr-sm ${isGroupedWithNext ? 'rounded-br-sm' : ''}`
                                  : `bg-white border border-black/[0.08] text-neutral-900 rounded-tl-sm ${isGroupedWithNext ? 'rounded-bl-sm' : ''}`
                              }`}
                            >
                              {m.text}
                            </div>

                            {!isGroupedWithNext && (
                              <div className={`flex items-center gap-1.5 mt-1 text-xs font-semibold text-neutral-400 ${isMe ? 'flex-row-reverse' : 'ml-1'}`}>
                                <span>{time}</span>
                                {isMe && (m.status === 'read' || m.isRead
                                  ? <CheckCheck size={14} className="text-neutral-900" aria-label="Read" />
                                  : <Check size={14} className="text-neutral-400" aria-label="Sent" />)}
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </div>
                )
              })}
            </>
          ) : (
            <div className="h-full flex flex-col items-center justify-center py-16 text-center">
              <div className="w-14 h-14 rounded-2xl bg-neutral-100 border border-black/10 flex items-center justify-center mb-4 text-neutral-800 shadow-xs">
                <MessageCircle size={26} strokeWidth={2} aria-hidden="true" />
              </div>
              <p className="font-bold text-[16px] text-neutral-950 mb-1">No messages yet</p>
              <p className="text-xs text-neutral-500 max-w-xs leading-relaxed">
                {blockedMessage ? 'Messages you exchange will appear here.' : `Send a message below to start your conversation with ${contactName}.`}
              </p>
            </div>
          )}
        </div>

        {/* ── Input ── */}
        {!loadState.error && (
          blockedMessage ? (
            <div className="p-4 bg-white border-t border-black/[0.08] shrink-0 flex flex-col sm:flex-row items-center justify-between gap-3" role="status">
              <div className="flex items-center gap-3 text-sm text-neutral-700">
                <Lock size={16} className="shrink-0" aria-hidden="true" />
                <span>{blockedMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => navigate('/plans')}
                className="px-6 py-2.5 bg-black hover:bg-neutral-800 text-white rounded-full text-xs font-bold shadow-sm cursor-pointer shrink-0"
              >
                See plans
              </button>
            </div>
          ) : (
            <div className="p-4 bg-white border-t border-black/[0.08] shrink-0">
              <div className="flex items-end gap-2.5">
                <div className="flex-1 bg-neutral-100 border border-black/10 rounded-2xl flex items-end overflow-hidden focus-within:border-black focus-within:ring-1 focus-within:ring-black focus-within:bg-white transition-all shadow-xs">
                  <label htmlFor="chat-input" className="sr-only">Message {contactName}</label>
                  <textarea
                    id="chat-input"
                    value={input}
                    maxLength={2000}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKey}
                    placeholder="Type a message..."
                    disabled={loadState.loading}
                    className="w-full bg-transparent text-neutral-950 px-4 py-3 min-h-[46px] max-h-[120px] resize-none focus:outline-none text-[14.5px] placeholder-neutral-400 font-medium"
                    rows={1}
                  />
                </div>

                <button
                  type="button"
                  onClick={sendMessage}
                  disabled={!input.trim() || sending || loadState.loading}
                  className="p-3 bg-black hover:bg-neutral-800 disabled:opacity-30 disabled:bg-neutral-200 disabled:text-neutral-400 text-white rounded-xl transition-all shadow-sm shrink-0 cursor-pointer active:scale-95"
                  aria-label="Send message"
                >
                  {sending ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  )
}

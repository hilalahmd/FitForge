import { useState, useEffect, useRef } from 'react'
import { Search, MessageCircle, Lock, ArrowRight, X, AlertCircle } from 'lucide-react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../../shared/context/AuthContext'
import { useSocket } from '../../../shared/context/SocketContext'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import Avatar from '../../../shared/components/Avatar'
import Skeleton from '../../../shared/components/Skeleton'

const roleLabel = (role) => (role === 'trainer' ? 'Personal trainer' : role === 'wellness_coach' ? 'Wellness coach' : 'Client')

const timeLabel = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  const today = new Date()
  return d.toDateString() === today.toDateString()
    ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString([], { day: 'numeric', month: 'short' })
}

/** Turns a conversation from GET /chat/conversations into a list row. */
const toRow = (conv, myId) => {
  const other = conv.participants?.find(p => String(p._id) !== String(myId)) || {}
  return {
    id: other._id,
    name: other.name || 'Unknown user',
    role: other.role,
    avatar: other.profilePhoto || other.avatar || null,
    msg: conv.lastMessage?.text || 'No messages yet',
    lastAt: conv.lastMessage?.createdAt || conv.updatedAt,
    unread: conv.unreadCount || 0
  }
}

export default function ChatListPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const socket = useSocket()
  const { user, role, subscriptionTier } = useAuth()

  const basePath = location.pathname.startsWith('/trainer') ? '/trainer' : '/dashboard'
  const isClient = role === 'user'
  const canSend = !isClient || subscriptionTier === 'wellness' || subscriptionTier === 'personal_training'
  const myCoach = isClient ? user?.assignedTrainer : null

  const [chats, setChats] = useState([])
  const [state, setState] = useState({ loading: true, error: null })
  const [reloadKey, setReloadKey] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeChat, setActiveChat] = useState(null)
  const myId = user?._id

  useEffect(() => {
    if (!myId) return undefined
    let active = true
    apiClient.get('/chat/conversations')
      .then(({ data }) => {
        if (!active) return
        setChats((data.data || []).map(c => toRow(c, myId)).filter(c => c.id))
        setState({ loading: false, error: null })
      })
      .catch((err) => { if (active) setState({ loading: false, error: errorMessage(err) }) })
    return () => { active = false }
  }, [myId, reloadKey])

  const chatsRef = useRef(chats)
  useEffect(() => { chatsRef.current = chats }, [chats])

  // Keep the list fresh while it is open.
  useEffect(() => {
    if (!socket || !myId) return undefined
    const onIncoming = (m) => {
      const otherId = String(m.senderId) === String(myId) ? m.receiverId : m.senderId
      if (!chatsRef.current.some(c => String(c.id) === String(otherId))) {
        setReloadKey(k => k + 1) // a new conversation: fetch the list again
        return
      }
      setChats(prev => {
        const row = prev.find(c => String(c.id) === String(otherId))
        if (!row) return prev
        const updated = {
          ...row,
          msg: m.text,
          lastAt: m.createdAt,
          unread: String(m.senderId) === String(myId) ? row.unread : row.unread + 1
        }
        return [updated, ...prev.filter(c => c !== row)]
      })
    }
    socket.on('receive_message', onIncoming)
    socket.on('message_sent', onIncoming)
    return () => {
      socket.off('receive_message', onIncoming)
      socket.off('message_sent', onIncoming)
    }
  }, [socket, myId])

  const retry = () => {
    setState({ loading: true, error: null })
    setReloadKey(k => k + 1)
  }

  const q = searchQuery.trim().toLowerCase()
  const filteredChats = q
    ? chats.filter(c => c.name.toLowerCase().includes(q) || c.msg.toLowerCase().includes(q))
    : chats
  const selected = chats.find(c => c.id === activeChat)
  const openChat = (id) => navigate(`${basePath}/chat/${id}`)
  const coachHasNoThread = myCoach?.trainerUserId && !chats.some(c => String(c.id) === String(myCoach.trainerUserId))

  return (
    <div className="w-full h-[calc(100dvh-5.5rem)] max-w-7xl mx-auto p-3 sm:p-5 lg:p-6 flex flex-col font-sans">
      <div className="relative w-full h-full bg-white/95 backdrop-blur-2xl rounded-3xl border border-black/10 shadow-[0_20px_50px_rgba(0,0,0,0.06)] overflow-hidden flex flex-col md:flex-row">

        {/* ── Left Panel: Chat List ── */}
        <div className="w-full md:w-[340px] border-r border-black/[0.08] flex flex-col bg-neutral-50/70 shrink-0">
          <div className="p-5 border-b border-black/[0.08]">
            <div className="flex items-center justify-between mb-4">
              <h1 className="text-xl font-black text-neutral-950 font-syne tracking-tight">Messages</h1>
              <button
                type="button"
                onClick={() => navigate(basePath === '/trainer' ? '/trainer/dashboard' : '/dashboard')}
                aria-label="Close messages and return to the dashboard"
                className="w-8 h-8 rounded-full bg-black/5 hover:bg-black/10 text-neutral-800 hover:text-black flex items-center justify-center transition-all cursor-pointer border border-black/10 group"
              >
                <X size={15} className="group-hover:rotate-90 transition-transform duration-200" aria-hidden="true" />
              </button>
            </div>
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
              <label htmlFor="chat-search" className="sr-only">Search conversations</label>
              <input
                id="chat-search"
                type="search"
                placeholder="Search conversations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-black/10 rounded-xl text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all shadow-xs font-medium"
              />
            </div>
          </div>

          {isClient && !canSend && (
            <div className="mx-4 mt-4 p-3.5 rounded-xl bg-black/[0.04] border border-black/10 flex items-start gap-3">
              <Lock size={16} className="shrink-0 mt-0.5 text-neutral-800" aria-hidden="true" />
              <div className="text-xs text-neutral-600 leading-relaxed">
                Sending messages needs an active Wellness or Personal Training plan. You can still read past conversations.
                <button type="button" onClick={() => navigate('/plans')} className="block mt-1.5 font-bold text-neutral-950 underline">See plans</button>
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto">
            {state.loading ? (
              <div className="p-4 space-y-4" aria-hidden="true">
                {[0, 1, 2].map(i => (
                  <div key={i} className="flex gap-3 items-center">
                    <Skeleton className="w-11 h-11" rounded="rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-1/2" rounded="rounded-md" />
                      <Skeleton className="h-3 w-3/4" rounded="rounded-md" />
                    </div>
                  </div>
                ))}
              </div>
            ) : state.error ? (
              <div className="flex flex-col items-center justify-center text-center px-6 py-16" role="alert">
                <AlertCircle size={24} className="text-neutral-800 mb-3" aria-hidden="true" />
                <p className="font-bold text-neutral-950 mb-1">Conversations could not be loaded</p>
                <p className="text-xs text-neutral-500 mb-5">{state.error}</p>
                <button type="button" onClick={retry} className="px-6 py-2.5 bg-black hover:bg-neutral-800 text-white rounded-xl text-xs font-bold cursor-pointer">Retry</button>
              </div>
            ) : filteredChats.length > 0 ? (
              <ul>
                {filteredChats.map(c => {
                  const isActive = activeChat === c.id
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => setActiveChat(c.id)}
                        aria-current={isActive ? 'true' : undefined}
                        className={`w-full text-left p-4 flex gap-3.5 transition-all border-b border-black/[0.04] cursor-pointer md:flex hidden ${
                          isActive ? 'bg-white shadow-xs border-l-4 border-l-black' : 'hover:bg-black/[0.03]'
                        }`}
                      >
                        <ChatRowContent c={c} />
                      </button>
                      {/* On small screens a tap opens the conversation directly. */}
                      <button
                        type="button"
                        onClick={() => openChat(c.id)}
                        className="w-full text-left p-4 flex gap-3.5 border-b border-black/[0.04] cursor-pointer md:hidden hover:bg-black/[0.03]"
                      >
                        <ChatRowContent c={c} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="flex flex-col items-center justify-center text-center px-6 py-16">
                <div className="w-14 h-14 rounded-2xl bg-neutral-100 border border-black/10 flex items-center justify-center mb-4 text-neutral-800 shadow-xs">
                  <MessageCircle size={24} strokeWidth={2} aria-hidden="true" />
                </div>
                <p className="font-bold text-[16px] text-neutral-950 mb-1">{searchQuery ? 'No matches' : 'No conversations yet'}</p>
                <p className="text-xs text-neutral-500 mb-6 max-w-xs leading-relaxed">
                  {searchQuery
                    ? 'No conversation matches your search.'
                    : basePath === '/trainer'
                      ? 'Conversations with your clients appear here.'
                      : 'Conversations with your coach appear here.'}
                </p>
                {!searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      if (coachHasNoThread && canSend) openChat(myCoach.trainerUserId)
                      else navigate(basePath === '/trainer' ? '/trainer/clients' : myCoach ? '/dashboard/coach' : '/trainers')
                    }}
                    className="px-6 py-2.5 bg-black hover:bg-neutral-800 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer"
                  >
                    {basePath === '/trainer'
                      ? 'View my clients'
                      : coachHasNoThread && canSend ? `Message ${myCoach.name}` : myCoach ? 'Go to My Coach' : 'Find a coach'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── Right Panel (desktop) ── */}
        <div className="flex-1 hidden md:flex flex-col bg-white/40 relative">
          {!selected ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
              <div className="w-16 h-16 rounded-2xl bg-neutral-100 border border-black/10 flex items-center justify-center mb-4 text-neutral-800 shadow-xs">
                <MessageCircle size={28} strokeWidth={2} aria-hidden="true" />
              </div>
              <p className="font-black text-lg text-neutral-950 mb-1.5 font-syne">
                {chats.length > 0 ? 'Select a conversation' : 'No messages'}
              </p>
              <p className="text-sm text-neutral-500 max-w-sm leading-relaxed">
                {chats.length > 0
                  ? 'Choose a chat from the list to open it.'
                  : isClient
                    ? 'Messages are between you and your coach.'
                    : 'Messages are between you and your clients.'}
              </p>
              {coachHasNoThread && canSend && (
                <button
                  type="button"
                  onClick={() => openChat(myCoach.trainerUserId)}
                  className="mt-6 px-7 py-3 bg-black hover:bg-neutral-800 text-white rounded-xl text-sm font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer"
                >
                  <MessageCircle size={16} aria-hidden="true" /> Message {myCoach.name}
                </button>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <Avatar src={selected.avatar} name={selected.name} size="xl" className="mb-4" />
              <h2 className="text-neutral-950 font-black text-xl mb-1 font-syne">{selected.name}</h2>
              <span className="inline-flex items-center px-3 py-0.5 bg-black/5 border border-black/10 text-neutral-700 text-xs font-semibold rounded-full uppercase tracking-wider mb-6">
                {roleLabel(selected.role)}
              </span>
              <button
                type="button"
                onClick={() => openChat(selected.id)}
                className="px-7 py-3 bg-black hover:bg-neutral-800 text-white rounded-xl text-sm font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <MessageCircle size={16} aria-hidden="true" /> Open conversation <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function ChatRowContent({ c }) {
  return (
    <>
      <Avatar src={c.avatar} name={c.name} size="md" className="w-11 h-11" />
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-start mb-0.5">
          <span className="font-bold text-sm truncate text-neutral-950">{c.name}</span>
          <span className="text-xs font-medium shrink-0 ml-2 text-neutral-400">{timeLabel(c.lastAt)}</span>
        </div>
        <p className={`text-xs truncate ${c.unread > 0 ? 'text-neutral-900 font-semibold' : 'text-neutral-500'}`}>{c.msg}</p>
      </div>
      {c.unread > 0 && (
        <span className="shrink-0 self-center min-w-5 h-5 px-1.5 flex items-center justify-center text-xs font-bold rounded-full bg-black text-white shadow-xs">
          <span className="sr-only">Unread messages: </span>{c.unread}
        </span>
      )}
    </>
  )
}

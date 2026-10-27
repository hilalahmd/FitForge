import { useState, useRef, useEffect } from 'react'
import { ArrowLeft, Video, Info, Phone, PhoneOff, PhoneCall, MessageCircle, Lock, Paperclip, Send, CheckCheck, Check, X } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../../shared/context/AuthContext'
import API from '../../../shared/utils/api'
import { useSocket } from '../../../shared/context/SocketContext'

export default function ChatWindowPage() {
  const navigate = useNavigate()
  const { id: otherUserId } = useParams()
  const { user, role, subscriptionTier } = useAuth()
  const socket = useSocket()

  const handleVideoCall = () => {
    if (role === 'trainer' || role === 'wellness_coach') {
      navigate(`/trainer/video/${otherUserId}`)
    } else {
      navigate(`/dashboard/video/${otherUserId}`)
    }
  }

  const [input, setInput] = useState('')
  const [messages, setMessages] = useState([])
  const [contactInfo, setContactInfo] = useState(null)
  const bottomRef = useRef(null)

  const isFree = role === 'user' && subscriptionTier === 'free'
  const roomId = user ? [user._id, otherUserId].sort().join('_') : null

  // Fetch history
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const res = await fetch(`${API}/chat/history/${otherUserId}`, { credentials: 'include' })
        const data = await res.json()
        if (data.success) {
          setMessages(data.data || [])
          setContactInfo(data.contact)

          await fetch(`${API}/chat/mark-read/${otherUserId}`, { method: 'PUT', credentials: 'include' })
          if (socket) {
            socket.emit('mark_messages_read', { senderId: otherUserId, chatId: roomId })
          }
        }
      } catch (error) {
        console.error('Failed to load history:', error)
      }
    }
    if (user && !isFree) fetchHistory()
  }, [user, otherUserId, isFree, socket, roomId])

  // Sockets for real-time messages
  useEffect(() => {
    if (!roomId || !socket) return

    socket.emit('join_chat', roomId)

    const handleReceiveMessage = (newMessage) => {
      setMessages((prev) => [...prev, newMessage])
      fetch(`${API}/chat/mark-read/${otherUserId}`, { method: 'PUT', credentials: 'include' })
      socket.emit('mark_messages_read', { senderId: otherUserId, chatId: roomId })
    }

    const handleDelivered = ({ messageId }) => {
      setMessages(prev => prev.map(msg => msg._id === messageId ? { ...msg, status: 'delivered' } : msg))
    }

    const handleRead = ({ chatId }) => {
      if (chatId === roomId) {
        setMessages(prev => prev.map(msg => msg.senderId === user._id ? { ...msg, status: 'read' } : msg))
      }
    }

    socket.on('receive_message', handleReceiveMessage)
    socket.on('message_delivered', handleDelivered)
    socket.on('messages_read_by_receiver', handleRead)

    return () => {
      socket.off('receive_message', handleReceiveMessage)
      socket.off('message_delivered', handleDelivered)
      socket.off('messages_read_by_receiver', handleRead)
    }
  }, [roomId, socket, otherUserId, user])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async () => {
    if (!input.trim() || !user) return

    const tempText = input.trim()
    setInput('')

    try {
      const res = await fetch(`${API}/chat/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ receiverId: otherUserId, text: tempText })
      })

      const data = await res.json()

      if (data.success) {
        const newMessage = data.data
        setMessages((prev) => [...prev, newMessage])
        socket.emit('send_message', {
          ...newMessage,
          chatId: roomId,
          senderName: user.name
        })
      }
    } catch (error) {
      console.error('Message send failed:', error)
    }
  }

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <div className="w-full h-[calc(100dvh-5.5rem)] max-w-7xl mx-auto p-3 sm:p-5 lg:p-6 flex flex-col font-['Inter']">
      <div className="relative w-full h-full bg-white/95 backdrop-blur-2xl rounded-3xl border border-black/10 shadow-[0_20px_50px_rgba(0,0,0,0.06)] overflow-hidden flex flex-col">
        
        {/* Free Tier Lock Overlay */}
        {isFree && (
          <div className="absolute inset-0 z-50 bg-white/80 backdrop-blur-xl flex flex-col items-center justify-center text-center p-6">
            <div className="w-16 h-16 rounded-2xl bg-black text-white flex items-center justify-center mb-5 shadow-xl">
              <Lock size={28} strokeWidth={2} />
            </div>
            <h3 className="text-2xl font-black text-neutral-950 mb-2 font-['Syne'] tracking-tight">
              Coach Chat Locked
            </h3>
            <p className="text-neutral-600 max-w-sm mb-6 leading-relaxed text-sm">
              Get 24/7 direct messaging with your certified personal coach. Upgrade to unlock full access.
            </p>
            <button
              onClick={() => navigate('/plans')}
              className="px-8 py-3.5 bg-black hover:bg-neutral-800 text-white rounded-full text-sm font-bold shadow-lg transition-all cursor-pointer"
            >
              Upgrade Plan
            </button>
          </div>
        )}

        {/* ── Top Header ── */}
        <div className="px-5 sm:px-6 py-4 border-b border-black/[0.08] flex justify-between items-center bg-white/90 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3.5">
            <button
              onClick={() => navigate(role === 'trainer' || role === 'wellness_coach' ? '/trainer/chat' : '/dashboard/chat')}
              className="p-2 -ml-2 text-neutral-600 hover:text-neutral-950 hover:bg-black/5 rounded-full transition-colors cursor-pointer"
              title="Back to Chat List"
            >
              <ArrowLeft size={20} />
            </button>

            {/* Avatar */}
            <div className="relative">
              <div className="w-11 h-11 bg-black text-white rounded-full flex items-center justify-center text-sm font-bold shadow-xs uppercase overflow-hidden">
                {contactInfo ? (
                  (contactInfo.profilePhoto || contactInfo.profileImage || contactInfo.avatar) ? (
                    <img src={contactInfo.profilePhoto || contactInfo.profileImage || contactInfo.avatar} alt={contactInfo.name} className="w-full h-full object-cover" />
                  ) : contactInfo.name.charAt(0)
                ) : 'U'}
              </div>
              <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full shadow-xs" />
            </div>

            <div>
              <h2 className="font-bold text-neutral-950 text-[16px] leading-tight capitalize">
                {contactInfo ? contactInfo.name : 'Loading...'}
              </h2>
              <p className="text-[12px] text-neutral-500 font-medium tracking-wide">
                {(contactInfo?.role === 'trainer' || contactInfo?.role === 'wellness_coach') ? 'Coach' : 'Client'} • Online
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1.5">
            {role !== 'wellness_coach' && contactInfo?.role !== 'wellness_coach' && (
              <>
                <button
                  className="p-2.5 text-neutral-600 hover:text-black hover:bg-black/5 rounded-full transition-all cursor-pointer"
                  title="Voice Call"
                >
                  <Phone size={18} />
                </button>
                <button
                  onClick={handleVideoCall}
                  className="p-2.5 text-neutral-600 hover:text-black hover:bg-black/5 rounded-full transition-all cursor-pointer"
                  title="Video Call"
                >
                  <Video size={18} />
                </button>
              </>
            )}
            <button
              className="p-2.5 text-neutral-600 hover:text-black hover:bg-black/5 rounded-full transition-all cursor-pointer"
              title="Details"
            >
              <Info size={18} />
            </button>

            {/* Close Button — Returns to Dashboard */}
            <button
              onClick={() => navigate(role === 'trainer' || role === 'wellness_coach' ? '/trainer/dashboard' : '/dashboard')}
              aria-label="Close Chat"
              className="w-8 h-8 rounded-full bg-black/5 hover:bg-black/10 text-neutral-800 hover:text-black flex items-center justify-center transition-all cursor-pointer border border-black/10 group ml-1"
              title="Close and return to Dashboard"
            >
              <X size={16} className="group-hover:rotate-90 transition-transform duration-200" />
            </button>
          </div>
        </div>

        {/* ── Messages Container ── */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 bg-neutral-50/50">
          {messages.length > 0 ? (
            <>
              {/* Date divider */}
              <div className="flex items-center gap-3 mb-6">
                <div className="flex-1 h-px bg-black/[0.06]" />
                <span className="text-[10px] font-bold text-neutral-500 bg-white border border-black/10 px-3 py-1 rounded-full uppercase tracking-wider shadow-xs">
                  Today
                </span>
                <div className="flex-1 h-px bg-black/[0.06]" />
              </div>

              {messages.map((m, index) => {
                const isMe = user && m.senderId === user._id
                const time = new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

                const nextMsg = messages[index + 1]
                const isNextSameSender = nextMsg && nextMsg.senderId === m.senderId
                const timeDiff = nextMsg ? new Date(nextMsg.createdAt) - new Date(m.createdAt) : 0
                const isGroupedWithNext = isNextSameSender && timeDiff < 60000

                if (m.type === 'call_declined' || m.type === 'call_missed') {
                  return (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      key={m._id}
                      className={`flex flex-col mb-4 ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      <div className="bg-white border border-red-200 rounded-2xl px-4 py-3 shadow-xs max-w-[280px]">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center text-red-500 shrink-0">
                            <PhoneOff size={18} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-neutral-900 font-semibold text-sm truncate">{m.text}</p>
                            <p className="text-neutral-400 text-xs mt-0.5">{time}</p>
                          </div>
                        </div>
                        {!isMe && role !== 'wellness_coach' && contactInfo?.role !== 'wellness_coach' && (
                          <button
                            onClick={handleVideoCall}
                            className="mt-3 w-full py-2 bg-black hover:bg-neutral-800 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                          >
                            <PhoneCall size={14} />
                            Call back
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )
                }

                return (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={m._id}
                    className={`flex flex-col ${isGroupedWithNext ? 'mb-1' : 'mb-4'} ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div className={`flex items-end ${isMe ? 'flex-row-reverse' : 'flex-row'} max-w-[85%] sm:max-w-[70%]`}>
                      {!isMe && (
                        <div className="flex-shrink-0 w-8 mr-2 flex justify-center">
                          {!isGroupedWithNext ? (
                            (contactInfo?.profilePhoto || contactInfo?.profileImage || contactInfo?.avatar) ? (
                              <img src={contactInfo.profilePhoto || contactInfo.profileImage || contactInfo.avatar} alt={contactInfo.name} className="w-7 h-7 rounded-full object-cover shadow-xs" />
                            ) : (
                              <div className="w-7 h-7 bg-neutral-200 text-neutral-800 rounded-full flex items-center justify-center text-[11px] font-bold uppercase shadow-xs">
                                {contactInfo ? contactInfo.name.charAt(0) : 'U'}
                              </div>
                            )
                          ) : (
                            <div className="w-7" />
                          )}
                        </div>
                      )}

                      <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} min-w-0`}>
                        {/* Bubble */}
                        <div
                          className={`px-4 py-2.5 text-[14.5px] leading-relaxed shadow-xs break-words ${
                            isMe
                              ? `bg-black text-white ${isGroupedWithNext ? 'rounded-2xl rounded-tr-xs rounded-br-xs' : 'rounded-2xl rounded-tr-xs'}`
                              : `bg-white border border-black/[0.08] text-neutral-900 ${isGroupedWithNext ? 'rounded-2xl rounded-tl-xs rounded-bl-xs' : 'rounded-2xl rounded-tl-xs'}`
                          }`}
                        >
                          {m.text}
                        </div>

                        {/* Meta */}
                        {!isGroupedWithNext && (
                          <div className={`flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-neutral-400 ${isMe ? 'flex-row-reverse' : 'ml-1'}`}>
                            <span>{time}</span>
                            {isMe && (
                              <>
                                {m.status === 'read' ? (
                                  <CheckCheck size={14} className="text-blue-500" />
                                ) : m.status === 'delivered' ? (
                                  <CheckCheck size={14} className="text-neutral-400" />
                                ) : (
                                  <Check size={14} className="text-neutral-400" />
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )
              })}
            </>
          ) : (
            /* Empty State */
            <div className="flex-1 h-full flex flex-col items-center justify-center py-16 text-center">
              <div className="w-14 h-14 rounded-2xl bg-neutral-100 border border-black/10 flex items-center justify-center mb-4 text-neutral-800 shadow-xs">
                <MessageCircle size={26} strokeWidth={2} />
              </div>
              <p className="font-bold text-[16px] text-neutral-950 mb-1">
                No messages yet
              </p>
              <p className="text-xs text-neutral-500 max-w-xs leading-relaxed">
                Send a message below to start your conversation with your coach.
              </p>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* ── Input Bar ── */}
        <div className="p-4 bg-white border-t border-black/[0.08] shrink-0">
          <div className="flex items-end gap-2.5">
            <button
              className="p-2.5 text-neutral-500 hover:text-neutral-950 hover:bg-black/5 rounded-full transition-all shrink-0 cursor-pointer"
              title="Attach File"
            >
              <Paperclip size={19} />
            </button>

            <div className="flex-1 bg-neutral-100 border border-black/10 rounded-2xl flex items-end overflow-hidden focus-within:border-black focus-within:ring-1 focus-within:ring-black focus-within:bg-white transition-all shadow-xs">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Type a message..."
                className="w-full bg-transparent text-neutral-950 px-4 py-3 min-h-[46px] max-h-[120px] resize-none focus:outline-none text-[14.5px] placeholder-neutral-400 font-medium"
                rows={1}
              />
            </div>

            <button
              onClick={sendMessage}
              disabled={!input.trim()}
              className="p-3 bg-black hover:bg-neutral-800 disabled:opacity-30 disabled:bg-neutral-200 disabled:text-neutral-400 text-white rounded-xl transition-all shadow-sm shrink-0 cursor-pointer active:scale-95"
              aria-label="Send message"
            >
              <Send size={18} className={input.trim() ? 'translate-x-0.5' : ''} />
            </button>
          </div>
        </div>

      </div>
    </div>
  )
}

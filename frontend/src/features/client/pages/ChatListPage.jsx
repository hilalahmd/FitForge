import { useState, useEffect } from 'react'
import { Search, MessageCircle, Lock, ArrowRight, X } from 'lucide-react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../../shared/context/AuthContext'
import API from '../../../shared/utils/api'

export default function ChatListPage() {
  const [activeChat, setActiveChat] = useState(null)
  const [chats, setChats] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const navigate = useNavigate()
  const location = useLocation()

  const { user, role, subscriptionTier } = useAuth()

  const basePath = location.pathname.startsWith('/trainer') ? '/trainer' : '/dashboard'
  const isFreeClient = role === 'user' && subscriptionTier === 'free'

  useEffect(() => {
    const fetchConversations = async () => {
      try {
        const res = await fetch(`${API}/chat/conversations`, {
          credentials: 'include'
        })
        const data = await res.json()

        if (data.success) {
          const formattedChats = data.data.map(conv => {
            const otherPerson = conv.participants.find(p => p._id !== user._id)

            return {
              id: otherPerson?._id,
              name: otherPerson?.name || 'Unknown User',
              role: otherPerson?.role || 'user',
              msg: conv.lastMessage ? conv.lastMessage.text : 'No messages yet',
              time: conv.lastMessage ? new Date(conv.lastMessage.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
              unread: 0,
              online: false,
              avatar: otherPerson?.profilePhoto || otherPerson?.profileImage || otherPerson?.avatar || null
            }
          })
          setChats(formattedChats)
        }
      } catch (error) {
        console.error('Failed to load chats:', error)
      }
    }

    if (user && !isFreeClient) {
      fetchConversations()
    }
  }, [user, isFreeClient])

  const filteredChats = chats.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.msg.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const selectedConversation = chats.find(c => c.id === activeChat)

  return (
    <div className="w-full h-[calc(100dvh-5.5rem)] max-w-7xl mx-auto p-3 sm:p-5 lg:p-6 flex flex-col font-['Inter']">
      <div className="relative w-full h-full bg-white/95 backdrop-blur-2xl rounded-3xl border border-black/10 shadow-[0_20px_50px_rgba(0,0,0,0.06)] overflow-hidden flex flex-col md:flex-row">
        
        {/* Free Tier Lock Overlay */}
        {isFreeClient && (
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

        {/* ── Left Panel: Chat List ── */}
        <div className={`w-full md:w-[340px] border-r border-black/[0.08] flex flex-col bg-neutral-50/70 shrink-0 ${activeChat ? 'hidden md:flex' : 'flex'}`}>
          {/* Header */}
          <div className="p-5 border-b border-black/[0.08]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-black text-neutral-950 font-['Syne'] tracking-tight">
                Messages
              </h2>
              <button
                onClick={() => navigate(basePath === '/trainer' ? '/trainer/dashboard' : '/dashboard')}
                aria-label="Close Chat"
                className="w-8 h-8 rounded-full bg-black/5 hover:bg-black/10 text-neutral-800 hover:text-black flex items-center justify-center transition-all cursor-pointer border border-black/10 group"
                title="Close and return to Dashboard"
              >
                <X size={15} className="group-hover:rotate-90 transition-transform duration-200" />
              </button>
            </div>
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                placeholder="Search conversations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-black/10 rounded-xl text-xs sm:text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all shadow-xs font-medium"
              />
            </div>
          </div>

          {/* Chat Items */}
          <div className="flex-1 overflow-y-auto">
            {filteredChats.length > 0 ? (
              filteredChats.map(c => {
                const isActive = activeChat === c.id
                return (
                  <button
                    key={c.id}
                    onClick={() => setActiveChat(c.id)}
                    className={`w-full text-left p-4 flex gap-3.5 transition-all border-b border-black/[0.04] last:border-0 cursor-pointer ${
                      isActive
                        ? 'bg-white border-y border-black/[0.08] shadow-xs border-l-4 border-l-black'
                        : 'hover:bg-black/[0.03]'
                    }`}
                  >
                    {/* Avatar */}
                    <div className="relative shrink-0">
                      <div className="w-11 h-11 rounded-full flex items-center justify-center font-bold text-sm bg-black text-white shadow-xs overflow-hidden uppercase">
                        {c.avatar ? (
                          <img src={c.avatar} alt={c.name} className="w-full h-full object-cover" />
                        ) : (
                          c.name ? c.name[0] : 'U'
                        )}
                      </div>
                      {c.online && (
                        <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white shadow-xs" />
                      )}
                    </div>

                    {/* Text Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start mb-0.5">
                        <h3 className="font-bold text-sm truncate text-neutral-950">
                          {c.name}
                        </h3>
                        <span className="text-[11px] font-medium shrink-0 ml-2 text-neutral-400">
                          {c.time}
                        </span>
                      </div>
                      <p className="text-xs truncate text-neutral-500 font-normal">
                        {c.msg}
                      </p>
                    </div>

                    {/* Unread badge */}
                    {c.unread > 0 && (
                      <div className="shrink-0 flex items-center self-center">
                        <span className="w-5 h-5 flex items-center justify-center text-[10px] font-bold rounded-full bg-black text-white shadow-xs">
                          {c.unread}
                        </span>
                      </div>
                    )}
                  </button>
                )
              })
            ) : (
              /* Empty state — no conversations */
              <div className="flex flex-col items-center justify-center text-center px-6 py-16">
                <div className="w-14 h-14 rounded-2xl bg-neutral-100 border border-black/10 flex items-center justify-center mb-4 text-neutral-800 shadow-xs">
                  <MessageCircle size={24} strokeWidth={2} />
                </div>
                <p className="font-bold text-[16px] text-neutral-950 mb-1">
                  No conversations
                </p>
                <p className="text-xs text-neutral-500 mb-6 max-w-xs leading-relaxed">
                  {searchQuery ? 'No conversations match your search query.' : 'Your conversations with coaches and clients will appear here.'}
                </p>

                {!searchQuery && (
                  <button
                    onClick={() => navigate(basePath === '/trainer' ? '/trainer/clients' : '/dashboard/coach')}
                    className="px-6 py-2.5 bg-black hover:bg-neutral-800 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer"
                  >
                    {basePath === '/trainer' ? 'View My Clients' : 'Go to My Coach'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── Right Panel: Chat Preview / State ── */}
        <div className={`flex-1 flex flex-col bg-white/40 relative ${!activeChat ? 'hidden md:flex' : 'flex'}`}>
          {!activeChat ? (
            /* No conversation selected state */
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
              <div className="w-16 h-16 rounded-2xl bg-neutral-100 border border-black/10 flex items-center justify-center mb-4 text-neutral-800 shadow-xs">
                <MessageCircle size={28} strokeWidth={2} />
              </div>
              <p className="font-black text-lg text-neutral-950 mb-1.5 font-['Syne']">
                {chats.length > 0 ? 'Select a conversation' : 'No messages'}
              </p>
              <p className="text-sm text-neutral-500 max-w-sm leading-relaxed">
                {chats.length > 0
                  ? 'Choose a chat from the left panel to start messaging.'
                  : 'Start chatting with a coach to begin direct communication.'}
              </p>
            </div>
          ) : (
            /* Selected conversation info */
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-16 h-16 rounded-full bg-black text-white flex items-center justify-center font-bold text-2xl shadow-md mb-4 overflow-hidden uppercase">
                {selectedConversation?.avatar ? (
                  <img src={selectedConversation.avatar} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  selectedConversation?.name ? selectedConversation.name[0] : 'U'
                )}
              </div>
              <h3 className="text-neutral-950 font-black text-xl mb-1 font-['Syne']">
                {selectedConversation?.name}
              </h3>
              <span className="inline-flex items-center px-3 py-0.5 bg-black/5 border border-black/10 text-neutral-700 text-xs font-semibold rounded-full uppercase tracking-wider mb-6">
                {selectedConversation?.role}
              </span>
              <button
                onClick={() => navigate(`${basePath}/chat/${activeChat}`)}
                className="px-7 py-3 bg-black hover:bg-neutral-800 text-white rounded-xl text-sm font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <MessageCircle size={16} /> Open Conversation <ArrowRight size={16} />
              </button>
            </div>
          )}
        </div>

      </div>
    </div>
  )
}

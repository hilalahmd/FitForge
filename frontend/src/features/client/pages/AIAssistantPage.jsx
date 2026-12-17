import { useState, useRef, useEffect } from 'react'
import { Plus, Lock, MessageSquare, Menu, Bot, Trash2, ArrowUp, ChevronRight, Dumbbell, Apple, Flame, TrendingUp, X, AlertCircle } from 'lucide-react'
import { useAuth } from '../../../shared/context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useConfirm, useToast } from '../../../shared/context/ToastContext'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import Skeleton from '../../../shared/components/Skeleton'

const isPlanError = (err) => err?.status === 402 || err?.code === 'PLAN_REQUIRED'

// Clean Markdown Parser for AI output
const renderFormattedText = (text) => {
  if (!text) return null
  const lines = text.split('\n')
  return lines.map((line, index) => {
    const isListItem = line.trim().startsWith('* ') || line.trim().startsWith('- ')
    let content = line
    if (isListItem) content = content.replace(/^[*|-]\s/, '')

    // Replace **bold**
    const parts = content.split(/(\*\*.*?\*\*)/g)
    const formattedLine = parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i} className="text-neutral-950 font-bold">{part.slice(2, -2)}</strong>
      }
      return part
    })

    if (isListItem) {
      return (
        <div key={index} className="flex items-start gap-2.5 mt-1.5 ml-1">
          <span className="text-black font-black text-sm select-none leading-relaxed">•</span>
          <span className="flex-1 text-neutral-800 leading-relaxed">{formattedLine}</span>
        </div>
      )
    }

    return (
      <span key={index} className={line === '' ? 'block h-2' : 'text-neutral-800'}>
        {formattedLine}
        {index !== lines.length - 1 && line !== '' && <br />}
      </span>
    )
  })
}

export default function AIAssistantPage() {
  const navigate = useNavigate()
  const { subscriptionTier } = useAuth()
  const confirm = useConfirm()
  const toast = useToast()
  const [input, setInput] = useState('')
  const [started, setStarted] = useState(false)
  const [messages, setMessages] = useState([]) // { text, isUser, isError? }
  const [isLoading, setIsLoading] = useState(false)
  const [history, setHistory] = useState([])
  const [historyState, setHistoryState] = useState({ loading: true, error: null })
  const [historyKey, setHistoryKey] = useState(0)
  const [currentChatId, setCurrentChatId] = useState(null)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [remainingToday, setRemainingToday] = useState(null)
  const [planBlocked, setPlanBlocked] = useState(null)
  const messagesEndRef = useRef(null)

  // The assistant is part of the Wellness and Personal Training plans (feature ai_assistant).
  const isFree = subscriptionTier !== 'wellness' && subscriptionTier !== 'personal_training'
  const locked = isFree || Boolean(planBlocked)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  // ── Conversation list ──────────────────────────────────────────────────────
  useEffect(() => {
    if (isFree) return undefined
    let active = true
    apiClient.get('/ai/chat/history')
      .then(({ data }) => {
        if (!active) return
        setHistory(data.data || [])
        setHistoryState({ loading: false, error: null })
      })
      .catch((err) => {
        if (!active) return
        if (isPlanError(err)) setPlanBlocked(errorMessage(err))
        setHistoryState({ loading: false, error: errorMessage(err) })
      })
    return () => { active = false }
  }, [isFree, historyKey])

  const refreshHistory = () => setHistoryKey(k => k + 1)
  const retryHistory = () => {
    setHistoryState({ loading: true, error: null })
    refreshHistory()
  }

  // ── Open a saved conversation ──────────────────────────────────────────────
  const loadChat = async (chatId) => {
    setIsLoading(true)
    setStarted(true)
    setCurrentChatId(chatId)
    setMessages([])
    setMobileSidebarOpen(false)
    try {
      const { data } = await apiClient.get(`/ai/chat/history/${chatId}`)
      setMessages((data.data?.messages || []).map(m => ({ text: m.text, isUser: m.role === 'user' })))
    } catch (err) {
      if (isPlanError(err)) setPlanBlocked(errorMessage(err))
      setMessages([{ text: errorMessage(err), isUser: false, isError: true }])
    } finally {
      setIsLoading(false)
    }
  }

  const deleteChat = async (chatId) => {
    const ok = await confirm({
      title: 'Delete this conversation?',
      message: 'The conversation and its messages will be deleted permanently.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      type: 'danger'
    })
    if (!ok) return

    try {
      await apiClient.delete(`/ai/chat/history/${chatId}`)
      setHistory(prev => prev.filter(c => c._id !== chatId))
      if (currentChatId === chatId) {
        setStarted(false)
        setMessages([])
        setCurrentChatId(null)
      }
      toast.success('Conversation deleted')
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const startNewChat = () => {
    setStarted(false)
    setMessages([])
    setCurrentChatId(null)
    setMobileSidebarOpen(false)
  }

  const handleSendMessage = async (text) => {
    const message = text.trim()
    if (!message || isLoading || locked) return

    setStarted(true)
    setInput('')
    setMessages(prev => [...prev, { text: message, isUser: true }])
    setIsLoading(true)

    try {
      const { data } = await apiClient.post('/ai/chat', { message, ...(currentChatId ? { chatId: currentChatId } : {}) })
      setMessages(prev => [...prev, { text: data.answer, isUser: false }])
      if (typeof data.remainingToday === 'number') setRemainingToday(data.remainingToday)
      if (!currentChatId && data.chatId) {
        setCurrentChatId(data.chatId)
        refreshHistory()
      }
    } catch (err) {
      if (isPlanError(err)) setPlanBlocked(errorMessage(err))
      if (err.status === 429) setRemainingToday(0)
      // 429 = daily limit reached, 503 = assistant unavailable: show the server's message as a notice.
      setMessages(prev => [...prev, { text: errorMessage(err), isUser: false, isError: true }])
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="w-full h-[calc(100dvh-5.5rem)] max-w-7xl mx-auto p-3 sm:p-5 lg:p-6 flex flex-col font-sans">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="relative w-full h-full bg-white/95 backdrop-blur-2xl rounded-3xl border border-black/10 shadow-[0_20px_50px_rgba(0,0,0,0.06)] overflow-hidden flex flex-col md:flex-row"
      >
        {/* Plan lock overlay (402 / no coaching plan) */}
        {locked && (
          <div className="absolute inset-0 z-50 bg-white/80 backdrop-blur-xl flex flex-col items-center justify-center text-center p-6">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-16 h-16 rounded-2xl bg-black text-white flex items-center justify-center mb-5 shadow-xl"
            >
              <Lock size={28} strokeWidth={2} />
            </motion.div>
            <h3 className="text-2xl font-black text-neutral-950 mb-2 tracking-tight font-syne">
              FitForge AI needs a coaching plan
            </h3>
            <p className="text-neutral-600 max-w-md mb-8 leading-relaxed text-sm">
              {planBlocked || 'The AI assistant is included in the Wellness and Personal Training plans, with up to 60 messages a day. Ask about workouts, food and recovery.'}
            </p>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate('/plans')}
              className="px-8 py-3.5 bg-black hover:bg-neutral-800 text-white rounded-full text-sm font-bold shadow-lg transition-all cursor-pointer"
            >
              See plans
            </motion.button>
          </div>
        )}

        {/* ── Left Sidebar (History & New Chat) ── */}
        <div
          className={`
            fixed inset-y-0 left-0 z-40 w-72 bg-white md:bg-neutral-50/70 border-r border-black/[0.08] backdrop-blur-xl flex flex-col transition-transform duration-300 md:static md:translate-x-0 md:w-[270px] shrink-0
            ${mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          `}
        >
          {/* Top action: New Chat */}
          <div className="p-4 sm:p-5 border-b border-black/[0.06]">
            <button
              onClick={startNewChat}
              className="w-full py-3 px-4 bg-black hover:bg-neutral-800 text-white rounded-2xl text-sm font-semibold flex items-center justify-center gap-2.5 transition-all shadow-sm hover:shadow-md cursor-pointer group active:scale-[0.99]"
            >
              <Plus size={16} strokeWidth={2.5} className="group-hover:rotate-90 transition-transform duration-200" />
              <span>New Chat</span>
            </button>
          </div>

          {/* Chat history list */}
          <div className="flex-1 overflow-y-auto p-3 space-y-1 scrollbar-hide">
            <div className="px-2 py-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
              Recent Conversations
            </div>

            {historyState.loading && !isFree ? (
              <div className="space-y-2 px-1" aria-hidden="true">
                {[0, 1, 2].map(i => <Skeleton key={i} className="h-10 w-full" rounded="rounded-xl" />)}
              </div>
            ) : historyState.error && !planBlocked ? (
              <div className="text-center py-8 px-4 space-y-3" role="alert">
                <p className="text-xs text-neutral-500 font-medium">{historyState.error}</p>
                <button type="button" onClick={retryHistory} className="text-xs font-bold text-neutral-950 underline cursor-pointer">Retry</button>
              </div>
            ) : history.length > 0 ? (
              <ul className="space-y-1">
                {history.map((chat) => {
                  const isActive = currentChatId === chat._id
                  return (
                    <li
                      key={chat._id}
                      className={`group relative flex items-center rounded-xl border transition-all ${
                        isActive
                          ? 'bg-white border-black/10 text-neutral-950 font-semibold shadow-xs'
                          : 'border-transparent text-neutral-600 hover:bg-black/5 hover:text-neutral-950 font-medium'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => loadChat(chat._id)}
                        aria-current={isActive ? 'true' : undefined}
                        className="flex-1 min-w-0 text-left p-3 flex items-center gap-3 cursor-pointer"
                      >
                        <MessageSquare size={15} className={`shrink-0 ${isActive ? 'text-black' : 'text-neutral-400'}`} aria-hidden="true" />
                        <span className="text-[13px] truncate flex-1">{chat.title}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteChat(chat._id)}
                        aria-label={`Delete conversation: ${chat.title}`}
                        className="mr-2 p-1.5 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-all cursor-pointer md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 group-focus-within:opacity-100"
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="text-center py-8 px-4">
                <p className="text-xs text-neutral-400 font-medium">No previous conversations</p>
              </div>
            )}
          </div>
        </div>

        {/* Mobile sidebar overlay backdrop */}
        {mobileSidebarOpen && (
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-xs z-30 md:hidden"
            onClick={() => setMobileSidebarOpen(false)}
          />
        )}

        {/* ── Main Chat Container ── */}
        <div className="flex-1 flex flex-col relative bg-transparent min-w-0">
          {/* Header */}
          <header className="px-5 sm:px-8 py-4 flex items-center justify-between border-b border-black/[0.08] bg-white/80 backdrop-blur-md z-10 sticky top-0">
            <div className="flex items-center gap-3.5">
              <button
                onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
                className="md:hidden p-2 text-neutral-600 hover:text-black hover:bg-black/5 rounded-xl transition-colors cursor-pointer"
                aria-label="Toggle chat history"
              >
                <Menu size={18} />
              </button>
              <div className="flex items-center gap-2.5">
                <h2 className="font-syne font-black text-lg sm:text-xl text-neutral-950 tracking-tight flex items-center gap-2.5">
                  FitForge AI
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={startNewChat}
                className="text-xs font-bold text-neutral-700 hover:text-black hover:bg-black/5 px-3 py-1.5 rounded-xl border border-black/10 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">New chat</span>
              </button>

              {/* Close Button — Returns to Dashboard */}
              <button
                onClick={() => navigate('/dashboard')}
                aria-label="Close AI Assistant"
                className="w-8 h-8 rounded-full bg-black/5 hover:bg-black/10 text-neutral-800 hover:text-black flex items-center justify-center transition-all cursor-pointer border border-black/10 group"
                title="Close and return to Dashboard"
              >
                <X size={16} className="group-hover:rotate-90 transition-transform duration-200" />
              </button>
            </div>
          </header>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-8 flex flex-col relative scrollbar-hide">
            <AnimatePresence mode="wait">
              {!started ? (
                /* Welcome / Empty State */
                <motion.div
                  key="welcome"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.3 }}
                  className="flex-1 flex flex-col items-center justify-center max-w-2xl mx-auto w-full text-center py-6"
                >
                  {/* Minimal Luxury Black Box */}
                  <div className="w-16 h-16 bg-black text-white rounded-2xl flex items-center justify-center mb-6 shadow-xl relative">
                    <Bot size={30} strokeWidth={2} />
                  </div>

                  <h3 className="text-3xl sm:text-4xl font-black text-neutral-950 mb-3 tracking-tight font-syne">
                    How can I help you today?
                  </h3>
                  <p className="text-neutral-500 mb-10 text-sm sm:text-base max-w-md">
                    Ask anything about fitness routines, nutritional macro targets, workouts, or recovery.
                  </p>

                  {/* 4 Clean Minimal Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full">
                    {[
                      { icon: Dumbbell, title: 'Create a workout', desc: 'Custom hypertrophy or split routine' },
                      { icon: Apple, title: 'Build a diet plan', desc: 'Caloric targets & balanced macros' },
                      { icon: Flame, title: 'Calories in puttu', desc: 'Accurate Indian food nutritional info' },
                      { icon: TrendingUp, title: 'Progressive overload', desc: 'Strategies to break strength plateaus' }
                    ].map((chip, i) => {
                      const Icon = chip.icon
                      return (
                        <motion.button
                          key={i}
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => handleSendMessage(chip.title)}
                          disabled={locked || remainingToday === 0}
                          className="p-4 sm:p-5 flex items-center gap-3.5 bg-white hover:bg-neutral-50/80 border border-black/[0.08] hover:border-black/30 rounded-2xl transition-all shadow-xs hover:shadow-md text-left cursor-pointer group"
                        >
                          <div className="w-10 h-10 rounded-xl bg-neutral-100 border border-black/5 flex items-center justify-center text-ink-950 shrink-0 group-hover:scale-105 transition-transform">
                            <Icon size={18} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-neutral-900 group-hover:text-black truncate">
                              {chip.title}
                            </p>
                            <p className="text-xs text-neutral-500 truncate">
                              {chip.desc}
                            </p>
                          </div>
                          <ChevronRight size={16} className="text-neutral-400 group-hover:text-black group-hover:translate-x-0.5 transition-all shrink-0" />
                        </motion.button>
                      )
                    })}
                  </div>
                </motion.div>
              ) : (
                /* Conversation Messages */
                <div className="space-y-6 pb-28 sm:pb-24 max-w-3xl mx-auto w-full">
                  {messages.map((m, i) => (
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25 }}
                      key={i}
                      className={`flex gap-3 sm:gap-4 w-full ${m.isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      {!m.isUser && (
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 shadow-xs ${m.isError ? 'bg-black/10 text-neutral-800' : 'bg-black text-white'}`}>
                          {m.isError ? <AlertCircle size={16} aria-hidden="true" /> : <Bot size={16} strokeWidth={2} aria-hidden="true" />}
                        </div>
                      )}
                      <div
                        className={`px-5 py-3.5 sm:py-4 text-sm sm:text-[15px] leading-relaxed ${
                          m.isUser
                            ? 'bg-black text-white rounded-2xl rounded-tr-xs max-w-[85%] sm:max-w-[75%] shadow-sm break-words font-normal'
                            : m.isError
                              ? 'bg-black/[0.04] border border-black/10 text-neutral-800 rounded-2xl rounded-tl-xs w-full break-words'
                              : 'bg-white border border-black/[0.08] text-neutral-900 rounded-2xl rounded-tl-xs w-full shadow-xs break-words'
                        }`}
                        role={m.isError ? 'alert' : undefined}
                      >
                        <div className="whitespace-pre-wrap leading-relaxed">
                          {m.isUser || m.isError ? m.text : renderFormattedText(m.text)}
                        </div>
                      </div>
                    </motion.div>
                  ))}

                  {/* Loading indicator */}
                  {isLoading && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex gap-3 sm:gap-4 w-full justify-start items-center"
                    >
                      <div className="w-8 h-8 rounded-xl bg-black text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Bot size={16} strokeWidth={2} />
                      </div>
                      <div className="px-5 py-3.5 bg-white border border-black/[0.08] rounded-2xl rounded-tl-xs flex items-center gap-1.5 shadow-xs">
                        <div className="w-2 h-2 bg-neutral-900 rounded-full animate-bounce" />
                        <div className="w-2 h-2 bg-neutral-900 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }} />
                        <div className="w-2 h-2 bg-neutral-900 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }} />
                      </div>
                    </motion.div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* ── Input Area ── */}
          <div className="p-4 sm:p-6 bg-gradient-to-t from-white via-white/95 to-transparent absolute bottom-0 left-0 right-0 z-20">
            <div className="max-w-3xl mx-auto relative group">
              <div className="relative flex items-center bg-white border border-black/15 rounded-full pr-2 pl-5 sm:pl-6 py-1.5 focus-within:border-black focus-within:ring-1 focus-within:ring-black shadow-[0_10px_35px_rgba(0,0,0,0.08)] transition-all">
                <label htmlFor="ai-input" className="sr-only">Message FitForge AI</label>
                <input
                  id="ai-input"
                  type="text"
                  maxLength={1000}
                  placeholder={remainingToday === 0 ? 'Daily limit reached' : 'Message FitForge AI...'}
                  value={input}
                  disabled={locked || remainingToday === 0}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage(input)}
                  className="w-full bg-transparent py-2.5 sm:py-3 text-sm sm:text-[15px] text-neutral-950 placeholder:text-neutral-400 focus:outline-none font-medium"
                />
                <motion.button
                  whileTap={{ scale: 0.92 }}
                  onClick={() => handleSendMessage(input)}
                  disabled={isLoading || !input.trim() || locked || remainingToday === 0}
                  className="p-3 min-w-[42px] min-h-[42px] flex items-center justify-center bg-black hover:bg-neutral-800 disabled:bg-neutral-100 disabled:text-neutral-400 text-white rounded-full transition-all shadow-md disabled:shadow-none cursor-pointer shrink-0"
                  aria-label="Send message"
                >
                  <ArrowUp size={18} strokeWidth={2.5} />
                </motion.button>
              </div>
              <div className="text-center mt-2.5">
                <span className="text-xs font-medium text-neutral-400">
                  {remainingToday != null && `${remainingToday} ${remainingToday === 1 ? 'message' : 'messages'} left today · `}
                  FitForge AI can make mistakes. Check important information with your coach.
                </span>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  )
}

import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Users, DollarSign, CalendarDays, MessageSquare, Video, ArrowRight, TrendingUp, X, Reply, CheckCircle2, ChevronRight } from 'lucide-react'
import API from '../../../shared/utils/api'
import { useAuth } from '../../../shared/context/AuthContext'
import { PageHeader, LabelBox, MetaCorner, StatTile } from '../../../shared/components/EditorialPrimitives'
import Modal from '../../../shared/components/Modal'
import EmptyState from '../../../shared/components/EmptyState'

export default function TrainerDashboardPage() {
  const navigate = useNavigate()
  const { role } = useAuth()
  const [dashboardStats, setDashboardStats] = useState({
    activeClients: 0,
    unreadMessages: 0,
    upcomingSessions: 0,
    earnings: 0,
    recentMessages: []
  })

  // Modal States
  const [showUnreadModal, setShowUnreadModal] = useState(false)
  const [unreadList, setUnreadList] = useState([])
  const [loadingUnread, setLoadingUnread] = useState(false)

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch(`${API}/trainers/dashboard-stats`, { credentials: 'include' })
        const data = await res.json()
        if (data.success) {
          setDashboardStats(data.stats)
        }
      } catch (error) {
        console.error("Failed to load trainer dashboard stats:", error)
      }
    }
    fetchStats()
  }, [])

  const handleOpenUnreadModal = async () => {
    if (dashboardStats.unreadMessages === 0) return
    setShowUnreadModal(true)
    setLoadingUnread(true)
    try {
      const res = await fetch(`${API}/trainers/unread-messages`, { credentials: 'include' })
      const data = await res.json()
      if (data.success) {
        setUnreadList(data.unreadMessages || [])
      }
    } catch (error) {
      console.error("Failed to fetch unread messages", error)
    } finally {
      setLoadingUnread(false)
    }
  }

  const handleReply = async (senderId) => {
    try {
      await fetch(`${API}/chat/mark-read/${senderId}`, { method: 'PUT', credentials: 'include' })
      navigate(`/trainer/chat/${senderId}`)
    } catch (error) {
      console.error("Failed to mark as read", error)
    }
  }

  const stats = [
    { label: 'Active Clients', value: dashboardStats.activeClients.toString(), sublabel: 'Assigned athletes' },
    { label: 'Unread Messages', value: dashboardStats.unreadMessages.toString(), sublabel: 'Awaiting replies', isActionable: dashboardStats.unreadMessages > 0 },
    ...(role !== 'wellness_coach' ? [{ label: 'Upcoming Sessions', value: dashboardStats.upcomingSessions.toString(), sublabel: 'Confirmed calls today' }] : []),
    { label: 'Earnings Balance', value: `₹${dashboardStats.earnings}`, sublabel: 'Available to withdraw' },
  ]

  const upcomingSessions = dashboardStats.upcomingSessionsList || []

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20 pt-2">
      <PageHeader
        eyebrow="COACH OPERATIONS"
        title="Trainer Dashboard"
        callout="Athletic performance, upcoming sessions & client queue"
        action={<MetaCorner section="OPERATIONS DESK" counter="ACTIVE" />}
      />

      {/* Top Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s, i) => (
          <div
            key={i}
            onClick={s.isActionable ? handleOpenUnreadModal : undefined}
            className={s.isActionable ? 'cursor-pointer hover:scale-[1.01] transition-transform' : ''}
          >
            <StatTile
              label={s.label}
              value={s.value}
              sublabel={s.sublabel}
            />
          </div>
        ))}
      </div>

      {/* Two Column Layout for Sessions and Messages */}
      <div className={`grid lg:grid-cols-${role === 'wellness_coach' ? '1' : '2'} gap-6`}>
        {/* Upcoming Video Sessions */}
        {role !== 'wellness_coach' && (
          <div className="glass-l2 rounded-panel p-6 flex flex-col space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h2 className="text-sm font-bold text-ink-950 uppercase tracking-wider">
                  Today's Live Sessions
                </h2>
                <p className="text-xs text-ink-500">Upcoming WebRTC appointments</p>
              </div>
              <Link
                to="/trainer/schedule"
                className="text-xs font-bold text-ink-950 hover:underline flex items-center gap-1"
              >
                Schedule <ArrowRight size={13} />
              </Link>
            </div>

            <div className="space-y-3 flex-1">
              {upcomingSessions.length === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title="No sessions today"
                  description="You have no confirmed video appointments scheduled for today."
                />
              ) : (
                upcomingSessions.map((session, i) => (
                  <div
                    key={i}
                    className="glass-tile p-3.5 rounded-tile flex items-center justify-between transition-all hover:bg-white/80"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-full bg-ink-950 text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {session.time ? session.time.split(':')[0] : 'S'}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-ink-950">{session.client}</h4>
                        <p className="text-xs text-ink-500 mt-0.5">{session.type} • {session.duration}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => navigate('/trainer/schedule')}
                      className="btn-primary text-xs py-1.5 px-3"
                    >
                      Join
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Unread Messages */}
        <div className="glass-l2 rounded-panel p-6 flex flex-col space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div>
              <h2 className="text-sm font-bold text-ink-950 uppercase tracking-wider">
                Unread Messages
              </h2>
              <p className="text-xs text-ink-500">Recent inbound athlete inquiries</p>
            </div>
            <Link
              to="/trainer/chat"
              className="text-xs font-bold text-ink-950 hover:underline flex items-center gap-1"
            >
              Inbox <ArrowRight size={13} />
            </Link>
          </div>

          <div className="space-y-3 flex-1">
            {(!dashboardStats.recentMessages || dashboardStats.recentMessages.length === 0) ? (
              <EmptyState
                icon={MessageSquare}
                title="All caught up"
                description="No unread messages from your assigned clients."
              />
            ) : (
              dashboardStats.recentMessages.map((msg, i) => {
                const time = new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                const clientName = msg.senderId?.name || 'Client'
                const clientId = msg.senderId?._id || msg.senderId

                return (
                  <div
                    key={i}
                    onClick={() => handleReply(clientId)}
                    className="glass-tile p-3.5 rounded-tile flex gap-3.5 cursor-pointer hover:bg-white/80 transition-all"
                  >
                    <div className="w-9 h-9 rounded-full bg-ink-950 text-white font-bold text-xs flex items-center justify-center shrink-0">
                      {clientName.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <h4 className="text-sm font-bold text-ink-950 truncate">{clientName}</h4>
                        <span className="text-[11px] text-ink-500 font-medium shrink-0 ml-2">{time}</span>
                      </div>
                      <p className="text-xs text-ink-500 line-clamp-1">{msg.text}</p>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Unread Messages Modal */}
      <Modal
        isOpen={showUnreadModal}
        onClose={() => setShowUnreadModal(false)}
        title="Unread Messages Queue"
      >
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {loadingUnread ? (
            <div className="py-8 text-center text-xs text-ink-500">
              Loading unread messages...
            </div>
          ) : unreadList.length === 0 ? (
            <div className="py-8 text-center text-xs text-ink-500">
              No unread messages.
            </div>
          ) : (
            unreadList.map((msg) => {
              const sender = msg.senderId
              const time = new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              return (
                <div
                  key={msg._id}
                  className="glass-tile p-3.5 rounded-tile flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-ink-950 text-white font-bold text-xs flex items-center justify-center">
                        {sender?.name?.charAt(0) || 'U'}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-ink-950">{sender?.name || 'Unknown User'}</h4>
                        <span className="text-[10px] text-ink-500">{time}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleReply(sender._id)}
                      className="btn-primary text-[11px] py-1 px-3"
                    >
                      <Reply size={12} className="mr-1" /> Reply
                    </button>
                  </div>
                  <p className="text-xs text-ink-700 pl-10">{msg.text}</p>
                </div>
              )
            })
          )}
        </div>
      </Modal>
    </div>
  )
}

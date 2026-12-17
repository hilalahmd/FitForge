import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarDays, MessageSquare, ArrowRight, Reply, Inbox } from 'lucide-react'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { useAuth } from '../../../shared/context/AuthContext'
import { useSocket } from '../../../shared/context/SocketContext'
import { PageHeader, StatTile } from '../../../shared/components/EditorialPrimitives'
import Modal from '../../../shared/components/Modal'
import EmptyState from '../../../shared/components/EmptyState'
import Avatar from '../../../shared/components/Avatar'
import Button from '../../../shared/components/Button'
import Skeleton, { SkeletonStat } from '../../../shared/components/Skeleton'
import LoadError from '../components/LoadError'
import { formatINR, formatInZone, sessionJoinState } from '../utils/coach'

// Static class names so Tailwind generates them (it cannot see interpolated names).
const STAT_GRID = { 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4' }

const timeLabel = (iso) => new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

export default function TrainerDashboardPage() {
  const navigate = useNavigate()
  const socket = useSocket()
  const { user } = useAuth()
  const isTrainer = user?.role === 'trainer' // wellness coaches never have live sessions

  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [pendingRequests, setPendingRequests] = useState([])
  const [requestsError, setRequestsError] = useState(null)

  const [showUnreadModal, setShowUnreadModal] = useState(false)
  const [unreadList, setUnreadList] = useState([])
  const [loadingUnread, setLoadingUnread] = useState(false)
  const [unreadError, setUnreadError] = useState(null)

  const [reloadKey, setReloadKey] = useState(0)
  const reload = useCallback(() => setReloadKey(k => k + 1), [])

  useEffect(() => {
    let alive = true
    const run = async () => {
      try {
        const { data } = await apiClient.get('/trainers/dashboard-stats')
        if (!alive) return
        setStats(data.stats || null)
        setError(null)
      } catch (err) {
        if (alive) setError(err)
      } finally {
        if (alive) setLoading(false)
      }
    }
    const runRequests = async () => {
      if (!isTrainer) return
      try {
        const { data } = await apiClient.get('/schedule/bookings/incoming', { params: { status: 'pending' } })
        if (!alive) return
        setPendingRequests((data.data || []).filter(b => b.slotId))
        setRequestsError(null)
      } catch (err) {
        if (alive) setRequestsError(err)
      }
    }
    run()
    runRequests()
    return () => { alive = false }
  }, [reloadKey, isTrainer])

  // New or cancelled booking requests change the counts shown here.
  useEffect(() => {
    if (!socket || !isTrainer) return
    socket.on('booking_requested', reload)
    socket.on('booking_cancelled', reload)
    return () => {
      socket.off('booking_requested', reload)
      socket.off('booking_cancelled', reload)
    }
  }, [socket, isTrainer, reload])

  const retry = () => {
    setLoading(true)
    setError(null)
    reload()
  }

  const loadUnread = async () => {
    setLoadingUnread(true)
    setUnreadError(null)
    try {
      const { data } = await apiClient.get('/trainers/unread-messages')
      setUnreadList(data.unreadMessages || [])
    } catch (err) {
      setUnreadError(err)
    } finally {
      setLoadingUnread(false)
    }
  }

  const openUnread = () => {
    setShowUnreadModal(true)
    loadUnread()
  }

  const handleReply = async (senderId) => {
    if (!senderId) return
    try {
      await apiClient.put(`/chat/mark-read/${senderId}`)
    } catch {
      // Opening the conversation matters more than the read receipt; the chat page marks it read too.
    }
    navigate(`/trainer/chat/${senderId}`)
  }

  if (error) {
    return (
      <div className="max-w-6xl mx-auto space-y-6 pb-20 pt-2">
        <PageHeader eyebrow="COACH OPERATIONS" title="Coach Dashboard" />
        <LoadError error={error} onRetry={retry} title="Could not load your dashboard" />
      </div>
    )
  }

  const tiles = stats ? [
    { label: 'Active Clients', value: String(stats.activeClients ?? 0), subtext: 'Clients assigned to you' },
    {
      label: 'Unread Messages',
      value: String(stats.unreadMessages ?? 0),
      subtext: stats.unreadMessages > 0 ? 'Select to read them' : 'All caught up',
      onClick: stats.unreadMessages > 0 ? openUnread : undefined
    },
    ...(isTrainer ? [{ label: 'Upcoming Sessions', value: String(stats.upcomingSessions ?? 0), subtext: 'Accepted bookings ahead' }] : []),
    { label: 'Earnings This Month', value: formatINR(stats.earnings), subtext: `After commission · ${formatINR(stats.balance)} available` }
  ] : []

  const upcomingSessions = stats?.upcomingSessionsList || []
  const recentMessages = stats?.recentMessages || []

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20 pt-2">
      <PageHeader
        eyebrow="COACH OPERATIONS"
        title="Coach Dashboard"
        callout={isTrainer ? 'Your clients, live sessions and messages at a glance' : 'Your clients and messages at a glance'}
      />

      {/* Top stats */}
      <div className={`grid grid-cols-2 ${STAT_GRID[isTrainer ? 4 : 3]} gap-4`}>
        {loading
          ? Array.from({ length: isTrainer ? 4 : 3 }).map((_, i) => <SkeletonStat key={i} />)
          : tiles.map((s) => (s.onClick ? (
            <button
              key={s.label}
              type="button"
              onClick={s.onClick}
              aria-label={`${s.label}: ${s.value}. Show unread messages`}
              className="text-left rounded-[24px] hover:scale-[1.01] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
            >
              <StatTile label={s.label} value={s.value} subtext={s.subtext} />
            </button>
          ) : (
            <StatTile key={s.label} label={s.label} value={s.value} subtext={s.subtext} />
          )))}
      </div>

      <div className={`grid ${isTrainer ? 'lg:grid-cols-2' : 'lg:grid-cols-1'} gap-6`}>
        {/* Live sessions (trainers only) */}
        {isTrainer && (
          <div className="glass-l2 rounded-panel p-6 flex flex-col space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h2 className="text-sm font-bold text-ink-950 uppercase tracking-wider">Upcoming Live Sessions</h2>
                <p className="text-xs text-ink-500">Next accepted bookings</p>
              </div>
              <Link to="/trainer/schedule" className="text-xs font-bold text-ink-950 hover:underline flex items-center gap-1">
                Schedule <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>

            <div className="space-y-3 flex-1">
              {loading ? (
                <>
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </>
              ) : upcomingSessions.length === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title="No upcoming sessions"
                  description="Accepted bookings will show up here."
                />
              ) : (
                upcomingSessions.map((session) => {
                  const join = sessionJoinState(session.startTime, session.endTime)
                  return (
                    <div key={session.slotId} className="glass-tile p-3.5 rounded-tile flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <Avatar name={session.client} size="md" />
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-ink-950 truncate">{session.client}</h3>
                          <p className="text-xs text-ink-500 mt-0.5">
                            {formatInZone(session.startTime, session.timezone, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            {session.timezone ? ` (${session.timezone})` : ''}
                          </p>
                        </div>
                      </div>
                      <Button
                        size="xs"
                        variant={join.canJoin ? 'primary' : 'secondary'}
                        disabled={!join.canJoin}
                        onClick={() => navigate(`/trainer/video/${session.slotId}`)}
                      >
                        {join.label}
                      </Button>
                    </div>
                  )
                })
              )}

              {!loading && (requestsError ? (
                <p className="text-xs text-[#B42318]">{errorMessage(requestsError)}</p>
              ) : pendingRequests.length > 0 && (
                <div className="pt-3 border-t border-line space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="eyebrow text-ink-500">Requests waiting for you ({pendingRequests.length})</span>
                    <Link to="/trainer/schedule" className="text-xs font-bold text-ink-950 hover:underline">Review</Link>
                  </div>
                  {pendingRequests.slice(0, 3).map((b) => (
                    <div key={b._id} className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink-950 truncate">{b.clientId?.name || 'Client'}</span>
                      <span className="text-ink-500 shrink-0 ml-2">
                        {formatInZone(b.slotId.startTime, b.slotId.timezone, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent messages */}
        <div className="glass-l2 rounded-panel p-6 flex flex-col space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div>
              <h2 className="text-sm font-bold text-ink-950 uppercase tracking-wider">Recent Messages</h2>
              <p className="text-xs text-ink-500">Latest messages from your clients</p>
            </div>
            <Link to="/trainer/chat" className="text-xs font-bold text-ink-950 hover:underline flex items-center gap-1">
              Inbox <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>

          <div className="space-y-3 flex-1">
            {loading ? (
              <>
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </>
            ) : recentMessages.length === 0 ? (
              <EmptyState icon={MessageSquare} title="No messages yet" description="Messages from your clients will show up here." />
            ) : (
              recentMessages.map((msg) => {
                const clientName = msg.senderId?.name || 'Client'
                const clientId = msg.senderId?._id || msg.senderId
                return (
                  <button
                    key={msg._id}
                    type="button"
                    onClick={() => handleReply(clientId)}
                    className="w-full text-left glass-tile p-3.5 rounded-tile flex gap-3.5 hover:bg-white/80 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
                  >
                    <Avatar src={msg.senderId?.avatar} name={clientName} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-sm font-bold text-ink-950 truncate">
                          {clientName}
                          {!msg.isRead && <span className="sr-only"> (unread)</span>}
                        </span>
                        <span className="text-xs text-ink-500 font-medium shrink-0 ml-2">{timeLabel(msg.createdAt)}</span>
                      </div>
                      <p className={`text-xs line-clamp-1 ${msg.isRead ? 'text-ink-500' : 'text-ink-950 font-semibold'}`}>{msg.text}</p>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>
      </div>

      <Modal isOpen={showUnreadModal} onClose={() => setShowUnreadModal(false)} title="Unread Messages">
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {loadingUnread ? (
            <>
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </>
          ) : unreadError ? (
            <div className="py-6 text-center space-y-3">
              <p className="text-sm text-[#B42318]">{errorMessage(unreadError)}</p>
              <Button size="sm" variant="secondary" onClick={loadUnread}>Retry</Button>
            </div>
          ) : unreadList.length === 0 ? (
            <EmptyState icon={Inbox} title="No unread messages" description="You have read everything." />
          ) : (
            unreadList.map((msg) => {
              const sender = msg.senderId
              return (
                <div key={msg._id} className="glass-tile p-3.5 rounded-tile flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Avatar src={sender?.avatar} name={sender?.name || 'Client'} size="sm" />
                      <div>
                        <p className="text-xs font-bold text-ink-950">{sender?.name || 'Client'}</p>
                        <span className="text-xs text-ink-500">{timeLabel(msg.createdAt)}</span>
                      </div>
                    </div>
                    <Button size="xs" variant="primary" onClick={() => handleReply(sender?._id)}>
                      <Reply size={12} className="mr-1" aria-hidden="true" /> Reply
                    </Button>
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

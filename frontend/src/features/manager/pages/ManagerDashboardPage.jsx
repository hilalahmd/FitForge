import { useState, useEffect } from 'react'
import { AlertCircle, Clock, Search, Bell, Send, UserX, X, CheckCircle, ChevronRight } from 'lucide-react'
import { useAuth } from '../../../shared/context/AuthContext'
import { useNavigate, Link } from 'react-router-dom'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, StatTile, StatusPill } from '../../../shared/components/EditorialPrimitives'
import Card from '../../../shared/components/Card'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import { Input, Textarea } from '../../../shared/components/Input'

export default function ManagerDashboardPage() {
  const [stats, setStats] = useState({
    pendingReportsCount: 0,
    recentReports: [],
    inactiveUsers: [],
    trainerStats: { pending: 0, approved: 0, rejected: 0 }
  })
  const [loading, setLoading] = useState(true)
  const { user } = useAuth()
  const navigate = useNavigate()
  
  // Notification Modal State
  const [showNotifyModal, setShowNotifyModal] = useState(false)
  const [notifyUser, setNotifyUser] = useState(null)
  const [notifyTitle, setNotifyTitle] = useState('We miss you at FitForge!')
  const [notifyBody, setNotifyBody] = useState('Come back and crush your fitness goals. Your coach is waiting!')
  const [isSending, setIsSending] = useState(false)
  const [notificationSuccess, setNotificationSuccess] = useState(false)

  useEffect(() => {
    fetchStats()
  }, [])

  const fetchStats = async () => {
    try {
      const res = await fetch(`${API}/managers/dashboard`, { credentials: 'include' })
      const data = await res.json()
      if (res.ok) {
        setStats(data)
      }
    } catch (error) {
      console.error('Failed to fetch dashboard stats', error)
    } finally {
      setLoading(false)
    }
  }

  const handleNotifyClick = (targetUser) => {
    setNotifyUser(targetUser)
    setNotificationSuccess(false)
    setShowNotifyModal(true)
  }

  const handleSendNotification = async (e) => {
    e.preventDefault()
    setIsSending(true)
    try {
      const res = await fetch(`${API}/managers/notify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          userId: notifyUser._id,
          title: notifyTitle,
          body: notifyBody
        })
      })
      if (res.ok) {
        setNotificationSuccess(true)
        setTimeout(() => setShowNotifyModal(false), 1200)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-['Inter_Tight'] text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="SUPERVISORY COMMAND"
        title="Manager Desk"
        subtitle="Operations monitoring, compliance complaints, trainer queues, and client retention."
      />

      {/* 4 Stat Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <StatTile
          label="Pending Incident Reports"
          value={loading ? '...' : stats.pendingReportsCount}
          meta="REQUIRES AUDIT"
        />
        <StatTile
          label="Pending Coach Applications"
          value={loading ? '...' : (stats.trainerStats?.pending || 0)}
          meta="GATEWAY QUEUE"
        />
        <StatTile
          label="Active Verified Coaches"
          value={loading ? '...' : (stats.trainerStats?.approved || 0)}
          meta="ON DUTY"
        />
        <StatTile
          label="At-Risk Inactive Clients"
          value={loading ? '...' : (stats.inactiveUsers?.length || 0)}
          meta="RE-ENGAGE"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
        {/* Recent Reports Queue */}
        <Card className="p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-black/10 pb-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#55595F]">INCIDENT AUDIT</span>
              <h3 className="text-lg font-bold text-[#0B0B0C]">Flagged Reports</h3>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => navigate('/manager/reports')}
              className="text-xs"
            >
              All Reports <ChevronRight size={14} />
            </Button>
          </div>

          {loading ? (
            <p className="text-sm text-[#55595F] text-center py-8">Loading reports...</p>
          ) : (!stats.recentReports || stats.recentReports.length === 0) ? (
            <div className="text-center py-12 space-y-2">
              <p className="text-sm font-bold text-[#0B0B0C]">Clean record</p>
              <p className="text-xs text-[#55595F]">No pending client complaints or trainer violations logged.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {stats.recentReports.slice(0, 5).map((r) => (
                <div key={r._id} className="p-4 rounded-2xl glass-l1 border border-black/10 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-sm text-[#0B0B0C]">{r.reason || 'Client Grievance'}</p>
                    <p className="text-xs text-[#55595F]">Reported by {r.reportedBy?.name || 'Client'}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate('/manager/reports')}
                    className="text-xs py-1.5 px-3"
                  >
                    Investigate
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Inactive Clients Retention Queue */}
        <Card className="p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-black/10 pb-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#55595F]">RETENTION PIPELINE</span>
              <h3 className="text-lg font-bold text-[#0B0B0C]">Inactive Members (14+ Days)</h3>
            </div>
            <span className="text-xs font-bold text-[#55595F]">
              {stats.inactiveUsers?.length || 0} Clients
            </span>
          </div>

          {loading ? (
            <p className="text-sm text-[#55595F] text-center py-8">Auditing activity records...</p>
          ) : (!stats.inactiveUsers || stats.inactiveUsers.length === 0) ? (
            <div className="text-center py-12 space-y-2">
              <p className="text-sm font-bold text-[#0B0B0C]">High Engagement</p>
              <p className="text-xs text-[#55595F]">All active clients have logged sessions within the past fortnight.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {stats.inactiveUsers.slice(0, 5).map((u) => (
                <div key={u._id} className="p-4 rounded-2xl glass-l1 border border-black/10 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-sm text-[#0B0B0C]">{u.name}</p>
                    <p className="text-xs text-[#55595F]">{u.email}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => handleNotifyClick(u)}
                    className="text-xs py-1.5 px-3 flex items-center gap-1.5"
                  >
                    <Send size={12} /> Ping Client
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Re-engagement Notification Modal */}
      <Modal
        isOpen={showNotifyModal}
        onClose={() => setShowNotifyModal(false)}
        title="Send Re-engagement Reminder"
      >
        {notificationSuccess ? (
          <div className="py-8 text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-black/5 border border-black/10 flex items-center justify-center mx-auto text-[#067647]">
              <CheckCircle size={24} />
            </div>
            <p className="font-bold text-sm text-[#0B0B0C]">Notification Transmitted</p>
            <p className="text-xs text-[#55595F]">Direct push message sent to {notifyUser?.name}.</p>
          </div>
        ) : (
          <form onSubmit={handleSendNotification} className="space-y-4">
            <p className="text-xs text-[#55595F]">
              Send an encouraging motivational nudge to {notifyUser?.name}.
            </p>

            <Input
              label="Subject Line"
              value={notifyTitle}
              onChange={(e) => setNotifyTitle(e.target.value)}
              required
            />

            <Textarea
              label="Notification Body"
              rows={3}
              value={notifyBody}
              onChange={(e) => setNotifyBody(e.target.value)}
              required
            />

            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowNotifyModal(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={isSending}
              >
                {isSending ? 'Transmitting...' : 'Dispatch Notification'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}

import { useState } from 'react'
import { Send, ChevronRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { PageHeader, StatTile } from '../../../shared/components/EditorialPrimitives'
import Card from '../../../shared/components/Card'
import Button from '../../../shared/components/Button'
import Avatar from '../../../shared/components/Avatar'
import Skeleton, { SkeletonStat } from '../../../shared/components/Skeleton'
import { useApiData } from '../../admin/utils/useApiData'
import { formatDate, timeAgo } from '../../admin/utils/format'
import NotifyModal from '../../admin/components/NotifyModal'
import ErrorPanel from '../../admin/components/ErrorPanel'

const INACTIVE_LIMIT = 20 // the API returns at most 20 inactive clients

export default function ManagerDashboardPage() {
  const navigate = useNavigate()
  const { data: stats, error, loading, reload } = useApiData('/managers/dashboard')
  const [notifyTarget, setNotifyTarget] = useState(null)

  const inactive = stats?.inactiveUsers || []
  const recentReports = stats?.recentReports || []
  const inactiveCount = inactive.length >= INACTIVE_LIMIT ? `${INACTIVE_LIMIT}+` : String(inactive.length)

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-sans text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="SUPERVISORY COMMAND"
        title="Manager Desk"
        subtitle="Open reports, the coach application queue, and clients who have gone quiet."
      />

      {error ? (
        <ErrorPanel error={error} title="Could not load the dashboard" onRetry={reload} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {loading ? (
              <>
                <SkeletonStat />
                <SkeletonStat />
                <SkeletonStat />
                <SkeletonStat />
              </>
            ) : (
              <>
                <StatTile label="Open reports" value={stats.pendingReportsCount || 0} subtext="Waiting for a decision" />
                <StatTile label="Coach applications" value={stats.trainerStats?.pending || 0} subtext="Waiting for review" />
                <StatTile
                  label="Approved coaches"
                  value={stats.trainerStats?.approved || 0}
                  subtext={stats.trainerStats?.suspended ? `${stats.trainerStats.suspended} suspended` : 'None suspended'}
                />
                <StatTile label="Inactive clients" value={inactiveCount} subtext="No activity for 10+ days" />
              </>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
            <Card className="p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between border-b border-black/10 pb-4">
                <div>
                  <span className="text-[12px] font-bold uppercase tracking-widest text-[#55595F]">OPEN REPORTS</span>
                  <h3 className="text-lg font-bold text-[#0B0B0C]">Latest reports about coaches</h3>
                </div>
                <Button size="sm" variant="secondary" onClick={() => navigate('/manager/reports')} className="text-xs">
                  All reports <ChevronRight size={14} aria-hidden="true" />
                </Button>
              </div>

              {loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-16" />
                  <Skeleton className="h-16" />
                  <Skeleton className="h-16" />
                </div>
              ) : recentReports.length === 0 ? (
                <div className="text-center py-12 space-y-2">
                  <p className="text-sm font-bold text-[#0B0B0C]">No open reports</p>
                  <p className="text-xs text-[#55595F]">Nothing is waiting for review.</p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {recentReports.map((r) => (
                    <li key={r._id} className="p-4 rounded-2xl glass-l1 border border-black/10 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#0B0B0C]">{r.reason}</p>
                        <p className="text-xs text-[#55595F]">
                          About {r.reportedTrainer?.userId?.name || 'a coach'} · from {r.reporter?.name || 'a client'} · {formatDate(r.createdAt)}
                        </p>
                      </div>
                      <Button size="sm" variant="secondary" onClick={() => navigate('/manager/reports')} className="text-xs py-1.5 px-3 shrink-0">
                        Review
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between border-b border-black/10 pb-4">
                <div>
                  <span className="text-[12px] font-bold uppercase tracking-widest text-[#55595F]">RETENTION</span>
                  <h3 className="text-lg font-bold text-[#0B0B0C]">Inactive clients (10+ days)</h3>
                </div>
                {!loading && <span className="text-xs font-bold text-[#55595F]">{inactiveCount} clients</span>}
              </div>

              {loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-16" />
                  <Skeleton className="h-16" />
                  <Skeleton className="h-16" />
                </div>
              ) : inactive.length === 0 ? (
                <div className="text-center py-12 space-y-2">
                  <p className="text-sm font-bold text-[#0B0B0C]">No inactive clients</p>
                  <p className="text-xs text-[#55595F]">Every client has been active in the last 10 days.</p>
                </div>
              ) : (
                <ul className="space-y-3 max-h-[28rem] overflow-y-auto pr-1">
                  {inactive.map((u) => (
                    <li key={u._id} className="p-4 rounded-2xl glass-l1 border border-black/10 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={u.name} size="sm" />
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-[#0B0B0C] truncate">{u.name}</p>
                          <p className="text-xs text-[#55595F] truncate">Last active: {timeAgo(u.lastActive)} · {u.email}</p>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => setNotifyTarget({ _id: u._id, name: u.name })}
                        className="text-xs py-1.5 px-3 flex items-center gap-1.5 shrink-0"
                        aria-label={`Send a notification to ${u.name}`}
                      >
                        <Send size={12} aria-hidden="true" /> Notify
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}

      <NotifyModal
        isOpen={Boolean(notifyTarget)}
        target={notifyTarget}
        onClose={() => setNotifyTarget(null)}
        defaultTitle="We miss you at FitForge"
        defaultBody="It has been a while since your last visit. Log a workout or check in with your coach today."
      />
    </div>
  )
}

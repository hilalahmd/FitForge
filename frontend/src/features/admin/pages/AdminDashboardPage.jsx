import { useState } from 'react'
import { ChevronRight, ArrowUpRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { PageHeader, StatTile, StatusPill } from '../../../shared/components/EditorialPrimitives'
import Card from '../../../shared/components/Card'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import Avatar from '../../../shared/components/Avatar'
import Skeleton, { SkeletonStat } from '../../../shared/components/Skeleton'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { useToast } from '../../../shared/context/ToastContext'
import { useApiData } from '../utils/useApiData'
import { formatDate, formatINR, roleLabel, tierLabel } from '../utils/format'
import ErrorPanel from '../components/ErrorPanel'

const STREAMS = {
  commission: {
    title: 'Client plan fees',
    help: 'The platform fee kept from client coaching plans (wellness and personal training).',
    match: (tx) => tx.planTier !== 'platform_subscription'
  },
  subscription: {
    title: 'Coach platform subscriptions',
    help: 'Monthly platform subscriptions paid by coaches.',
    match: (tx) => tx.planTier === 'platform_subscription'
  }
}

export default function AdminDashboardPage() {
  const navigate = useNavigate()
  const toast = useToast()

  const dashboard = useApiData('/admin/dashboard')
  const pending = useApiData('/admin/trainers', { status: 'pending' })
  const stats = dashboard.data
  const pendingTrainers = pending.data?.data || []

  const [approvingId, setApprovingId] = useState(null)
  const [txStream, setTxStream] = useState(null) // 'commission' | 'subscription'
  const [tx, setTx] = useState({ loading: false, error: null, items: [] })

  const openTxModal = async (stream) => {
    setTxStream(stream)
    setTx({ loading: true, error: null, items: [] })
    try {
      const { data } = await apiClient.get('/admin/revenue')
      setTx({ loading: false, error: null, items: (data.transactions || []).filter(STREAMS[stream].match) })
    } catch (err) {
      setTx({ loading: false, error: err, items: [] })
    }
  }

  const handleApprove = async (trainer) => {
    setApprovingId(trainer._id)
    try {
      const { data } = await apiClient.put(`/admin/trainers/${trainer._id}/approve`)
      toast.success(data.message || 'Coach approved')
      pending.mutate((prev) => (prev ? { ...prev, data: (prev.data || []).filter((t) => t._id !== trainer._id) } : prev))
      dashboard.reload()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setApprovingId(null)
    }
  }

  const monthly = stats?.monthlyRevenue || 0
  const commissionShare = monthly > 0 ? Math.round(((stats?.commissionRevenue || 0) / monthly) * 100) : 0

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-sans text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="SYSTEM OVERVIEW"
        title="Admin Console"
        subtitle="Accounts, coach applications, payouts and this month's platform revenue."
      />

      {dashboard.error ? (
        <ErrorPanel error={dashboard.error} title="Could not load the dashboard" onRetry={dashboard.reload} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {dashboard.loading ? (
            <>
              <SkeletonStat />
              <SkeletonStat />
              <SkeletonStat />
              <SkeletonStat />
            </>
          ) : (
            <>
              <StatTile label="Clients" value={(stats.totalUsers || 0).toLocaleString()} subtext="Client accounts" />
              <StatTile label="Active coaches" value={(stats.activeTrainers || 0).toLocaleString()} subtext="Approved trainers and wellness coaches" />
              <StatTile label="Coach applications" value={(stats.pendingTrainers || 0).toLocaleString()} subtext="Waiting for review" />
              <StatTile label="Payout requests" value={(stats.pendingPayouts || 0).toLocaleString()} subtext="Waiting for a decision" />
            </>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <span className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#55595F]">THIS MONTH (UTC)</span>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0B0B0C] mt-0.5">Platform revenue</h2>
              </div>
              {!dashboard.loading && stats && (
                <p className="text-sm text-[#55595F]">
                  <span className="font-black text-[#0B0B0C] text-lg">{formatINR(monthly)}</span> kept from {formatINR(stats.grossVolume)} paid in total
                </p>
              )}
            </div>

            {dashboard.loading ? (
              <div className="space-y-3">
                <Skeleton className="h-4 w-full rounded-full" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Skeleton className="h-24" />
                  <Skeleton className="h-24" />
                </div>
              </div>
            ) : stats ? (
              <div className="space-y-3">
                {monthly > 0 ? (
                  <div
                    className="h-4 w-full bg-black/10 rounded-full overflow-hidden flex"
                    role="img"
                    aria-label={`Client plan fees ${commissionShare}%, coach subscriptions ${100 - commissionShare}% of this month's revenue`}
                  >
                    <div className="bg-[#0B0B0C] h-full" style={{ width: `${commissionShare}%` }} />
                    <div className="bg-[#9EA3A9] h-full" style={{ width: `${100 - commissionShare}%` }} />
                  </div>
                ) : (
                  <p className="text-sm text-[#55595F]">No payments yet this month.</p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <StreamTile
                    swatch="bg-[#0B0B0C]"
                    label="Client plan fees"
                    value={formatINR(stats.commissionRevenue)}
                    onClick={() => openTxModal('commission')}
                  />
                  <StreamTile
                    swatch="bg-[#9EA3A9]"
                    label="Coach subscriptions"
                    value={formatINR(stats.subscriptionRevenue)}
                    onClick={() => openTxModal('subscription')}
                  />
                </div>
              </div>
            ) : null}
          </Card>

          <Card className="p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between border-b border-black/10 pb-4">
              <h3 className="text-lg font-bold text-[#0B0B0C]">Recent sign-ups</h3>
              <button
                type="button"
                onClick={() => navigate('/admin/users')}
                className="text-xs font-bold uppercase tracking-wider text-[#0B0B0C] hover:underline flex items-center gap-1 cursor-pointer"
              >
                All users <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>

            {dashboard.loading ? (
              <div className="space-y-3 py-2">
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </div>
            ) : dashboard.error ? (
              <p className="text-sm text-[#55595F] py-6 text-center">Not available right now.</p>
            ) : !stats?.recentRegistrations?.length ? (
              <p className="text-sm text-[#55595F] py-6 text-center">No sign-ups yet.</p>
            ) : (
              <ul className="divide-y divide-black/5">
                {stats.recentRegistrations.map((u) => (
                  <li key={u._id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={u.name} size="sm" />
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#0B0B0C] truncate">{u.name}</p>
                        <p className="text-xs text-[#55595F]">Joined {formatDate(u.createdAt)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-black/5 border border-black/10">
                        {roleLabel(u.role)}
                      </span>
                      {u.status === 'suspended' && <StatusPill status="suspended" />}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-black/10 pb-4">
              <div>
                <span className="text-[12px] font-bold uppercase tracking-widest text-[#55595F]">REVIEW QUEUE</span>
                <h3 className="text-lg font-bold text-[#0B0B0C]">Pending coaches</h3>
              </div>
              {!pending.loading && !pending.error && (
                <span className="min-w-6 h-6 px-2 rounded-full bg-[#0B0B0C] text-white text-xs font-bold flex items-center justify-center">
                  {pendingTrainers.length}
                </span>
              )}
            </div>

            {pending.loading ? (
              <div className="space-y-3">
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
              </div>
            ) : pending.error ? (
              <ErrorPanel error={pending.error} title="Could not load applications" onRetry={pending.reload} />
            ) : pendingTrainers.length === 0 ? (
              <div className="text-center py-12 space-y-2">
                <p className="text-sm font-bold text-[#0B0B0C]">Queue is clear</p>
                <p className="text-xs text-[#55595F]">Every coach application has been reviewed.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingTrainers.slice(0, 5).map((trainer) => (
                  <div key={trainer._id} className="p-4 rounded-2xl glass-l1 border border-black/10 space-y-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={trainer.profilePhoto || trainer.userId?.avatar} name={trainer.userId?.name || trainer.name} size="sm" />
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#0B0B0C] truncate">{trainer.userId?.name || trainer.name || 'Unnamed coach'}</p>
                        <p className="text-xs text-[#55595F] truncate">{roleLabel(trainer.role)} · applied {formatDate(trainer.createdAt)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        loading={approvingId === trainer._id}
                        disabled={approvingId === trainer._id}
                        onClick={() => handleApprove(trainer)}
                        className="text-xs py-1.5 px-3"
                      >
                        Approve
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => navigate('/admin/approvals')} className="text-xs py-1.5 px-3">
                        Review
                      </Button>
                    </div>
                  </div>
                ))}

                {pendingTrainers.length > 5 && (
                  <Button variant="ghost" size="sm" fullWidth onClick={() => navigate('/admin/approvals')} className="text-xs">
                    View all {pendingTrainers.length} pending →
                  </Button>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Modal
        isOpen={Boolean(txStream)}
        onClose={() => setTxStream(null)}
        title={txStream ? STREAMS[txStream].title : ''}
        subtitle="Latest successful payments (all time, up to 200 across both streams)"
      >
        {txStream && (
          <div className="space-y-4">
            <p className="text-xs text-[#55595F]">{STREAMS[txStream].help}</p>
            {tx.loading ? (
              <div className="space-y-2">
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
              </div>
            ) : tx.error ? (
              <ErrorPanel error={tx.error} title="Could not load payments" onRetry={() => openTxModal(txStream)} />
            ) : tx.items.length === 0 ? (
              <p className="text-center py-8 text-sm text-[#55595F]">No payments in this stream yet.</p>
            ) : (
              <ul className="max-h-96 overflow-y-auto divide-y divide-black/5">
                {tx.items.map((t) => (
                  <li key={t._id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#0B0B0C] truncate">{t.user?.name || 'Deleted account'}</p>
                      <p className="text-[#55595F] truncate">
                        {tierLabel(t.planTier)}
                        {t.trainer?.userId?.name && t.planTier !== 'platform_subscription' ? ` · coach ${t.trainer.userId.name}` : ''}
                        {' · '}{formatDate(t.createdAt)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-sm text-[#0B0B0C]">{formatINR(t.amount)}</p>
                      {t.planTier !== 'platform_subscription' && (
                        <p className="text-[#55595F]">Fee {formatINR(t.platformFee)}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}

function StreamTile({ swatch, label, value, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left p-5 rounded-2xl glass-l2 border border-black/10 hover:border-black focus-visible:border-black focus-visible:outline-none transition-all cursor-pointer group"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${swatch}`} aria-hidden="true" />
          <span className="text-xs font-bold text-[#55595F] uppercase tracking-wider">{label}</span>
        </div>
        <ArrowUpRight size={16} className="text-[#55595F] group-hover:text-[#0B0B0C]" aria-hidden="true" />
      </div>
      <p className="text-2xl sm:text-3xl font-black font-syne text-[#0B0B0C]">{value}</p>
      <span className="text-xs text-[#55595F]">View payments</span>
    </button>
  )
}

import { useRef, useState } from 'react'
import { Activity, Send, Star } from 'lucide-react'
import { PageHeader, StatusPill } from '../../../shared/components/EditorialPrimitives'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import Avatar from '../../../shared/components/Avatar'
import Skeleton from '../../../shared/components/Skeleton'
import { Input, Select } from '../../../shared/components/Input'
import Table from '../../../shared/components/Table'
import { apiClient } from '../../../shared/utils/api'
import { useApiData } from '../../admin/utils/useApiData'
import { formatDate, formatDateTime, humanizeAction, roleLabel, timeAgo } from '../../admin/utils/format'
import NotifyModal from '../../admin/components/NotifyModal'
import ErrorPanel from '../../admin/components/ErrorPanel'

const nameOf = (t) => t?.userId?.name || 'Coach'

const countText = (obj = {}, keys) =>
  keys.map(([k, label]) => `${obj[k] || 0} ${label}`).join(' · ')

export default function TrainerMonitorPage() {
  const { data, error, loading, reload } = useApiData('/managers/trainers')
  const trainers = data?.data || []

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [selected, setSelected] = useState(null)
  const [monitor, setMonitor] = useState({ loading: false, error: null, data: null })
  const [notifyTarget, setNotifyTarget] = useState(null)
  const requestRef = useRef(null)

  const loadMonitor = async (trainer) => {
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    setMonitor({ loading: true, error: null, data: null })
    try {
      const { data: res } = await apiClient.get(`/managers/trainers/${trainer._id}/monitor`, { signal: controller.signal })
      setMonitor({ loading: false, error: null, data: res })
    } catch (err) {
      if (err?.name === 'AbortError') return
      setMonitor({ loading: false, error: err, data: null })
    }
  }

  const openMonitor = (trainer) => {
    setSelected(trainer)
    loadMonitor(trainer)
  }

  const closeMonitor = () => {
    requestRef.current?.abort()
    setSelected(null)
    setMonitor({ loading: false, error: null, data: null })
  }

  const q = search.toLowerCase()
  const filteredTrainers = trainers.filter((t) => {
    if (statusFilter && t.status !== statusFilter) return false
    return !q || nameOf(t).toLowerCase().includes(q) || (t.userId?.email || '').toLowerCase().includes(q)
  })

  const columns = [
    {
      header: 'Coach',
      render: (t) => (
        <div className="flex items-center gap-3">
          <Avatar src={t.profilePhoto || t.userId?.avatar} name={nameOf(t)} />
          <div className="min-w-0">
            <p className="font-bold text-sm text-[#0B0B0C]">{nameOf(t)}</p>
            <p className="text-xs text-[#55595F] break-all">{t.userId?.email || '—'}</p>
          </div>
        </div>
      )
    },
    { header: 'Type', render: (t) => <span className="text-xs">{roleLabel(t.role)}</span> },
    {
      header: 'Active clients',
      render: (t) => <span className="font-black text-sm text-[#0B0B0C] font-syne">{t.activeClientsCount || 0}</span>
    },
    {
      header: 'Rating',
      render: (t) => (t.reviewCount ? (
        <span className="text-xs inline-flex items-center gap-1">
          <Star size={12} aria-hidden="true" /> {Number(t.rating || 0).toFixed(1)} ({t.reviewCount})
        </span>
      ) : (
        <span className="text-xs text-[#55595F]">No reviews</span>
      ))
    },
    { header: 'Last active', render: (t) => <span className="text-xs text-[#55595F]">{timeAgo(t.userId?.lastActive)}</span> },
    { header: 'Status', render: (t) => <StatusPill status={t.status} /> },
    {
      header: 'Activity',
      render: (t) => (
        <Button size="sm" variant="secondary" onClick={() => openMonitor(t)} className="text-xs py-1.5 px-3 flex items-center gap-1.5">
          <Activity size={14} aria-hidden="true" /> View activity
        </Button>
      )
    }
  ]

  const m = monitor.data
  const coach = m?.trainer || selected

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-sans text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="SUPERVISORY RADAR"
        title="Trainer Monitor"
        subtitle="Approved and suspended coaches: client load, reports, live-session slots and booking answers."
      />

      <div className="flex flex-col sm:flex-row gap-4 sm:items-end">
        <div className="w-full sm:max-w-md">
          <Input label="Search" type="search" placeholder="Coach name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="w-full sm:w-52">
          <Select label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All</option>
            <option value="approved">Approved</option>
            <option value="suspended">Suspended</option>
          </Select>
        </div>
      </div>

      {error ? (
        <ErrorPanel error={error} title="Could not load coaches" onRetry={reload} />
      ) : (
        <Table
          columns={columns}
          data={filteredTrainers}
          loading={loading}
          emptyTitle={search || statusFilter ? 'No coaches match' : 'No coaches yet'}
          emptyMessage={search || statusFilter ? 'Try a different search or filter.' : 'Approved coaches will be listed here.'}
        />
      )}

      <Modal isOpen={Boolean(selected)} onClose={closeMonitor} title="Coach activity" size="lg">
        {selected && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 border-b border-black/10 pb-4">
              <Avatar src={coach?.profilePhoto || coach?.userId?.avatar} name={nameOf(coach)} size="lg" />
              <div className="min-w-0">
                <h4 className="font-bold text-lg text-[#0B0B0C]">{nameOf(coach)}</h4>
                <p className="text-xs text-[#55595F] break-all">{coach?.userId?.email}</p>
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  <StatusPill status={coach?.status} />
                  <span className="text-xs text-[#55595F]">{roleLabel(coach?.role)}</span>
                  {coach?.approvedAt && <span className="text-xs text-[#55595F]">· approved {formatDate(coach.approvedAt)}</span>}
                  <span className="text-xs text-[#55595F]">· last active {timeAgo(coach?.userId?.lastActive)}</span>
                </div>
              </div>
            </div>

            {monitor.loading ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Skeleton className="h-20" />
                  <Skeleton className="h-20" />
                  <Skeleton className="h-20" />
                  <Skeleton className="h-20" />
                </div>
                <Skeleton className="h-32" />
              </div>
            ) : monitor.error ? (
              <ErrorPanel error={monitor.error} title="Could not load activity" onRetry={() => loadMonitor(selected)} />
            ) : m ? (
              <div className="space-y-5 text-sm">
                {m.trainer?.status === 'suspended' && m.trainer?.reason && (
                  <div className="p-3.5 rounded-xl bg-black/5">
                    <span className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#55595F] block mb-1">Suspension reason</span>
                    <p className="whitespace-pre-line break-words">{m.trainer.reason}</p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <Metric label="Active clients" value={m.stats?.activeClients ?? 0} />
                  <Metric label="Reports filed" value={m.stats?.reports ?? 0} />
                  <Metric
                    label="Booking acceptance"
                    value={m.stats?.acceptanceRate == null ? '—' : `${m.stats.acceptanceRate}%`}
                    note={m.stats?.acceptanceRate == null ? 'No answered bookings yet' : 'Accepted out of answered requests'}
                  />
                  <Metric
                    label="Live-session slots"
                    value={(m.stats?.slots?.open || 0) + (m.stats?.slots?.full || 0) + (m.stats?.slots?.cancelled || 0)}
                    note={countText(m.stats?.slots, [['open', 'open'], ['full', 'full'], ['cancelled', 'cancelled']])}
                  />
                </div>
                <p className="text-xs text-[#55595F]">
                  Bookings: {countText(m.stats?.bookings, [['pending', 'pending'], ['accepted', 'accepted'], ['rejected', 'declined'], ['cancelled', 'cancelled by client']])}
                  {coach?.role === 'wellness_coach' ? ' · Wellness coaches do not run live sessions.' : ''}
                </p>

                <div>
                  <span className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#55595F] block mb-2">Staff actions on this coach</span>
                  {(m.auditLogs || []).length === 0 ? (
                    <p className="text-sm text-[#55595F]">No staff actions recorded.</p>
                  ) : (
                    <ul className="divide-y divide-black/5 max-h-72 overflow-y-auto pr-1">
                      {m.auditLogs.map((log) => (
                        <li key={log._id} className="py-2.5">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="font-bold text-sm">{humanizeAction(log.action)}</span>
                            <span className="text-xs text-[#55595F]">{formatDateTime(log.createdAt)}</span>
                          </div>
                          <p className="text-xs text-[#55595F]">by {log.actorName || 'Unknown'} ({roleLabel(log.actorRole)})</p>
                          {log.details && <p className="text-xs text-[#2A2D31] mt-0.5 break-words">{log.details}</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-black/10">
              {coach?.userId?._id && (
                <Button variant="secondary" onClick={() => setNotifyTarget({ _id: coach.userId._id, name: nameOf(coach) })} className="flex items-center gap-2">
                  <Send size={14} aria-hidden="true" /> Notify coach
                </Button>
              )}
              <Button variant="secondary" onClick={closeMonitor}>Close</Button>
            </div>
          </div>
        )}
      </Modal>

      <NotifyModal isOpen={Boolean(notifyTarget)} target={notifyTarget} onClose={() => setNotifyTarget(null)} />
    </div>
  )
}

function Metric({ label, value, note }) {
  return (
    <div className="p-3.5 rounded-xl glass-l1 border border-black/5">
      <span className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#55595F] block mb-1">{label}</span>
      <span className="font-black text-xl text-[#0B0B0C] font-syne">{value}</span>
      {note && <p className="text-[11px] text-[#55595F] mt-0.5">{note}</p>}
    </div>
  )
}

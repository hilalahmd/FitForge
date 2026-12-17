import { useState } from 'react'
import { Eye, Send } from 'lucide-react'
import { PageHeader, StatusPill } from '../../../shared/components/EditorialPrimitives'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import Avatar from '../../../shared/components/Avatar'
import Table from '../../../shared/components/Table'
import { apiClient } from '../../../shared/utils/api'
import { useToast, useConfirm } from '../../../shared/context/ToastContext'
import { useApiData } from '../../admin/utils/useApiData'
import { formatDate, formatDateTime, roleLabel } from '../../admin/utils/format'
import ReasonModal from '../../admin/components/ReasonModal'
import NotifyModal from '../../admin/components/NotifyModal'
import ErrorPanel from '../../admin/components/ErrorPanel'

const TABS = [
  { key: 'pending', label: 'Open' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'dismissed', label: 'Dismissed' },
  { key: '', label: 'All' }
]

const coachOf = (r) => r.reportedTrainer?.userId || {}

export default function ManagerReportsPage() {
  const toast = useToast()
  const confirm = useConfirm()
  const [tab, setTab] = useState('pending')
  const { data, error, loading, reload, mutate } = useApiData('/reports', { status: tab || undefined })
  const reports = data?.data || []

  const [selected, setSelected] = useState(null)
  const [closing, setClosing] = useState(null) // { status: 'resolved'|'dismissed', report }
  const [suspending, setSuspending] = useState(null) // report
  const [notifyTarget, setNotifyTarget] = useState(null)

  const updateRow = (id, patch) => {
    mutate((prev) => {
      if (!prev) return prev
      const list = (prev.data || []).map((r) => (r._id === id ? { ...r, ...patch } : r))
      // A closed report leaves the "Open" tab.
      return { ...prev, data: tab === 'pending' && patch.status && patch.status !== 'pending' ? list.filter((r) => r._id !== id) : list }
    })
    setSelected((s) => (s?._id === id ? { ...s, ...patch } : s))
  }

  const submitClose = async (note) => {
    const { status, report } = closing
    const { data: res } = await apiClient.put(`/reports/${report._id}/resolve`, { status, note })
    toast.success(res.message || (status === 'resolved' ? 'Report resolved' : 'Report dismissed'))
    updateRow(report._id, {
      status,
      resolutionNote: res.data?.resolutionNote ?? note,
      resolvedAt: res.data?.resolvedAt || new Date().toISOString(),
      resolvedByName: res.data?.resolvedByName || ''
    })
    setClosing(null)
  }

  const startSuspend = async (report) => {
    const ok = await confirm({
      title: 'Suspend this coach?',
      message: `${coachOf(report).name || 'The coach'} will lose access to coach tools until reinstated. You will be asked for a reason.`,
      confirmText: 'Continue',
      type: 'danger'
    })
    if (ok) setSuspending(report)
  }

  const submitSuspend = async (reason) => {
    const trainerId = suspending.reportedTrainer._id
    const { data: res } = await apiClient.put(`/admin/trainers/${trainerId}/suspend`, { reason })
    toast.success(res.message || 'Coach suspended')
    // Every report about this coach now shows the new coach status.
    mutate((prev) => (prev ? {
      ...prev,
      data: (prev.data || []).map((r) => (r.reportedTrainer?._id === trainerId ? { ...r, reportedTrainer: { ...r.reportedTrainer, status: 'suspended' } } : r))
    } : prev))
    setSelected((s) => (s?.reportedTrainer?._id === trainerId ? { ...s, reportedTrainer: { ...s.reportedTrainer, status: 'suspended' } } : s))
    setSuspending(null)
  }

  const columns = [
    {
      header: 'Coach',
      render: (r) => (
        <div className="flex items-center gap-3">
          <Avatar src={coachOf(r).avatar} name={coachOf(r).name || 'Coach'} />
          <div className="min-w-0">
            <p className="font-bold text-sm text-[#0B0B0C]">{coachOf(r).name || 'Deleted coach'}</p>
            <p className="text-xs text-[#55595F]">
              {roleLabel(r.reportedTrainer?.role)}{r.reportedTrainer?.status && r.reportedTrainer.status !== 'approved' ? ` · ${r.reportedTrainer.status}` : ''}
            </p>
          </div>
        </div>
      )
    },
    {
      header: 'Reported by',
      render: (r) => (
        <div className="min-w-0">
          <p className="font-bold text-sm text-[#0B0B0C]">{r.reporter?.name || 'Deleted client'}</p>
          <p className="text-xs text-[#55595F] break-all">{r.reporter?.email || ''}</p>
        </div>
      )
    },
    { header: 'Reason', render: (r) => <span className="text-xs font-bold text-[#0B0B0C]">{r.reason}</span> },
    { header: 'Filed', render: (r) => <span className="text-xs text-[#55595F] whitespace-nowrap">{formatDate(r.createdAt)}</span> },
    { header: 'Status', render: (r) => <StatusPill status={r.status} text={r.status === 'pending' ? 'Open' : r.status} /> },
    {
      header: 'Actions',
      render: (r) => (
        <Button size="sm" variant="secondary" onClick={() => setSelected(r)} className="text-xs py-1.5 px-3 flex items-center gap-1">
          <Eye size={14} aria-hidden="true" /> Review
        </Button>
      )
    }
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-sans text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="CLIENT ADVOCACY"
        title="Coach Reports"
        subtitle="Reports clients filed about their coaches. Read each one, act if needed, and close it with a note."
      />

      <div role="tablist" aria-label="Report status" className="flex flex-wrap gap-2 p-1.5 rounded-2xl glass-l2 border border-black/10 w-fit">
        {TABS.map((t) => (
          <button
            key={t.key || 'all'}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`px-5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              tab === t.key ? 'bg-[#0B0B0C] text-white shadow-sm' : 'text-[#55595F] hover:text-[#0B0B0C] hover:bg-black/5'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error ? (
        <ErrorPanel error={error} title="Could not load reports" onRetry={reload} />
      ) : (
        <Table
          columns={columns}
          data={reports}
          loading={loading}
          emptyTitle={tab === 'pending' ? 'No open reports' : 'No reports'}
          emptyMessage={tab === 'pending' ? 'Nothing is waiting for review.' : 'Nothing to show for this filter.'}
        />
      )}

      <Modal isOpen={Boolean(selected)} onClose={() => setSelected(null)} title="Report" size="lg">
        {selected && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl glass-l1 border border-black/10 space-y-1">
                <span className="text-[12px] font-bold uppercase tracking-widest text-[#55595F]">Coach</span>
                <p className="font-bold text-base">{coachOf(selected).name || 'Deleted coach'}</p>
                <p className="text-xs text-[#55595F] break-all">{coachOf(selected).email}</p>
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-xs text-[#55595F]">{roleLabel(selected.reportedTrainer?.role)}</span>
                  {selected.reportedTrainer?.status && <StatusPill status={selected.reportedTrainer.status} />}
                </div>
              </div>
              <div className="p-4 rounded-2xl glass-l1 border border-black/10 space-y-1">
                <span className="text-[12px] font-bold uppercase tracking-widest text-[#55595F]">Reported by</span>
                <p className="font-bold text-base">{selected.reporter?.name || 'Deleted client'}</p>
                <p className="text-xs text-[#55595F] break-all">{selected.reporter?.email}</p>
                <p className="text-xs text-[#55595F] pt-1">Filed {formatDateTime(selected.createdAt)}</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-[12px] font-bold uppercase tracking-widest text-[#55595F]">Reason</span>
                  <p className="font-bold text-sm mt-0.5">{selected.reason}</p>
                </div>
                <StatusPill status={selected.status} text={selected.status === 'pending' ? 'Open' : selected.status} />
              </div>
              {selected.details && (
                <div>
                  <span className="text-[12px] font-bold uppercase tracking-widest text-[#55595F]">What happened</span>
                  <p className="text-sm text-[#2A2D31] leading-relaxed mt-1 p-3.5 rounded-xl bg-black/5 whitespace-pre-line break-words">
                    {selected.details}
                  </p>
                </div>
              )}
              {selected.status !== 'pending' && (
                <div>
                  <span className="text-[12px] font-bold uppercase tracking-widest text-[#55595F]">Closing note</span>
                  <p className="text-sm text-[#2A2D31] leading-relaxed mt-1 p-3.5 rounded-xl bg-black/5 whitespace-pre-line break-words">
                    {selected.resolutionNote || '—'}
                  </p>
                  <p className="text-xs text-[#55595F] mt-1">
                    {selected.resolvedByName ? `By ${selected.resolvedByName} · ` : ''}{formatDateTime(selected.resolvedAt)}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-black/10">
              {coachOf(selected)._id && (
                <Button variant="secondary" onClick={() => setNotifyTarget({ _id: coachOf(selected)._id, name: coachOf(selected).name })} className="flex items-center gap-2">
                  <Send size={14} aria-hidden="true" /> Notify coach
                </Button>
              )}
              {selected.reporter?._id && (
                <Button variant="secondary" onClick={() => setNotifyTarget({ _id: selected.reporter._id, name: selected.reporter.name })} className="flex items-center gap-2">
                  <Send size={14} aria-hidden="true" /> Notify client
                </Button>
              )}
              {selected.reportedTrainer?._id && selected.reportedTrainer.status === 'approved' && (
                <Button variant="danger" onClick={() => startSuspend(selected)}>Suspend coach</Button>
              )}
              {selected.status === 'pending' && (
                <>
                  <Button variant="secondary" onClick={() => setClosing({ status: 'dismissed', report: selected })}>Dismiss</Button>
                  <Button variant="primary" onClick={() => setClosing({ status: 'resolved', report: selected })}>Resolve</Button>
                </>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ReasonModal
        isOpen={Boolean(closing)}
        onClose={() => setClosing(null)}
        title={closing?.status === 'dismissed' ? 'Dismiss report' : 'Resolve report'}
        description={closing?.status === 'dismissed'
          ? 'Say why no action is needed. The note is kept with the report.'
          : 'Say what was done. The note is kept with the report.'}
        label="Note"
        minLength={3}
        maxLength={1000}
        confirmLabel={closing?.status === 'dismissed' ? 'Dismiss report' : 'Resolve report'}
        confirmVariant="primary"
        onSubmit={submitClose}
      />

      <ReasonModal
        isOpen={Boolean(suspending)}
        onClose={() => setSuspending(null)}
        title="Suspend coach"
        description="The coach sees this reason. The report stays open until you close it."
        confirmLabel="Suspend coach"
        onSubmit={submitSuspend}
      >
        {suspending && <p className="text-sm font-bold">{coachOf(suspending).name}</p>}
      </ReasonModal>

      <NotifyModal isOpen={Boolean(notifyTarget)} target={notifyTarget} onClose={() => setNotifyTarget(null)} />
    </div>
  )
}

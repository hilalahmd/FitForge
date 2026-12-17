import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PageHeader } from '../../../shared/components/EditorialPrimitives'
import Button from '../../../shared/components/Button'
import { Input, Select } from '../../../shared/components/Input'
import Table from '../../../shared/components/Table'
import { useApiData } from '../utils/useApiData'
import { formatDateTime, humanizeAction, roleLabel } from '../utils/format'
import ErrorPanel from '../components/ErrorPanel'

const ACTIONS = [
  'SUSPEND_USER', 'ACTIVATE_USER', 'DELETE_USER',
  'APPROVE_TRAINER', 'REJECT_TRAINER', 'SUSPEND_TRAINER', 'REINSTATE_TRAINER',
  'RESOLVE_REPORT', 'DISMISS_REPORT',
  'CREATE_MANAGER', 'UPDATE_MANAGER', 'SUSPEND_MANAGER', 'ACTIVATE_MANAGER', 'DELETE_MANAGER',
  'APPROVE_PAYOUT', 'REJECT_PAYOUT', 'VIEW_BANK_DETAILS',
  'NOTIFY_TRAINER'
]

const TARGET_LABELS = { User: 'Account', Manager: 'Manager', Trainer: 'Coach', Payout: 'Payout', Report: 'Report' }
const PAGE_SIZE = 50

export default function AuditLogsPage() {
  const [action, setAction] = useState('')
  const [actorRole, setActorRole] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)

  const rangeInvalid = Boolean(from && to && from > to)

  const { data, error, loading, refreshing, reload } = useApiData('/admin/audit-logs', {
    page,
    limit: PAGE_SIZE,
    action: action || undefined,
    actorRole: actorRole || undefined,
    from: from || undefined,
    to: rangeInvalid ? undefined : (to || undefined)
  })
  const logs = data?.data || []
  const total = data?.total || 0
  const pages = data?.pages || 1

  const setFilter = (setter) => (e) => { setter(e.target.value); setPage(1) }
  const hasFilters = Boolean(action || actorRole || from || to)

  const columns = [
    {
      header: 'Time',
      render: (log) => <span className="text-xs text-[#55595F] whitespace-nowrap">{formatDateTime(log.createdAt)}</span>
    },
    {
      header: 'Actor',
      render: (log) => (
        <div className="min-w-0">
          <p className="font-bold text-sm text-[#0B0B0C]">{log.actor?.name || log.actor?.email || 'Unknown'}</p>
          <p className="text-xs text-[#55595F]">{roleLabel(log.actor?.role)}{log.actor?.email && log.actor?.name ? ` · ${log.actor.email}` : ''}</p>
        </div>
      )
    },
    {
      header: 'Action',
      render: (log) => (
        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-black/5 text-[#0B0B0C] border border-black/10 whitespace-nowrap">
          {humanizeAction(log.action)}
        </span>
      )
    },
    {
      header: 'Target',
      render: (log) => (
        log.target?.label || log.target?.model ? (
          <div className="text-xs">
            <p className="font-medium text-[#0B0B0C] break-all">{log.target?.label || '—'}</p>
            {log.target?.model && <p className="text-[#55595F]">{TARGET_LABELS[log.target.model] || log.target.model}</p>}
          </div>
        ) : (
          <span className="text-xs text-[#55595F]">—</span>
        )
      )
    },
    {
      header: 'Details',
      render: (log) => (
        <p className="text-xs text-[#0B0B0C] max-w-md whitespace-pre-line break-words">{log.details || '—'}</p>
      )
    }
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-sans text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="SECURITY & COMPLIANCE"
        title="Audit Logs"
        subtitle="Every admin and manager action: suspensions, approvals, payouts, deletions and bank detail views."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Select label="Action" value={action} onChange={setFilter(setAction)}>
          <option value="">All actions</option>
          {ACTIONS.map((a) => <option key={a} value={a}>{humanizeAction(a)}</option>)}
        </Select>
        <Select label="Done by" value={actorRole} onChange={setFilter(setActorRole)}>
          <option value="">Admins and managers</option>
          <option value="admin">Admins</option>
          <option value="manager">Managers</option>
        </Select>
        <Input label="From" type="date" value={from} max={to || undefined} onChange={setFilter(setFrom)} />
        <Input
          label="To"
          type="date"
          value={to}
          min={from || undefined}
          onChange={setFilter(setTo)}
          error={rangeInvalid ? '"To" must be on or after "From".' : undefined}
        />
      </div>
      {hasFilters && (
        <div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => { setAction(''); setActorRole(''); setFrom(''); setTo(''); setPage(1) }}
          >
            Clear filters
          </Button>
        </div>
      )}

      {error ? (
        <ErrorPanel error={error} title="Could not load audit logs" onRetry={reload} />
      ) : (
        <div className={refreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'} aria-busy={refreshing}>
          <Table
            columns={columns}
            data={logs}
            loading={loading}
            emptyTitle="No audit entries"
            emptyMessage={hasFilters ? 'No entries match these filters.' : 'Nothing has been logged yet.'}
          />
        </div>
      )}

      {!error && !loading && total > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-2 pt-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#55595F]">
            Page {page} of {pages} · {total} entries
          </p>
          {pages > 1 && (
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => Math.max(p - 1, 1))} className="px-3">
                <ChevronLeft size={16} aria-hidden="true" /> Previous
              </Button>
              <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="px-3">
                Next <ChevronRight size={16} aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

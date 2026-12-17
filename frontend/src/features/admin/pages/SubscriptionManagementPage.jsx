import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PageHeader, StatTile, StatusPill } from '../../../shared/components/EditorialPrimitives'
import Button from '../../../shared/components/Button'
import { Select } from '../../../shared/components/Input'
import Table from '../../../shared/components/Table'
import { SkeletonStat } from '../../../shared/components/Skeleton'
import { useApiData } from '../utils/useApiData'
import { formatDate, formatINR, tierLabel } from '../utils/format'
import ErrorPanel from '../components/ErrorPanel'

const PAGE_SIZE = 25

export default function SubscriptionManagementPage() {
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const { data, error, loading, refreshing, reload } = useApiData('/payment/admin/subscriptions', { page, limit: PAGE_SIZE })

  const subscriptions = data?.subscriptions || []
  const pages = data?.pages || 1
  const total = data?.total || 0
  const visible = statusFilter ? subscriptions.filter((s) => s.status === statusFilter) : subscriptions

  const columns = [
    {
      header: 'Paid by',
      render: (s) => (
        <div className="min-w-0">
          <p className="font-bold text-sm text-[#0B0B0C]">{s.client}</p>
          {s.email && <p className="text-xs text-[#55595F] break-all">{s.email}</p>}
        </div>
      )
    },
    { header: 'Coach', render: (s) => <span className="text-xs text-[#55595F]">{s.plan === 'platform_subscription' ? '—' : s.trainer}</span> },
    {
      header: 'Plan',
      render: (s) => (
        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-black/5 text-[#0B0B0C] border border-black/10 whitespace-nowrap">
          {tierLabel(s.plan)}
        </span>
      )
    },
    { header: 'Start', render: (s) => <span className="text-xs text-[#55595F] whitespace-nowrap">{formatDate(s.start)}</span> },
    { header: 'End', render: (s) => <span className="text-xs text-[#55595F] whitespace-nowrap">{formatDate(s.end)}</span> },
    {
      header: 'Amount',
      render: (s) => (
        <div className="text-right sm:text-left">
          <p className="font-black text-sm text-[#0B0B0C] font-syne">{formatINR(s.amount)}</p>
          {s.plan !== 'platform_subscription' && <p className="text-[11px] text-[#55595F]">Fee {formatINR(s.platformFee)}</p>}
        </div>
      )
    },
    { header: 'Status', render: (s) => <StatusPill status={s.status} /> }
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-sans text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="RECURRING ENROLLMENTS"
        title="Subscription Directory"
        subtitle="Every successful plan payment with its 30-day period: client coaching plans and coach platform subscriptions."
      />

      {!error && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
          {loading ? (
            <>
              <SkeletonStat />
              <SkeletonStat />
            </>
          ) : (
            <>
              <StatTile label="Active paying clients" value={(data?.activeMembers || 0).toLocaleString()} subtext="Clients on a paid plan that has not expired" />
              <StatTile label="Plan payments" value={total.toLocaleString()} subtext="All successful plan payments" />
            </>
          )}
        </div>
      )}

      <div className="w-full sm:w-64">
        <Select label="Status (this page)" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All</option>
          <option value="active">Active</option>
          <option value="expired">Expired</option>
        </Select>
      </div>

      {error ? (
        <ErrorPanel error={error} title="Could not load subscriptions" onRetry={reload} />
      ) : (
        <div className={refreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'} aria-busy={refreshing}>
          <Table
            columns={columns}
            data={visible}
            loading={loading}
            emptyTitle={statusFilter ? `No ${statusFilter} subscriptions on this page` : 'No subscriptions yet'}
            emptyMessage={statusFilter ? 'Try another page or clear the filter.' : 'Plan payments will be listed here.'}
          />
        </div>
      )}

      {!error && !loading && total > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-2 pt-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#55595F]">Page {page} of {pages} · {total} payments</p>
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

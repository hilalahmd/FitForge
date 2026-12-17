import { useState } from 'react'
import { Download } from 'lucide-react'
import { PageHeader, StatTile } from '../../../shared/components/EditorialPrimitives'
import Button from '../../../shared/components/Button'
import Table from '../../../shared/components/Table'
import { SkeletonStat } from '../../../shared/components/Skeleton'
import { useApiData } from '../utils/useApiData'
import { formatDate, formatINR, tierLabel } from '../utils/format'
import ErrorPanel from '../components/ErrorPanel'

const csvCell = (v) => {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export default function RevenueReportsPage() {
  const { data, error, loading, reload } = useApiData('/admin/revenue')
  const stats = data?.stats
  const reports = data?.reports || []
  const transactions = data?.transactions || []
  const [showAllTx, setShowAllTx] = useState(false)

  const handleExportCSV = () => {
    const headers = ['Month', 'Coach subscriptions (count)', 'Wellness gross (INR)', 'Personal training gross (INR)', 'Total gross (INR)', 'Platform revenue (INR)']
    const rows = reports.map((r) => [r.month, r.sub, r.wRev, r.ptRev, r.total, r.comm])
    const csv = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'fitforge-revenue-by-month.csv'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const monthColumns = [
    { header: 'Month (UTC)', render: (r) => <span className="font-bold text-[#0B0B0C] whitespace-nowrap">{r.month}</span> },
    { header: 'Coach subscriptions', render: (r) => <span className="text-[#55595F]">{r.sub}</span> },
    { header: 'Wellness gross', render: (r) => <span>{formatINR(r.wRev)}</span> },
    { header: 'PT gross', render: (r) => <span>{formatINR(r.ptRev)}</span> },
    { header: 'Total gross', render: (r) => <span className="font-bold text-[#0B0B0C]">{formatINR(r.total)}</span> },
    { header: 'Platform revenue', render: (r) => <span className="font-black text-[#0B0B0C] font-syne">{formatINR(r.comm)}</span> }
  ]

  const txColumns = [
    {
      header: 'Paid by',
      render: (t) => <span className="font-bold text-sm text-[#0B0B0C]">{t.user?.name || 'Deleted account'}</span>
    },
    { header: 'Plan', render: (t) => <span className="text-xs">{tierLabel(t.planTier)}</span> },
    {
      header: 'Coach',
      render: (t) => <span className="text-xs text-[#55595F]">{t.planTier === 'platform_subscription' ? '—' : (t.trainer?.userId?.name || '—')}</span>
    },
    { header: 'Amount', render: (t) => <span className="font-bold">{formatINR(t.amount)}</span> },
    {
      header: 'Platform revenue',
      render: (t) => <span>{formatINR(t.planTier === 'platform_subscription' ? t.amount : t.platformFee)}</span>
    },
    { header: 'Date', render: (t) => <span className="text-xs text-[#55595F] whitespace-nowrap">{formatDate(t.createdAt)}</span> }
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-sans text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="FINANCIAL STATEMENT"
        title="Revenue & Growth"
        subtitle="All successful payments. Platform revenue is the fee kept from client plans plus coach platform subscriptions."
        action={
          <Button
            variant="secondary"
            onClick={handleExportCSV}
            disabled={loading || reports.length === 0}
            className="flex items-center gap-2"
          >
            <Download size={16} aria-hidden="true" /> Export by month (CSV)
          </Button>
        }
      />

      {error ? (
        <ErrorPanel error={error} title="Could not load revenue" onRetry={reload} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
            {loading ? (
              <>
                <SkeletonStat />
                <SkeletonStat />
                <SkeletonStat />
              </>
            ) : (
              <>
                <StatTile label="Gross payments" value={formatINR(stats?.grossRevenue)} subtext="Everything clients and coaches paid" />
                <StatTile label="Platform revenue" value={formatINR(stats?.platformCommission)} subtext="Fees kept plus coach subscriptions" />
                <StatTile label="Coach share" value={formatINR(stats?.trainerPayouts)} subtext="Earned by coaches from client plans" />
              </>
            )}
          </div>

          <section className="space-y-3">
            <h2 className="text-lg font-bold">By month</h2>
            <Table
              columns={monthColumns}
              data={reports}
              loading={loading}
              emptyTitle="No payments yet"
              emptyMessage="Monthly totals appear after the first successful payment."
            />
            {!loading && reports.length > 0 && (
              <p className="text-xs text-[#55595F]">Last {reports.length} months with payments, newest first.</p>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold">Recent payments</h2>
            <Table
              columns={txColumns}
              data={showAllTx ? transactions : transactions.slice(0, 20)}
              loading={loading}
              emptyTitle="No payments yet"
              emptyMessage="Successful payments will be listed here."
            />
            {!loading && transactions.length > 20 && (
              <Button variant="ghost" size="sm" onClick={() => setShowAllTx((v) => !v)}>
                {showAllTx ? 'Show fewer' : `Show all ${transactions.length}`}
              </Button>
            )}
          </section>
        </>
      )}
    </div>
  )
}

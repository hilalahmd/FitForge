import { useState, useEffect } from 'react'
import { Download, TrendingUp, Loader } from 'lucide-react'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, StatTile } from '../../../shared/components/EditorialPrimitives'
import Card from '../../../shared/components/Card'
import Button from '../../../shared/components/Button'
import Table from '../../../shared/components/Table'

export default function RevenueReportsPage() {
  const [stats, setStats] = useState({
    grossRevenue: 0,
    platformCommission: 0,
    trainerPayouts: 0,
    netRevenue: 0
  })
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchRevenueData = async () => {
    try {
      const res = await fetch(`${API}/admin/revenue`, { credentials: 'include' })
      const data = await res.json()
      if (data.success) {
        setStats(data.stats || {})
        setReports(data.reports || [])
      }
    } catch (error) {
      console.error('Failed to fetch revenue data', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRevenueData()
  }, [])

  const handleExportCSV = () => {
    const headers = ['Month', 'Active Subs', 'Wellness Rev.', 'PT Rev.', 'Total Revenue', 'Commission', 'Net Profit']
    const rows = reports.map(r => [r.month, r.sub, r.wRev, r.ptRev, r.total, r.comm, r.net])
    
    const csvRows = [headers.join(','), ...rows.map(e => e.join(','))]
    const csvContent = "data:text/csv;charset=utf-8," + csvRows.join('\n')
    
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", "FitForge_Admin_Revenue.csv")
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const columns = [
    { header: 'Reporting Cycle', render: (r) => <span className="font-bold text-[#0B0B0C]">{r.month}</span> },
    { header: 'Active Subs', render: (r) => <span className="text-[#55595F]">{r.sub}</span> },
    { header: 'Wellness Gross', render: (r) => <span>₹{(r.wRev || 0).toLocaleString()}</span> },
    { header: 'PT Gross', render: (r) => <span>₹{(r.ptRev || 0).toLocaleString()}</span> },
    { header: 'Total Gross', render: (r) => <span className="font-bold text-[#0B0B0C]">₹{(r.total || 0).toLocaleString()}</span> },
    { header: 'Platform Fee (5%)', render: (r) => <span className="text-[#067647] font-bold">₹{(r.comm || 0).toLocaleString()}</span> },
    { header: 'Net Retained', render: (r) => <span className="font-black text-[#0B0B0C] font-['Syne']">₹{(r.net || 0).toLocaleString()}</span> }
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-['Inter_Tight'] text-[#0B0B0C] pb-12">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <PageHeader
          eyebrow="FINANCIAL STATEMENT"
          title="Revenue & Growth"
          subtitle="Consolidated telemetry across recurring subscriptions and personal coaching commissions."
        />
        <Button
          variant="secondary"
          onClick={handleExportCSV}
          className="flex items-center gap-2 shrink-0"
        >
          <Download size={16} /> Export Statement (CSV)
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <StatTile
          label="Gross Platform Inflow"
          value={`₹${(stats.grossRevenue || 0).toLocaleString()}`}
          meta="ALL STREAMS"
        />
        <StatTile
          label="Platform Commissions"
          value={`₹${(stats.platformCommission || 0).toLocaleString()}`}
          meta="5% TAKE RATE"
        />
        <StatTile
          label="Coach Disbursements"
          value={`₹${(stats.trainerPayouts || 0).toLocaleString()}`}
          meta="95% DISTRIBUTED"
        />
        <StatTile
          label="Net Retained Yield"
          value={`₹${(stats.netRevenue || 0).toLocaleString()}`}
          meta="NET EARNINGS"
        />
      </div>

      <Table
        columns={columns}
        data={reports}
        loading={loading}
        emptyTitle="No fiscal reports yet"
        emptyMessage="Fiscal statements will populate automatically at the close of the current calendar cycle."
      />
    </div>
  )
}

import { useState, useEffect } from 'react'
import { History, Search, Filter } from 'lucide-react'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, StatusPill } from '../../../shared/components/EditorialPrimitives'
import { Input } from '../../../shared/components/Input'
import Table from '../../../shared/components/Table'

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const res = await fetch(`${API}/admin/audit-logs`, { credentials: 'include' })
        const data = await res.json()
        setLogs(Array.isArray(data) ? data : [])
      } catch (error) {
        console.error('Failed to fetch audit logs:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchLogs()
  }, [])

  const filteredLogs = logs.filter(log => {
    const performedByName = log.performedBy?.name?.toLowerCase() || ''
    const targetName = log.targetUser?.name?.toLowerCase() || ''
    const details = log.details?.toLowerCase() || ''
    const action = log.action?.toLowerCase() || ''
    const query = searchQuery.toLowerCase()
    return performedByName.includes(query) || targetName.includes(query) || details.includes(query) || action.includes(query)
  })

  const columns = [
    {
      header: 'Timestamp',
      render: (log) => (
        <span className="font-mono text-xs text-[#55595F]">
          {log.createdAt ? new Date(log.createdAt).toLocaleString() : '—'}
        </span>
      )
    },
    {
      header: 'Actor',
      render: (log) => (
        <span className="font-bold text-sm text-[#0B0B0C]">
          {log.performedBy?.name || 'Automated System'}
        </span>
      )
    },
    {
      header: 'Security Action',
      render: (log) => (
        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/5 text-[#0B0B0C] border border-black/10">
          {log.action || 'TRANSACTION'}
        </span>
      )
    },
    {
      header: 'Target User',
      render: (log) => (
        <span className="text-xs text-[#55595F]">
          {log.targetUser?.name || 'System Level'}
        </span>
      )
    },
    {
      header: 'Audit Telemetry Details',
      render: (log) => (
        <span className="text-xs text-[#0B0B0C] font-medium max-w-sm truncate block">
          {log.details || 'System event recorded.'}
        </span>
      )
    }
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-['Inter_Tight'] text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="SECURITY & COMPLIANCE"
        title="Audit Logs"
        subtitle="Immutable security trail of administrative overrides, role elevations, and account suspensions."
      />

      <div className="w-full sm:max-w-md">
        <Input
          type="text"
          placeholder="Filter audit records by actor, target, or action..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="h-11"
        />
      </div>

      <Table
        columns={columns}
        data={filteredLogs}
        loading={loading}
        emptyTitle="No audit records"
        emptyMessage="Audit telemetry is clean. No logged administrative events match your filter."
      />
    </div>
  )
}

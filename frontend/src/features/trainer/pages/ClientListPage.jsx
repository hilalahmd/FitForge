import { useState, useEffect, useMemo, useCallback } from 'react'
import { Search, Activity, MessageSquare, BarChart, TrendingUp } from 'lucide-react'
import { Link } from 'react-router-dom'
import API from '../../../shared/utils/api'
import Table from '../../../shared/components/Table'
import { PageHeader, LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'

export default function ClientListPage() {
  const [search, setSearch] = useState('')
  const [clients, setClients] = useState([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const fetchClients = async () => {
      try {
        const res = await fetch(`${API}/trainers/clients`, { credentials: 'include' })
        const data = await res.json()
        if (data.success) {
          setClients(data.clients || [])
        }
      } catch (error) {
        console.error("Error loading clients:", error)
      } finally {
        setIsLoading(false)
      }
    }
    fetchClients()
  }, [])

  const filtered = useMemo(() => {
    if (!search) return clients
    return clients.filter(c => c.name?.toLowerCase().includes(search.toLowerCase()))
  }, [clients, search])

  const handleSearchChange = useCallback((e) => {
    setSearch(e.target.value)
  }, [])

  const columns = [
    {
      header: 'Client',
      key: 'name',
      render: (client) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-ink-950 text-white font-bold text-xs flex items-center justify-center shrink-0 border border-black/10">
            {(client.name || 'U').charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="font-bold text-sm text-ink-950">{client.name}</p>
            <p className="text-xs text-ink-500">{client.email}</p>
          </div>
        </div>
      )
    },
    {
      header: 'Current Goal',
      key: 'goal',
      render: (client) => (
        <span className="capitalize text-xs font-semibold text-ink-700">
          {client.bodyMetrics?.goal?.replace('_', ' ') || 'Not Set'}
        </span>
      )
    },
    {
      header: 'Latest Weight',
      key: 'weight',
      render: (client) => (
        <span className="text-xs font-bold text-ink-950 tabular-nums">
          {client.bodyMetrics?.weight ? `${client.bodyMetrics.weight} kg` : '--'}
        </span>
      )
    },
    {
      header: 'Status',
      key: 'status',
      render: () => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-[#067647] border border-success/20">
          Active
        </span>
      )
    },
    {
      header: 'Actions',
      key: 'actions',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (client) => (
        <div className="flex items-center justify-end gap-2">
          <Link
            to={`/trainer/plans/build/${client._id}`}
            className="btn-secondary text-[11px] py-1.5 px-3 flex items-center gap-1"
          >
            <Activity size={12} /> Plan
          </Link>
          <Link
            to={`/trainer/chat/${client._id}`}
            className="btn-primary text-[11px] py-1.5 px-3 flex items-center gap-1"
            title="Message Client"
          >
            <MessageSquare size={12} /> Chat
          </Link>
          <Link
            to={`/trainer/analytics/${client._id}`}
            className="btn-secondary text-[11px] py-1.5 px-3 flex items-center gap-1"
            title="Analytics Dashboard"
          >
            <BarChart size={12} /> Analytics
          </Link>
        </div>
      )
    }
  ]

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20 pt-2">
      <PageHeader
        eyebrow="CLIENT DIRECTORY"
        title="My Clients"
        callout="Active athletes, program metrics & progress tracking"
        action={
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-500" />
            <input
              type="text"
              placeholder="Search clients..."
              value={search}
              onChange={handleSearchChange}
              className="w-full pl-9 pr-3.5 h-10 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
            />
          </div>
        }
      />

      <Table
        columns={columns}
        data={filtered}
        loading={isLoading}
        emptyTitle="No clients found"
        emptyMessage={search ? "No clients match your filter." : "You have no active athletes assigned."}
      />
    </div>
  )
}

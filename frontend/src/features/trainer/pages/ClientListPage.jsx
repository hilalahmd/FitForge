import { useState, useEffect, useMemo } from 'react'
import { Search, Activity, MessageSquare, BarChart } from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiClient } from '../../../shared/utils/api'
import Table from '../../../shared/components/Table'
import Avatar from '../../../shared/components/Avatar'
import { PageHeader, StatusPill } from '../../../shared/components/EditorialPrimitives'
import LoadError from '../components/LoadError'
import { formatDate, tierLabel } from '../utils/coach'

const lastActiveLabel = (iso) => {
  if (!iso) return 'Not seen yet'
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return `${days} days ago`
}

export default function ClientListPage() {
  const [search, setSearch] = useState('')
  const [clients, setClients] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let alive = true
    const run = async () => {
      try {
        const { data } = await apiClient.get('/trainers/clients')
        if (!alive) return
        setClients(data.clients || [])
        setError(null)
      } catch (err) {
        if (alive) setError(err)
      } finally {
        if (alive) setIsLoading(false)
      }
    }
    run()
    return () => { alive = false }
  }, [reloadKey])

  const retry = () => {
    setIsLoading(true)
    setError(null)
    setReloadKey(k => k + 1)
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return clients
    return clients.filter(c => c.name?.toLowerCase().includes(q))
  }, [clients, search])

  const columns = [
    {
      header: 'Client',
      key: 'name',
      render: (client) => (
        <div className="flex items-center gap-3">
          <Avatar src={client.avatar} name={client.name || 'Client'} size="md" />
          <div>
            <p className="font-bold text-sm text-ink-950">{client.name}</p>
            <p className="text-xs text-ink-500">Client since {formatDate(client.createdAt, { month: 'short', year: 'numeric' })}</p>
          </div>
        </div>
      )
    },
    {
      header: 'Goal',
      key: 'goal',
      render: (client) => (
        <span className="capitalize text-xs font-semibold text-ink-700">
          {client.bodyMetrics?.goal?.replace(/_/g, ' ') || 'Not set'}
        </span>
      )
    },
    {
      header: 'Weight',
      key: 'weight',
      render: (client) => (
        <span className="text-xs font-bold text-ink-950 tabular-nums">
          {client.bodyMetrics?.weight ? `${client.bodyMetrics.weight} kg` : 'Not logged'}
        </span>
      )
    },
    {
      header: 'Plan',
      key: 'activeTier',
      render: (client) => {
        const active = client.activeTier && client.activeTier !== 'free'
        return (
          <div className="space-y-1">
            <StatusPill variant={active ? 'success' : 'neutral'} text={tierLabel(client.activeTier)} />
            {client.subscriptionExpiresAt && (
              <p className="text-xs text-ink-500">
                {active ? 'Until' : 'Ended'} {formatDate(client.subscriptionExpiresAt)}
              </p>
            )}
          </div>
        )
      }
    },
    {
      header: 'Last Active',
      key: 'lastActive',
      render: (client) => <span className="text-xs text-ink-700">{lastActiveLabel(client.lastActive)}</span>
    },
    {
      header: 'Actions',
      key: 'actions',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (client) => (
        <div className="flex items-center justify-end gap-2">
          <Link
            to={`/trainer/plans/build/new?client=${client._id}`}
            className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
            aria-label={`Plan for ${client.name}`}
          >
            <Activity size={12} aria-hidden="true" /> Plan
          </Link>
          <Link
            to={`/trainer/chat/${client._id}`}
            className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1"
            aria-label={`Chat with ${client.name}`}
          >
            <MessageSquare size={12} aria-hidden="true" /> Chat
          </Link>
          <Link
            to={`/trainer/analytics/${client._id}`}
            className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
            aria-label={`Progress for ${client.name}`}
          >
            <BarChart size={12} aria-hidden="true" /> Progress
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
        callout="Clients assigned to you, their plan status and progress"
        action={
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-500" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search clients by name"
              placeholder="Search clients..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3.5 h-10 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-black/20"
            />
          </div>
        }
      />

      {error ? (
        <LoadError error={error} onRetry={retry} title="Could not load your clients" />
      ) : (
        <Table
          columns={columns}
          data={filtered}
          loading={isLoading}
          emptyTitle={search ? 'No matching clients' : 'No clients yet'}
          emptyMessage={search ? 'No clients match your search.' : 'Clients appear here after they buy a plan with you.'}
        />
      )}
    </div>
  )
}

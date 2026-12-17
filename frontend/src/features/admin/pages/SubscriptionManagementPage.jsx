import { useState, useEffect } from 'react'
import { Search, Eye, XCircle } from 'lucide-react'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, StatTile, StatusPill } from '../../../shared/components/EditorialPrimitives'
import Card from '../../../shared/components/Card'
import Button from '../../../shared/components/Button'
import { Input } from '../../../shared/components/Input'
import Table from '../../../shared/components/Table'

export default function SubscriptionManagementPage() {
  const [activeFilter, setActiveFilter] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [subscriptions, setSubscriptions] = useState([])
  const [activeMembersCount, setActiveMembersCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchSubscriptions = async () => {
      try {
        const res = await fetch(`${API}/payment/admin/subscriptions`, { credentials: 'include' })
        const data = await res.json()
        if (data.success && Array.isArray(data.subscriptions) && data.subscriptions.length > 0) {
          setSubscriptions(data.subscriptions)
          setActiveMembersCount(data.activeMembers || data.subscriptions.filter(s => s.status === 'Active').length)
        } else {
          // Default initial empty array or fallback
          setSubscriptions([])
          setActiveMembersCount(data.activeMembers || 0)
        }
      } catch (err) {
        console.error('Failed to fetch subscriptions:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchSubscriptions()
  }, [])

  const filteredSubs = subscriptions.filter(s => {
    if (activeFilter !== 'All' && s.status !== activeFilter) return false
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      return s.client.toLowerCase().includes(q) || s.trainer.toLowerCase().includes(q)
    }
    return true
  })

  const columns = [
    { header: 'Client', render: (s) => <span className="font-bold text-[#0B0B0C]">{s.client}</span> },
    { header: 'Assigned Trainer', render: (s) => <span className="text-[#55595F]">{s.trainer}</span> },
    { header: 'Tier', render: (s) => <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/5 text-[#0B0B0C] border border-black/10">{s.plan}</span> },
    { header: 'Term Start', render: (s) => <span className="text-xs text-[#55595F]">{s.start}</span> },
    { header: 'Term End', render: (s) => <span className="text-xs text-[#55595F]">{s.end}</span> },
    { header: 'Billed Amount', render: (s) => <span className="font-black text-sm text-[#0B0B0C] font-['Syne']">{s.amt}</span> },
    {
      header: 'Status',
      render: (s) => {
        const variant = s.status === 'Active' ? 'success' : s.status === 'Expired' ? 'neutral' : 'danger'
        return <StatusPill label={s.status.toUpperCase()} variant={variant} />
      }
    }
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-['Inter_Tight'] text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="RECURRING ENROLLMENTS"
        title="Subscription Directory"
        subtitle="Manage client subscription packages, renewal terms, and recurring billing cycles."
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        <StatTile
          label="Total Active Members"
          value={String(activeMembersCount || subscriptions.filter(s => s.status === 'Active').length)}
          meta="ACTIVE"
        />
        <StatTile
          label="Cycles Concluding"
          value={String(subscriptions.filter(s => s.status === 'Active').length)}
          meta="THIS MONTH"
        />
        <StatTile
          label="Terminated Packages"
          value={String(subscriptions.filter(s => s.status === 'Expired' || s.status === 'Cancelled').length)}
          meta="CHURN"
        />
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl glass-l2 border border-black/10 w-fit">
          {['All', 'Active', 'Expired', 'Cancelled'].map((f) => (
            <button
              key={f}
              onClick={() => setActiveFilter(f)}
              className={`px-5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                activeFilter === f
                  ? 'bg-[#0B0B0C] text-white shadow-sm'
                  : 'text-[#55595F] hover:text-[#0B0B0C] hover:bg-black/5'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-72">
          <Input
            type="text"
            placeholder="Search member or coach..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-11"
          />
        </div>
      </div>

      <Table
        columns={columns}
        data={filteredSubs}
        emptyTitle="No subscriptions matching filter"
        emptyMessage="Try selecting a different status filter or clearing your search."
      />
    </div>
  )
}

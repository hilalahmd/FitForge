import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Calendar, ChevronRight } from 'lucide-react'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import EmptyState from '../../../shared/components/EmptyState'
import { SkeletonCard } from '../../../shared/components/Skeleton'
import { Select } from '../../../shared/components/Input'
import { PageHeader, StatusPill } from '../../../shared/components/EditorialPrimitives'
import LoadError from './LoadError'
import { formatDate } from '../utils/coach'

const TYPE_LABELS = { workout: 'Workout', diet: 'Diet', hybrid: 'Workout + Diet', custom: 'Client-made' }

/**
 * List of the coach's plans of one kind (workout or diet), plus a "new plan" flow that
 * picks a client and opens the builder. Nothing is created until the coach saves in the
 * builder (creating a plan makes it the client's active plan and retires the old one).
 *
 * @param {'workout'|'diet'} kind
 * @param {string} endpoint    GET path returning `{ plans }`
 * @param {React.ElementType} icon
 * @param {object} copy        { eyebrow, title, callout, newLabel, emptyTitle, emptyText }
 */
export default function PlanList({ kind, endpoint, icon: Icon, copy }) {
  const navigate = useNavigate()
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [modalOpen, setModalOpen] = useState(false)
  const [clients, setClients] = useState(null)
  const [clientsError, setClientsError] = useState(null)
  const [clientId, setClientId] = useState('')

  useEffect(() => {
    let alive = true
    const run = async () => {
      try {
        const { data } = await apiClient.get(endpoint)
        if (!alive) return
        setPlans(data.plans || [])
        setError(null)
      } catch (err) {
        if (alive) setError(err)
      } finally {
        if (alive) setLoading(false)
      }
    }
    run()
    return () => { alive = false }
  }, [endpoint, reloadKey])

  const retry = () => {
    setLoading(true)
    setError(null)
    setReloadKey(k => k + 1)
  }

  const openModal = async () => {
    setModalOpen(true)
    if (clients) return
    setClientsError(null)
    try {
      const { data } = await apiClient.get('/trainers/clients')
      const list = data.clients || []
      setClients(list)
      setClientId(list[0]?._id || '')
    } catch (err) {
      setClientsError(err)
    }
  }

  const continueToBuilder = (e) => {
    e.preventDefault()
    if (!clientId) return
    navigate(`/trainer/plans/build/new?client=${clientId}&type=${kind}`)
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-20 pt-2">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        callout={copy.callout}
        action={
          <Button size="sm" onClick={openModal}>
            <Plus size={15} className="mr-1.5" aria-hidden="true" /> {copy.newLabel}
          </Button>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <LoadError error={error} onRetry={retry} title="Could not load your plans" />
      ) : plans.length === 0 ? (
        <EmptyState
          icon={Icon}
          title={copy.emptyTitle}
          description={copy.emptyText}
          actionLabel="Create Plan"
          onAction={openModal}
        />
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {plans.map((plan) => (
            <li key={plan._id}>
              <Link
                to={`/trainer/plans/build/${plan._id}`}
                className="glass-l2 rounded-panel p-6 flex flex-col justify-between transition-all hover:bg-white/80 group space-y-4 h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="w-10 h-10 rounded-full bg-ink-950 text-white flex items-center justify-center shrink-0">
                    <Icon size={18} aria-hidden="true" />
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPill variant={plan.isActive ? 'success' : 'neutral'} text={plan.isActive ? 'Active' : 'Inactive'} />
                    <span className="text-xs uppercase font-bold tracking-wider px-2 py-0.5 rounded-pill bg-black/5 text-ink-700">
                      {TYPE_LABELS[plan.type] || plan.type}
                    </span>
                  </div>
                </div>

                <div>
                  <h2 className="text-base font-bold text-ink-950">{plan.title}</h2>
                  <p className="text-xs text-ink-500 mt-0.5">Client: {plan.clientId?.name || 'Former client'}</p>
                </div>

                <div className="pt-3 border-t border-line flex items-center justify-between text-xs text-ink-500">
                  <span className="flex items-center gap-1">
                    <Calendar size={12} aria-hidden="true" />
                    {plan.startDate ? `Starts ${formatDate(plan.startDate)}` : `Created ${formatDate(plan.createdAt)}`}
                  </span>
                  <span className="font-bold text-ink-950 group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
                    Edit <ChevronRight size={13} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={copy.newLabel}>
        {clientsError ? (
          <div className="space-y-3 text-center py-4">
            <p className="text-sm text-status-danger">{errorMessage(clientsError)}</p>
            <Button size="sm" variant="secondary" onClick={() => { setClients(null); openModal() }}>Retry</Button>
          </div>
        ) : clients === null ? (
          <p className="text-sm text-ink-500 py-4">Loading your clients…</p>
        ) : clients.length === 0 ? (
          <EmptyState
            icon={Icon}
            title="No clients yet"
            description="You can build a plan once a client has bought a plan with you."
          />
        ) : (
          <form onSubmit={continueToBuilder} className="space-y-4">
            <Select label="Client" value={clientId} onChange={(e) => setClientId(e.target.value)} required>
              {clients.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </Select>
            <p className="text-xs text-ink-500">
              You will set the title, dates and days in the builder. Nothing is saved until you press Save there.
            </p>
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-line">
              <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={!clientId}>Continue to Builder</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}

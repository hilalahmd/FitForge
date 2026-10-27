import { useState, useEffect } from 'react'
import { Plus, Dumbbell, MoreHorizontal, Loader, Calendar, User, ChevronRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import Card from '../../../shared/components/Card'
import Modal from '../../../shared/components/Modal'
import { apiClient as api } from '../../../shared/utils/api'
import { PageHeader, LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'
import EmptyState from '../../../shared/components/EmptyState'

export default function WorkoutPlansPage() {
  const navigate = useNavigate()
  const [plans, setPlans] = useState([])
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({ title: '', clientId: '', type: 'Workout', startDate: new Date().toISOString().split('T')[0] })
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetchPlans()
    fetchClients()
  }, [])

  const fetchClients = async () => {
    try {
      const res = await api.get('/trainers/clients')
      if (res.data.success) {
        setClients(res.data.clients || [])
      }
    } catch (error) {
      console.error('Failed to fetch clients', error)
    }
  }

  const fetchPlans = async () => {
    try {
      const res = await api.get('/workouts/my-assigned-plans')
      if (res.data.success) {
        setPlans(res.data.plans || [])
      }
    } catch (error) {
      console.error('Failed to fetch plans', error)
    } finally {
      setLoading(false)
    }
  }

  const handleTrigger = () => {
    setForm({ title: '', clientId: clients[0]?._id || '', type: 'Workout', startDate: new Date().toISOString().split('T')[0] })
    setModalOpen(true)
  }

  const handleCreatePlan = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const payload = {
        title: form.title,
        clientId: form.clientId,
        type: form.type,
        startDate: form.startDate,
        workouts: [],
        nutritionTargets: { calories: 0, protein: 0, carbs: 0, fats: 0 }
      }
      const res = await api.post('/workouts/plan', payload)
      if (res.data.success) {
        setModalOpen(false)
        navigate(`/trainer/plans/build/${res.data.planId}`)
      }
    } catch (error) {
      console.error('Failed to create plan', error)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-20 pt-2">
      <PageHeader
        eyebrow="PROGRAMMING & REGIMENS"
        title="Workout Plans"
        callout="Custom training splits & progressive overload routines"
        action={
          <button 
            onClick={handleTrigger}
            className="btn-primary text-xs py-2.5 px-4 flex items-center gap-1.5"
          >
            <Plus size={15} /> New Workout Plan
          </button>
        }
      />

      {loading ? (
        <div className="flex justify-center items-center py-24 text-xs text-ink-500 font-semibold">
          Loading assigned plans...
        </div>
      ) : plans.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="No workout plans created"
          description="Build tailored hypertrophy or strength splits and assign them directly to your clients."
          actionLabel="Create Plan"
          onAction={handleTrigger}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {plans.map((plan) => (
            <div
              key={plan._id}
              onClick={() => navigate(`/trainer/plans/build/${plan._id}`)}
              className="glass-l2 rounded-panel p-6 flex flex-col justify-between transition-all hover:bg-white/80 cursor-pointer group space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="w-10 h-10 rounded-full bg-ink-950 text-white flex items-center justify-center shrink-0">
                  <Dumbbell size={18} />
                </div>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-black/5 text-ink-700">
                  {plan.type || 'Workout'}
                </span>
              </div>

              <div>
                <h3 className="text-base font-bold text-ink-950 group-hover:text-black">
                  {plan.title || 'Untitled Workout Plan'}
                </h3>
                <p className="text-xs text-ink-500 mt-0.5">
                  Assigned to: {plan.clientId?.name || 'Assigned Client'}
                </p>
              </div>

              <div className="pt-3 border-t border-line flex items-center justify-between text-xs text-ink-500">
                <span className="flex items-center gap-1">
                  <Calendar size={12} />
                  {plan.startDate ? new Date(plan.startDate).toLocaleDateString([], { month: 'short', day: 'numeric' }) : 'Recent'}
                </span>
                <span className="font-bold text-ink-950 group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
                  Edit Regimen <ChevronRight size={13} />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Plan Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create New Workout Plan"
      >
        <form onSubmit={handleCreatePlan} className="space-y-4">
          <div>
            <label className="eyebrow block mb-1 text-ink-700">Plan Title</label>
            <input
              type="text"
              required
              placeholder="e.g. 12-Week Hypertrophy Split"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
            />
          </div>

          <div>
            <label className="eyebrow block mb-1 text-ink-700">Assign To Client</label>
            <select
              value={form.clientId}
              onChange={(e) => setForm({ ...form, clientId: e.target.value })}
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
            >
              {clients.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="eyebrow block mb-1 text-ink-700">Start Date</label>
            <input
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-line">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-secondary text-xs py-2 px-3.5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary text-xs py-2 px-4"
            >
              {submitting ? 'Creating...' : 'Continue to Builder'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

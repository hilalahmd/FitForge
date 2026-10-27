import { useState, useEffect } from 'react'
import { CheckCircle, XCircle, Search, Clock, LogOut, Check, X, Eye, FileText } from 'lucide-react'
import { useAuth } from '../../../shared/context/AuthContext'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, StatusPill } from '../../../shared/components/EditorialPrimitives'
import Button from '../../../shared/components/Button'
import { Input } from '../../../shared/components/Input'
import Table from '../../../shared/components/Table'
import Modal from '../../../shared/components/Modal'

export default function ManagerApprovalsPage() {
  const [trainers, setTrainers] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('pending')
  const [search, setSearch] = useState('')
  const [docModal, setDocModal] = useState({ open: false, trainer: null })
  const { user } = useAuth()

  useEffect(() => {
    fetchTrainers()
  }, [])

  const fetchTrainers = async () => {
    try {
      const res = await fetch(`${API}/admin/trainers`, { credentials: 'include' })
      const data = await res.json()
      setTrainers(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error('Failed to fetch trainers', error)
    } finally {
      setLoading(false)
    }
  }

  const handleStatusChange = async (trainerId, action) => {
    try {
      const res = await fetch(`${API}/admin/trainers/${trainerId}/${action}`, {
        method: 'PUT',
        credentials: 'include'
      })
      if (res.ok) fetchTrainers()
    } catch (error) {
      console.error(`Failed to ${action} trainer`, error)
    }
  }

  const filteredTrainers = trainers.filter(t => {
    if (t.status !== filter) return false
    if (search) {
      const q = search.toLowerCase()
      const name = t.userId?.name?.toLowerCase() || ''
      const email = t.userId?.email?.toLowerCase() || ''
      return name.includes(q) || email.includes(q)
    }
    return true
  })

  const columns = [
    {
      header: 'Coach Candidate',
      render: (t) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-black/5 border border-black/10 flex items-center justify-center font-bold text-sm text-[#0B0B0C] shrink-0">
            {t.userId?.name?.charAt(0) || 'C'}
          </div>
          <div>
            <p className="font-bold text-sm text-[#0B0B0C]">{t.userId?.name || 'Applicant Coach'}</p>
            <p className="text-xs text-[#55595F]">{t.userId?.email || 'N/A'}</p>
          </div>
        </div>
      )
    },
    {
      header: 'Specialization Focus',
      render: (t) => (
        <div className="flex flex-wrap gap-1.5 max-w-xs">
          {(t.specialties || ['General Fitness']).slice(0, 3).map((s, idx) => (
            <span key={idx} className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/5 text-[#0B0B0C] border border-black/10">
              {s}
            </span>
          ))}
        </div>
      )
    },
    {
      header: 'Status',
      render: (t) => {
        const variant = t.status === 'approved' ? 'success' : t.status === 'pending' ? 'neutral' : 'danger'
        return <StatusPill label={t.status.toUpperCase()} variant={variant} />
      }
    },
    {
      header: 'Actions',
      render: (t) => (
        <div className="flex items-center gap-2">
          {t.certifications && t.certifications.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setDocModal({ open: true, trainer: t })}
              className="text-xs py-1.5 px-3 flex items-center gap-1.5"
            >
              <FileText size={14} /> Docs
            </Button>
          )}

          {filter === 'pending' && (
            <>
              <Button
                size="sm"
                variant="primary"
                onClick={() => handleStatusChange(t._id, 'approve')}
                className="text-xs py-1.5 px-3"
              >
                Approve
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => handleStatusChange(t._id, 'reject')}
                className="text-xs py-1.5 px-3"
              >
                Reject
              </Button>
            </>
          )}

          {filter === 'approved' && (
            <Button
              size="sm"
              variant="danger"
              onClick={() => handleStatusChange(t._id, 'suspend')}
              className="text-xs py-1.5 px-3"
            >
              Suspend
            </Button>
          )}
        </div>
      )
    }
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-['Inter_Tight'] text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="APPLICANT SUPERVISION"
        title="Trainer Approvals"
        subtitle="Review prospective coach applications, examine background credentials, and clear onboarding."
      />

      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl glass-l2 border border-black/10 w-fit">
          {['pending', 'approved', 'rejected', 'suspended'].map((status) => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`px-5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                filter === status
                  ? 'bg-[#0B0B0C] text-white shadow-sm'
                  : 'text-[#55595F] hover:text-[#0B0B0C] hover:bg-black/5'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-72">
          <Input
            type="text"
            placeholder="Search coach applicant..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11"
          />
        </div>
      </div>

      <Table
        columns={columns}
        data={filteredTrainers}
        loading={loading}
        emptyTitle="No coach applications"
        emptyMessage={`There are currently no ${filter} coach profiles under review.`}
      />

      <Modal
        isOpen={docModal.open}
        onClose={() => setDocModal({ open: false, trainer: null })}
        title="Coach Credentials & Verification"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#55595F]">
            Candidate certifications uploaded by {docModal.trainer?.userId?.name || 'Coach'}.
          </p>

          <div className="space-y-2">
            {(docModal.trainer?.certifications || []).map((c, idx) => (
              <div key={idx} className="p-4 rounded-2xl glass-l2 border border-black/10 flex items-center justify-between">
                <div>
                  <p className="font-bold text-sm text-[#0B0B0C]">{c.name || `Certification #${idx + 1}`}</p>
                  <p className="text-xs text-[#55595F]">{c.issuingOrganization || 'Verified Body'}</p>
                </div>
                {c.fileUrl && (
                  <a href={c.fileUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-[#0B0B0C] hover:underline">
                    View ↗
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  )
}

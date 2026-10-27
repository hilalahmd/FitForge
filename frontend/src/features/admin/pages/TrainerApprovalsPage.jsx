import { useState, useEffect } from 'react'
import { Check, X, FileText, Loader2, Search, Filter, Ban, AlertCircle, Eye } from 'lucide-react'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, StatusPill } from '../../../shared/components/EditorialPrimitives'
import Card from '../../../shared/components/Card'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import { Input, Select, Textarea } from '../../../shared/components/Input'
import Table from '../../../shared/components/Table'
import EmptyState from '../../../shared/components/EmptyState'

export default function TrainerApprovalsPage() {
  const [activeTab, setActiveTab] = useState('pending')
  const [rejectModal, setRejectModal] = useState({ open: false, trainerId: null, isSuspend: false })
  const [reason, setReason] = useState('')
  const [docModal, setDocModal] = useState({ open: false, trainer: null })
  
  const [trainers, setTrainers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [specialtyFilter, setSpecialtyFilter] = useState('')

  const fetchTrainers = async () => {
    try {
      setLoading(true)
      const res = await fetch(`${API}/admin/trainers`, { credentials: 'include' })
      if (!res.ok) throw new Error('Failed to load trainers')
      const data = await res.json()
      setTrainers(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTrainers()
  }, [])

  const handleApprove = async (trainerId) => {
    try {
      const res = await fetch(`${API}/admin/trainers/${trainerId}/approve`, {
        method: 'PUT',
        credentials: 'include'
      })
      if (!res.ok) throw new Error('Failed to approve trainer')
      fetchTrainers()
    } catch (err) {
      console.error(err.message)
    }
  }

  const handleAction = async () => {
    if (!reason.trim()) return
    try {
      const endpoint = rejectModal.isSuspend ? `/admin/trainers/${rejectModal.trainerId}/suspend` : `/admin/trainers/${rejectModal.trainerId}/reject`
      const res = await fetch(`${API}${endpoint}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason })
      })
      if (!res.ok) throw new Error(`Failed to ${rejectModal.isSuspend ? 'suspend' : 'reject'} trainer`)
      setRejectModal({ open: false, trainerId: null, isSuspend: false })
      setReason('')
      fetchTrainers()
    } catch (err) {
      console.error(err.message)
    }
  }

  const filteredTrainers = trainers.filter(t => {
    if (t.status !== activeTab) return false
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase() 
      const name = t.userId?.name?.toLowerCase() || ''
      const email = t.userId?.email?.toLowerCase() || ''
      if (!name.includes(query) && !email.includes(query)) return false
    }

    if (specialtyFilter) {
      if (!t.specialties || !t.specialties.includes(specialtyFilter)) return false
    }

    return true
  })

  const allSpecialties = Array.from(new Set(trainers.flatMap(t => t.specialties || [])))

  const columns = [
    {
      header: 'Trainer',
      render: (t) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-black/5 border border-black/10 flex items-center justify-center font-bold text-sm text-[#0B0B0C] shrink-0">
            {t.userId?.name?.charAt(0) || 'T'}
          </div>
          <div>
            <p className="font-bold text-sm text-[#0B0B0C]">{t.userId?.name || 'Unnamed Coach'}</p>
            <p className="text-xs text-[#55595F]">{t.userId?.email || 'No email'}</p>
          </div>
        </div>
      )
    },
    {
      header: 'Specialties',
      render: (t) => (
        <div className="flex flex-wrap gap-1.5 max-w-xs">
          {(t.specialties || ['General Fitness']).slice(0, 3).map((s, idx) => (
            <span key={idx} className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/5 text-[#0B0B0C] border border-black/10">
              {s}
            </span>
          ))}
          {(t.specialties || []).length > 3 && (
            <span className="text-[10px] text-[#55595F] self-center">+{t.specialties.length - 3}</span>
          )}
        </div>
      )
    },
    {
      header: 'Experience',
      render: (t) => (
        <span className="text-xs text-[#0B0B0C] font-medium">
          {t.experience ? `${t.experience} years` : 'N/A'}
        </span>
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

          {activeTab === 'pending' && (
            <>
              <Button
                size="sm"
                variant="primary"
                onClick={() => handleApprove(t._id)}
                className="text-xs py-1.5 px-3"
              >
                Approve
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => setRejectModal({ open: true, trainerId: t._id, isSuspend: false })}
                className="text-xs py-1.5 px-3"
              >
                Reject
              </Button>
            </>
          )}

          {activeTab === 'approved' && (
            <Button
              size="sm"
              variant="danger"
              onClick={() => setRejectModal({ open: true, trainerId: t._id, isSuspend: true })}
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
        eyebrow="COACH GATEWAY"
        title="Trainer Approvals"
        subtitle="Review, verify certifications, approve or suspend trainer credentials."
      />

      {/* Tabs and Filters */}
      <div className="space-y-4">
        {/* Segmented Tab Controls */}
        <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl glass-l2 border border-black/10 w-fit">
          {['pending', 'approved', 'rejected', 'suspended'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === tab
                  ? 'bg-[#0B0B0C] text-white shadow-sm'
                  : 'text-[#55595F] hover:text-[#0B0B0C] hover:bg-black/5'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Search & Filter Row */}
        <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
          <div className="w-full sm:max-w-md">
            <Input
              type="text"
              placeholder="Search by coach name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-11"
            />
          </div>

          <div className="w-full sm:w-64">
            <Select
              value={specialtyFilter}
              onChange={(e) => setSpecialtyFilter(e.target.value)}
              className="h-11"
            >
              <option value="">All Specialties</option>
              {allSpecialties.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      {/* Approvals Table */}
      <Table
        columns={columns}
        data={filteredTrainers}
        loading={loading}
        emptyTitle="No trainers found"
        emptyMessage={`There are currently no ${activeTab} trainers matching the search criteria.`}
      />

      {/* Reject / Suspend Modal */}
      <Modal
        isOpen={rejectModal.open}
        onClose={() => {
          setRejectModal({ open: false, trainerId: null, isSuspend: false })
          setReason('')
        }}
        title={rejectModal.isSuspend ? 'Suspend Coach Account' : 'Reject Coach Application'}
      >
        <div className="space-y-4">
          <p className="text-xs text-[#55595F]">
            Please specify the administrative reason. This will be transmitted to the coach profile for compliance tracking.
          </p>

          <Textarea
            rows={4}
            label="Administrative Reason"
            placeholder="Specify reason for suspension or rejection..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="secondary"
              onClick={() => {
                setRejectModal({ open: false, trainerId: null, isSuspend: false })
                setReason('')
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={!reason.trim()}
              onClick={handleAction}
            >
              Confirm {rejectModal.isSuspend ? 'Suspension' : 'Rejection'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Documents Modal */}
      <Modal
        isOpen={docModal.open}
        onClose={() => setDocModal({ open: false, trainer: null })}
        title="Submitted Certifications & Credentials"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#55595F]">
            Verifying files uploaded by {docModal.trainer?.userId?.name || 'Coach'}.
          </p>

          <div className="space-y-2">
            {(docModal.trainer?.certifications || []).map((cert, idx) => (
              <div key={idx} className="p-4 rounded-2xl glass-l2 border border-black/10 flex items-center justify-between">
                <div>
                  <p className="font-bold text-sm text-[#0B0B0C]">{cert.name || cert.title || `Document #${idx + 1}`}</p>
                  <p className="text-xs text-[#55595F]">{cert.issuingOrganization || 'Accredited Institution'}</p>
                </div>
                {cert.fileUrl && (
                  <a
                    href={cert.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-bold text-[#0B0B0C] hover:underline"
                  >
                    Open File ↗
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

import { useState, useEffect } from 'react'
import { Check, X, ShieldAlert, Eye, MessageSquareWarning, ChevronRight } from 'lucide-react'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, StatusPill } from '../../../shared/components/EditorialPrimitives'
import Card from '../../../shared/components/Card'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import Table from '../../../shared/components/Table'

export default function ManagerReportsPage() {
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedReport, setSelectedReport] = useState(null)

  useEffect(() => {
    fetchReports()
  }, [])

  const fetchReports = async () => {
    try {
      const res = await fetch(`${API}/reports`, { credentials: 'include' })
      const data = await res.json()
      setReports(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Failed to fetch reports', err)
    } finally {
      setLoading(false)
    }
  }

  const handleResolve = async (id) => {
    try {
      const res = await fetch(`${API}/reports/${id}/resolve`, {
        method: 'PUT',
        credentials: 'include'
      })
      if (res.ok) {
        setReports(prev => prev.map(r => r._id === id ? { ...r, status: 'resolved' } : r))
        if (selectedReport?._id === id) {
          setSelectedReport(prev => ({ ...prev, status: 'resolved' }))
        }
      }
    } catch (err) {
      console.error('Failed to resolve report', err)
    }
  }

  const handleSuspend = async (userId, currentStatus) => {
    try {
      const res = await fetch(`${API}/admin/users/${userId}/suspend`, {
        method: 'PUT',
        credentials: 'include'
      })
      if (res.ok) {
        fetchReports()
      }
    } catch (err) {
      console.error("Failed to suspend user", err)
    }
  }

  const columns = [
    {
      header: 'Reported Subject',
      render: (r) => (
        <div>
          <p className="font-bold text-sm text-[#0B0B0C]">{r.targetUser?.name || 'Assigned Coach'}</p>
          <p className="text-xs text-[#55595F]">{r.targetUser?.email || 'N/A'}</p>
        </div>
      )
    },
    {
      header: 'Complainant',
      render: (r) => (
        <div>
          <p className="font-bold text-sm text-[#0B0B0C]">{r.reportedBy?.name || 'Client'}</p>
          <p className="text-xs text-[#55595F]">{r.reportedBy?.email || 'N/A'}</p>
        </div>
      )
    },
    {
      header: 'Grievance Cause',
      render: (r) => (
        <span className="text-xs font-bold uppercase tracking-wider text-[#0B0B0C]">
          {r.reason || 'Service Violation'}
        </span>
      )
    },
    {
      header: 'Status',
      render: (r) => {
        const variant = r.status === 'resolved' ? 'success' : 'danger'
        return <StatusPill label={(r.status || 'PENDING').toUpperCase()} variant={variant} />
      }
    },
    {
      header: 'Filed Date',
      render: (r) => (
        <span className="text-xs text-[#55595F]">
          {r.createdAt ? new Date(r.createdAt).toLocaleDateString() : '—'}
        </span>
      )
    },
    {
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setSelectedReport(r)}
            className="text-xs py-1.5 px-3 flex items-center gap-1"
          >
            <Eye size={14} /> Review
          </Button>
          {r.status !== 'resolved' && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => handleResolve(r._id)}
              className="text-xs py-1.5 px-3"
            >
              Resolve
            </Button>
          )}
        </div>
      )
    }
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-['Inter_Tight'] text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="CLIENT ADVOCACY"
        title="Trainer Incident Reports"
        subtitle="Review grievances lodged by clients, mediate infractions, and enforce compliance."
      />

      <Table
        columns={columns}
        data={reports}
        loading={loading}
        emptyTitle="No incident reports logged"
        emptyMessage="Platform adherence is 100%. No complaints have been lodged against coaches."
      />

      {/* Investigation Details Modal */}
      <Modal
        isOpen={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title="Incident Dossier & Audit"
      >
        {selectedReport && (
          <div className="space-y-6">
            <div className="p-4 rounded-2xl glass-l1 border border-black/10 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#55595F]">ACCUSED COACH</span>
                  <p className="font-bold text-base text-[#0B0B0C]">{selectedReport.targetUser?.name}</p>
                  <p className="text-xs text-[#55595F]">{selectedReport.targetUser?.email}</p>
                </div>
                <StatusPill
                  label={(selectedReport.status || 'PENDING').toUpperCase()}
                  variant={selectedReport.status === 'resolved' ? 'success' : 'danger'}
                />
              </div>

              <div className="border-t border-black/5 pt-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#55595F]">FILED REASON</span>
                <p className="font-bold text-sm text-[#0B0B0C] mt-0.5">{selectedReport.reason}</p>
              </div>

              {selectedReport.description && (
                <div className="border-t border-black/5 pt-3">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#55595F]">COMPLAINT STATEMENT</span>
                  <p className="text-xs text-[#2A2D31] leading-relaxed mt-1 p-3 rounded-xl bg-black/5">
                    "{selectedReport.description}"
                  </p>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button
                variant="secondary"
                onClick={() => setSelectedReport(null)}
              >
                Close Dossier
              </Button>
              {selectedReport.status !== 'resolved' && (
                <Button
                  variant="primary"
                  onClick={() => handleResolve(selectedReport._id)}
                >
                  Mark as Resolved
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

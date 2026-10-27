import { useState, useEffect } from 'react'
import { IndianRupee, FileCheck, CheckCircle2, Clock } from 'lucide-react'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, StatusPill, StatTile } from '../../../shared/components/EditorialPrimitives'
import Card from '../../../shared/components/Card'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import Table from '../../../shared/components/Table'

export default function PayoutManagementPage() {
  const [payModal, setPayModal] = useState(false)
  const [rejectModal, setRejectModal] = useState(false)
  const [selectedPayout, setSelectedPayout] = useState(null)
  const [payouts, setPayouts] = useState([])
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)

  const fetchPayouts = async () => {
    try {
      const res = await fetch(`${API}/payouts/all`, { credentials: 'include' })
      if (res.ok) {
        const data = await res.json()
        if (data.success) {
          setPayouts(data.payouts)
        }
      }
    } catch (err) {
      console.error("Failed to load payouts", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPayouts()
  }, [])

  const handleProcessPayout = async (status) => {
    if (!selectedPayout) return
    setProcessing(true)
    try {
      const res = await fetch(`${API}/payouts/${selectedPayout._id}/process`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status })
      })
      
      const data = await res.json()
      if (data.success) {
        setPayModal(false)
        setRejectModal(false)
        fetchPayouts()
      }
    } catch (err) {
      console.error("Server error processing payout", err)
    } finally {
      setProcessing(false)
    }
  }

  const pendingAmount = payouts
    .filter(p => p.status === 'pending')
    .reduce((acc, curr) => acc + (curr.amount || 0), 0)

  const settledAmount = payouts
    .filter(p => p.status === 'processed' || p.status === 'paid')
    .reduce((acc, curr) => acc + (curr.amount || 0), 0)

  const columns = [
    {
      header: 'Beneficiary Coach',
      render: (p) => (
        <div>
          <p className="font-bold text-sm text-[#0B0B0C]">{p.trainerId?.userId?.name || 'Trainer'}</p>
          <p className="text-xs text-[#55595F]">{p.trainerId?.userId?.email || 'N/A'}</p>
        </div>
      )
    },
    {
      header: 'Requested Sum',
      render: (p) => (
        <span className="font-black text-sm text-[#0B0B0C] font-['Syne']">
          ₹{(p.amount || 0).toLocaleString()}
        </span>
      )
    },
    {
      header: 'Settlement Method',
      render: (p) => (
        <span className="text-xs uppercase tracking-wider text-[#55595F] font-bold">
          {p.paymentMethod || 'UPI / NEFT'}
        </span>
      )
    },
    {
      header: 'Status',
      render: (p) => {
        const variant = (p.status === 'paid' || p.status === 'processed') ? 'success' : p.status === 'pending' ? 'neutral' : 'danger'
        return <StatusPill label={(p.status || 'PENDING').toUpperCase()} variant={variant} />
      }
    },
    {
      header: 'Request Date',
      render: (p) => (
        <span className="text-xs text-[#55595F]">
          {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '—'}
        </span>
      )
    },
    {
      header: 'Actions',
      render: (p) => (
        <div className="flex items-center gap-2">
          {p.status === 'pending' ? (
            <>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setSelectedPayout(p)
                  setPayModal(true)
                }}
                className="text-xs py-1.5 px-3"
              >
                Approve
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  setSelectedPayout(p)
                  setRejectModal(true)
                }}
                className="text-xs py-1.5 px-3"
              >
                Reject
              </Button>
            </>
          ) : (
            <span className="text-xs font-bold text-[#55595F]">Resolved</span>
          )}
        </div>
      )
    }
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-['Inter_Tight'] text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="TREASURY DISBURSEMENTS"
        title="Payout Ledger"
        subtitle="Review withdrawal claims, authorize bank disbursements, and reconcile trainer commissions."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
        <StatTile
          label="Pending Disbursements"
          value={`₹${pendingAmount.toLocaleString()}`}
          meta="AWAITING SETTLEMENT"
        />
        <StatTile
          label="Total Settled Year-to-Date"
          value={`₹${settledAmount.toLocaleString()}`}
          meta="DISBURSED"
        />
      </div>

      <Table
        columns={columns}
        data={payouts}
        loading={loading}
        emptyTitle="No withdrawal claims"
        emptyMessage="There are currently no active payout requests from platform coaches."
      />

      {/* Pay Modal */}
      <Modal
        isOpen={payModal}
        onClose={() => setPayModal(false)}
        title="Authorize Withdrawal Settlement"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#55595F]">
            Confirm the electronic disbursement of this withdrawal claim.
          </p>

          {selectedPayout && (
            <div className="p-4 rounded-2xl glass-l1 border border-black/10 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#55595F]">Coach:</span>
                <span className="font-bold text-[#0B0B0C]">{selectedPayout.trainerId?.userId?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#55595F]">Amount:</span>
                <span className="font-black text-[#0B0B0C] text-sm">₹{selectedPayout.amount?.toLocaleString()}</span>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="secondary"
              onClick={() => setPayModal(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={processing}
              onClick={() => handleProcessPayout('paid')}
            >
              {processing ? 'Processing...' : 'Confirm Disbursement'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reject Modal */}
      <Modal
        isOpen={rejectModal}
        onClose={() => setRejectModal(false)}
        title="Decline Payout Request"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#55595F]">
            Are you sure you want to decline this payout request? Funds will be refunded to the coach balance.
          </p>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="secondary"
              onClick={() => setRejectModal(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={processing}
              onClick={() => handleProcessPayout('rejected')}
            >
              {processing ? 'Processing...' : 'Confirm Rejection'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

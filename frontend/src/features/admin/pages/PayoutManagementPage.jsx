import { useMemo, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { PageHeader, StatusPill, StatTile } from '../../../shared/components/EditorialPrimitives'
import Button from '../../../shared/components/Button'
import Avatar from '../../../shared/components/Avatar'
import Table from '../../../shared/components/Table'
import { SkeletonStat } from '../../../shared/components/Skeleton'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { useToast, useConfirm } from '../../../shared/context/ToastContext'
import { useApiData } from '../utils/useApiData'
import { formatDate, formatINR, roleLabel } from '../utils/format'
import ReasonModal from '../components/ReasonModal'
import ErrorPanel from '../components/ErrorPanel'

const TABS = [
  { key: '', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'processed', label: 'Paid' },
  { key: 'rejected', label: 'Rejected' }
]

const coachName = (p) => p.trainer?.userId?.name || p.trainer?.name || 'Coach'

export default function PayoutManagementPage() {
  const toast = useToast()
  const confirm = useConfirm()
  // All payouts are loaded once (the API returns up to 500) so the totals stay correct while filtering.
  const { data, error, loading, reload, mutate } = useApiData('/payouts/all')
  const payouts = useMemo(() => data?.payouts || [], [data])

  const [tab, setTab] = useState('pending')
  const [decision, setDecision] = useState(null) // { status: 'processed'|'rejected', payout }
  const [revealed, setRevealed] = useState({}) // payoutId -> full account number
  const [revealingId, setRevealingId] = useState(null)

  const visible = tab ? payouts.filter((p) => p.status === tab) : payouts
  const totals = useMemo(() => {
    const sum = (s) => payouts.filter((p) => p.status === s).reduce((acc, p) => acc + (p.amount || 0), 0)
    return {
      pendingAmount: sum('pending'),
      pendingCount: payouts.filter((p) => p.status === 'pending').length,
      paidAmount: sum('processed')
    }
  }, [payouts])

  const revealBank = async (p) => {
    setRevealingId(p._id)
    try {
      const { data: res } = await apiClient.get(`/payouts/${p._id}/bank-details`)
      setRevealed((r) => ({ ...r, [p._id]: res.bankDetails?.accountNumber || '' }))
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setRevealingId(null)
    }
  }

  const hideBank = (id) => setRevealed((r) => {
    const next = { ...r }
    delete next[id]
    return next
  })

  const startDecision = async (status, payout) => {
    const ok = await confirm(status === 'processed'
      ? {
          title: 'Mark this payout as paid?',
          message: `Only do this after ${formatINR(payout.amount)} has actually been transferred to ${coachName(payout)}. It cannot be undone.`,
          confirmText: 'Continue',
          type: 'danger'
        }
      : {
          title: 'Reject this payout?',
          message: `${formatINR(payout.amount)} goes back to ${coachName(payout)}'s balance. You will be asked for a reason the coach can see.`,
          confirmText: 'Continue',
          type: 'danger'
        })
    if (ok) setDecision({ status, payout })
  }

  const submitDecision = async (remarks) => {
    const { status, payout } = decision
    const { data: res } = await apiClient.patch(`/payouts/${payout._id}/process`, { status, adminRemarks: remarks })
    toast.success(res.message || (status === 'processed' ? 'Payout marked as paid' : 'Payout rejected'))
    mutate((prev) => (prev ? {
      ...prev,
      payouts: (prev.payouts || []).map((p) => (p._id === payout._id
        ? { ...p, ...(res.payout || {}), trainer: p.trainer, status, adminRemarks: remarks, processedAt: res.payout?.processedAt || new Date().toISOString() }
        : p))
    } : prev))
    setDecision(null)
  }

  const columns = [
    {
      header: 'Coach',
      render: (p) => (
        <div className="flex items-center gap-3">
          <Avatar src={p.trainer?.userId?.avatar} name={coachName(p)} />
          <div className="min-w-0">
            <p className="font-bold text-sm text-[#0B0B0C]">{coachName(p)}</p>
            <p className="text-xs text-[#55595F] break-all">
              {p.trainer?.userId?.email || '—'}{p.trainer?.role ? ` · ${roleLabel(p.trainer.role)}` : ''}
            </p>
          </div>
        </div>
      )
    },
    {
      header: 'Amount',
      render: (p) => <span className="font-black text-sm text-[#0B0B0C] font-syne whitespace-nowrap">{formatINR(p.amount)}</span>
    },
    {
      header: 'Bank account',
      render: (p) => {
        const b = p.bankDetails || {}
        const full = revealed[p._id]
        return (
          <div className="text-xs space-y-0.5">
            <p className="font-bold text-[#0B0B0C]">{b.accountName || '—'}</p>
            <p className="text-[#55595F]">{b.bankName || '—'}{b.ifscCode ? ` · ${b.ifscCode}` : ''}</p>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[#0B0B0C]" aria-live="polite">
                {full !== undefined ? (full || 'Not available') : `•••• ${b.accountLast4 || '----'}`}
              </span>
              {full !== undefined ? (
                <button
                  type="button"
                  onClick={() => hideBank(p._id)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#0B0B0C] hover:underline cursor-pointer"
                >
                  <EyeOff size={12} aria-hidden="true" /> Hide
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => revealBank(p)}
                  disabled={revealingId === p._id}
                  className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#0B0B0C] hover:underline cursor-pointer disabled:opacity-50"
                >
                  <Eye size={12} aria-hidden="true" /> {revealingId === p._id ? 'Loading…' : 'Show full number'}
                </button>
              )}
            </div>
          </div>
        )
      }
    },
    {
      header: 'Status',
      render: (p) => (
        <div className="flex flex-col items-start gap-1 max-w-[14rem]">
          <StatusPill status={p.status} text={p.status === 'processed' ? 'Paid' : p.status} />
          {p.processedAt && <span className="text-[11px] text-[#55595F]">{formatDate(p.processedAt)}</span>}
          {p.adminRemarks && <span className="text-[11px] text-[#55595F] break-words">“{p.adminRemarks}”</span>}
        </div>
      )
    },
    { header: 'Requested', render: (p) => <span className="text-xs text-[#55595F] whitespace-nowrap">{formatDate(p.createdAt)}</span> },
    {
      header: 'Actions',
      render: (p) => (p.status === 'pending' ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="primary" onClick={() => startDecision('processed', p)} className="text-xs py-1.5 px-3">
            Mark as paid
          </Button>
          <Button size="sm" variant="danger" onClick={() => startDecision('rejected', p)} className="text-xs py-1.5 px-3">
            Reject
          </Button>
        </div>
      ) : (
        <span className="text-xs font-bold text-[#55595F]">Decided</span>
      ))
    }
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-sans text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="TREASURY DISBURSEMENTS"
        title="Payout Ledger"
        subtitle="Review coach withdrawal requests. Transfer the money first, then mark the request as paid."
      />

      {!error && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
          {loading ? (
            <>
              <SkeletonStat />
              <SkeletonStat />
            </>
          ) : (
            <>
              <StatTile
                label="Waiting for payment"
                value={formatINR(totals.pendingAmount)}
                subtext={`${totals.pendingCount} pending ${totals.pendingCount === 1 ? 'request' : 'requests'}`}
              />
              <StatTile label="Paid out" value={formatINR(totals.paidAmount)} subtext="All requests marked as paid" />
            </>
          )}
        </div>
      )}

      <div role="tablist" aria-label="Payout status" className="flex flex-wrap gap-2 p-1.5 rounded-2xl glass-l2 border border-black/10 w-fit">
        {TABS.map((t) => (
          <button
            key={t.key || 'all'}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`px-5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              tab === t.key ? 'bg-[#0B0B0C] text-white shadow-sm' : 'text-[#55595F] hover:text-[#0B0B0C] hover:bg-black/5'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error ? (
        <ErrorPanel error={error} title="Could not load payouts" onRetry={reload} />
      ) : (
        <Table
          columns={columns}
          data={visible}
          loading={loading}
          emptyTitle={tab === 'pending' ? 'No pending payouts' : 'No payouts'}
          emptyMessage={tab === 'pending' ? 'Coaches have no withdrawal requests waiting.' : 'Nothing to show for this filter.'}
        />
      )}

      <ReasonModal
        isOpen={Boolean(decision)}
        onClose={() => setDecision(null)}
        title={decision?.status === 'processed' ? 'Mark payout as paid' : 'Reject payout'}
        description={decision?.status === 'processed'
          ? 'Add a transfer reference if you have one. The coach sees these remarks.'
          : 'The coach sees this reason. The amount returns to their balance.'}
        label={decision?.status === 'processed' ? 'Remarks' : 'Reason'}
        optional={decision?.status === 'processed'}
        confirmLabel={decision?.status === 'processed' ? 'Mark as paid' : 'Reject payout'}
        confirmVariant={decision?.status === 'processed' ? 'primary' : 'danger'}
        onSubmit={submitDecision}
      >
        {decision && (
          <div className="p-4 rounded-2xl glass-l1 border border-black/10 space-y-1.5 text-sm">
            <div className="flex justify-between gap-3"><span className="text-[#55595F]">Coach</span><span className="font-bold">{coachName(decision.payout)}</span></div>
            <div className="flex justify-between gap-3"><span className="text-[#55595F]">Amount</span><span className="font-black">{formatINR(decision.payout.amount)}</span></div>
            <div className="flex justify-between gap-3">
              <span className="text-[#55595F]">Account</span>
              <span className="font-mono">{decision.payout.bankDetails?.bankName} •••• {decision.payout.bankDetails?.accountLast4}</span>
            </div>
          </div>
        )}
      </ReasonModal>
    </div>
  )
}

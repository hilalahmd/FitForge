import { useState, useEffect, useCallback } from 'react'
import { Wallet, Download, BadgeCheck } from 'lucide-react'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { useAuth } from '../../../shared/context/AuthContext'
import { useToast } from '../../../shared/context/ToastContext'
import { PageHeader, StatTile, StatusPill } from '../../../shared/components/EditorialPrimitives'
import Modal from '../../../shared/components/Modal'
import Table from '../../../shared/components/Table'
import Button from '../../../shared/components/Button'
import { SkeletonStat } from '../../../shared/components/Skeleton'
import { Input } from '../../../shared/components/Input'
import LoadError from '../components/LoadError'
import { formatINR, formatDate, loadRazorpay } from '../utils/coach'

const MIN_PAYOUT = 1000
const MAX_PAYOUT = 10000000
const PLATFORM_FEE = 399 // coach platform subscription, per 30 days
const PLAN_LABELS = { wellness: 'Wellness', personal_training: 'Personal Training' }
const EMPTY_BANK = { accountName: '', bankName: '', accountNumber: '', ifscCode: '' }

const csvCell = (v) => {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export default function EarningsPage() {
  const { user } = useAuth()
  const toast = useToast()

  const [earnings, setEarnings] = useState(null)
  const [subscription, setSubscription] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  const [transactions, setTransactions] = useState([])
  const [txError, setTxError] = useState(null)
  const [payouts, setPayouts] = useState([])
  const [payoutsError, setPayoutsError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [withdrawAmount, setWithdrawAmount] = useState('')
  const [bankDetails, setBankDetails] = useState(EMPTY_BANK)
  const [withdrawError, setWithdrawError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [paying, setPaying] = useState(false)

  const reload = useCallback(() => setReloadKey(k => k + 1), [])

  useEffect(() => {
    let alive = true
    const run = async () => {
      const [earnRes, txRes, payoutRes] = await Promise.allSettled([
        apiClient.get('/trainers/earnings'),
        apiClient.get('/payment/trainer-transactions'),
        apiClient.get('/payouts/my-payouts')
      ])
      if (!alive) return
      if (earnRes.status === 'fulfilled') {
        setEarnings(earnRes.value.data.earningsData || null)
        setSubscription(earnRes.value.data.subscription || null)
        setError(null)
      } else {
        setError(earnRes.reason)
      }
      if (txRes.status === 'fulfilled') { setTransactions(txRes.value.data.data || []); setTxError(null) } else setTxError(txRes.reason)
      if (payoutRes.status === 'fulfilled') { setPayouts(payoutRes.value.data.payouts || []); setPayoutsError(null) } else setPayoutsError(payoutRes.reason)
      setLoading(false)
    }
    run()
    return () => { alive = false }
  }, [reloadKey])

  const retry = () => {
    setLoading(true)
    setError(null)
    reload()
  }

  const available = earnings?.available || 0
  const pendingPayout = payouts.find(p => p.status === 'pending')
  const canWithdraw = !pendingPayout && available >= MIN_PAYOUT

  const handleExportCSV = () => {
    const header = ['Month', 'Client plans sold', 'Gross (INR)', 'Net after commission (INR)']
    const rows = (earnings?.history || []).map(m => [m.month, m.sales, m.gross, m.net])
    const csv = [header, ...rows].map(r => r.map(csvCell).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'fitforge-earnings.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  // ── Coach platform subscription (₹399 / 30 days) through Razorpay ──
  const handlePaySubscription = async () => {
    setPaying(true)
    try {
      const { data: order } = await apiClient.post('/payment/trainer-subscription/create-order')
      const loaded = await loadRazorpay()
      if (!loaded) throw new Error('The payment window could not be loaded. Check your connection and try again.')
      const key = (await apiClient.get('/payment/key')).data.key || order.key
      if (!key) throw new Error('Payments are not available right now.')

      const checkout = new window.Razorpay({
        key,
        amount: order.amount,
        currency: order.currency,
        name: 'FitForge',
        description: 'Coach platform subscription (30 days)',
        order_id: order.orderId,
        prefill: { name: user?.name || '', email: user?.email || '' },
        theme: { color: 'var(--ink-950)' },
        modal: { ondismiss: () => setPaying(false) },
        handler: async (response) => {
          try {
            const { data } = await apiClient.post('/payment/trainer-subscription/verify', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            })
            toast.success(data.expiresAt ? `Platform subscription active until ${formatDate(data.expiresAt)}` : 'Platform subscription active')
            reload()
          } catch (err) {
            toast.error(errorMessage(err))
          } finally {
            setPaying(false)
          }
        }
      })
      checkout.on?.('payment.failed', (resp) => {
        toast.error(resp?.error?.description || 'The payment did not go through.')
        setPaying(false)
      })
      checkout.open()
    } catch (err) {
      toast.error(errorMessage(err))
      setPaying(false)
    }
  }

  // ── Payout request ──
  const openWithdraw = () => {
    setWithdrawAmount('')
    setBankDetails(EMPTY_BANK)
    setWithdrawError('')
    setWithdrawOpen(true)
  }

  const handleWithdrawSubmit = async (e) => {
    e.preventDefault()
    setWithdrawError('')
    const amount = Number(withdrawAmount)
    if (!Number.isInteger(amount)) return setWithdrawError('Enter a whole number of rupees.')
    if (amount < MIN_PAYOUT) return setWithdrawError(`The minimum payout is ${formatINR(MIN_PAYOUT)}.`)
    if (amount > MAX_PAYOUT) return setWithdrawError(`The maximum payout is ${formatINR(MAX_PAYOUT)}.`)
    if (amount > available) return setWithdrawError(`You have ${formatINR(available)} available.`)

    const details = {
      accountName: bankDetails.accountName.trim(),
      bankName: bankDetails.bankName.trim(),
      accountNumber: bankDetails.accountNumber.trim(),
      ifscCode: bankDetails.ifscCode.trim().toUpperCase()
    }
    if (details.accountName.length < 2 || details.accountName.length > 100) return setWithdrawError('Enter the account holder name (2 to 100 characters).')
    if (details.bankName.length < 2 || details.bankName.length > 100) return setWithdrawError('Enter the bank name (2 to 100 characters).')
    if (!/^\d{9,18}$/.test(details.accountNumber)) return setWithdrawError('The account number must be 9 to 18 digits.')
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(details.ifscCode)) return setWithdrawError('The IFSC code must be 11 characters, for example HDFC0001234.')

    setSubmitting(true)
    try {
      await apiClient.post('/payouts/request', { amount, bankDetails: details })
      toast.success('Payout requested. We will review it shortly.')
      setWithdrawOpen(false)
      setBankDetails(EMPTY_BANK) // do not keep the account number around
      reload()
    } catch (err) {
      setWithdrawError(errorMessage(err))
      if (err?.status === 409) reload()
    } finally {
      setSubmitting(false)
    }
  }

  if (error) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto pb-20 pt-2">
        <PageHeader eyebrow="EARNINGS" title="Earnings" />
        <LoadError error={error} onRetry={retry} title="Could not load your earnings" />
      </div>
    )
  }

  const txColumns = [
    { header: 'Date', key: 'createdAt', render: (tx) => <span className="text-xs font-semibold text-ink-950">{formatDate(tx.createdAt)}</span> },
    { header: 'Client', key: 'user', render: (tx) => <span className="text-xs font-semibold text-ink-950">{tx.user?.name || 'Former client'}</span> },
    { header: 'Plan', key: 'planTier', render: (tx) => <span className="text-xs text-ink-700">{PLAN_LABELS[tx.planTier] || tx.planTier}</span> },
    { header: 'Paid', key: 'amount', render: (tx) => <span className="text-xs tabular-nums">{formatINR(tx.amount)}</span> },
    { header: 'Commission', key: 'platformFee', render: (tx) => <span className="text-xs tabular-nums text-ink-500">{formatINR(tx.platformFee)}</span> },
    { header: 'You earn', key: 'trainerEarning', render: (tx) => <span className="text-xs font-bold tabular-nums text-ink-950">{formatINR(tx.trainerEarning)}</span> }
  ]

  const payoutColumns = [
    { header: 'Requested', key: 'createdAt', render: (p) => <span className="text-xs font-semibold text-ink-950">{formatDate(p.createdAt)}</span> },
    { header: 'Amount', key: 'amount', render: (p) => <span className="text-xs font-bold tabular-nums">{formatINR(p.amount)}</span> },
    {
      header: 'Account',
      key: 'bankDetails',
      render: (p) => (
        <span className="text-xs text-ink-700">
          {p.bankDetails?.bankName || 'Bank'} · ending {p.bankDetails?.accountLast4 || '----'}
        </span>
      )
    },
    { header: 'Status', key: 'status', render: (p) => <StatusPill status={p.status} /> },
    {
      header: 'Notes',
      key: 'adminRemarks',
      render: (p) => (
        <span className="text-xs text-ink-500">
          {p.adminRemarks || (p.processedAt ? `Decided ${formatDate(p.processedAt)}` : '—')}
        </span>
      )
    }
  ]

  const historyColumns = [
    { header: 'Month', key: 'month', render: (m) => <span className="text-xs font-semibold text-ink-950">{m.month}</span> },
    { header: 'Plans sold', key: 'sales', render: (m) => <span className="text-xs tabular-nums">{m.sales}</span> },
    { header: 'Gross', key: 'gross', render: (m) => <span className="text-xs tabular-nums">{formatINR(m.gross)}</span> },
    { header: 'Net', key: 'net', render: (m) => <span className="text-xs font-bold tabular-nums">{formatINR(m.net)}</span> }
  ]

  const commissionPct = Math.round((earnings?.commissionRate ?? 0.05) * 100)
  const subActive = subscription?.isActive

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-20 pt-2">
      <PageHeader
        eyebrow="EARNINGS"
        title="Earnings"
        callout={`What your clients paid, after the ${commissionPct}% platform commission, and your payouts`}
        action={
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={handleExportCSV} disabled={loading || !(earnings?.history?.length)}>
              <Download size={13} className="mr-1.5" aria-hidden="true" /> Export CSV
            </Button>
            <Button size="sm" onClick={openWithdraw} disabled={loading || !canWithdraw}>
              <Wallet size={13} className="mr-1.5" aria-hidden="true" /> Request Payout
            </Button>
          </div>
        }
      />

      {!loading && (pendingPayout ? (
        <p className="text-xs text-ink-500">
          You have a payout of {formatINR(pendingPayout.amount)} waiting for review. You can request another once it is decided.
        </p>
      ) : available < MIN_PAYOUT && (
        <p className="text-xs text-ink-500">Payouts open once you have at least {formatINR(MIN_PAYOUT)} available.</p>
      ))}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <SkeletonStat key={i} />)
        ) : (
          <>
            <StatTile label="Available" value={formatINR(available)} subtext="Can be paid out" />
            <StatTile label="This Month" value={formatINR(earnings?.thisMonth)} subtext="Net, this calendar month" />
            <StatTile label="Payout Pending" value={formatINR(earnings?.pendingPayout)} subtext="Waiting for review" />
            <StatTile label="Paid Out" value={formatINR(earnings?.withdrawn)} subtext={`${formatINR(earnings?.totalEarned)} earned in total`} />
          </>
        )}
      </div>

      {/* Platform subscription (informational: the platform does not block coaches without it) */}
      {!loading && subscription && (
        <section className="glass-l2 rounded-panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4" aria-labelledby="platform-sub-heading">
          <div className="flex items-start gap-3">
            <BadgeCheck size={20} className="text-ink-950 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 id="platform-sub-heading" className="text-sm font-bold text-ink-950">Coach platform subscription</h2>
              <p className="text-xs text-ink-500 mt-0.5">
                {subActive
                  ? (subscription.expiresAt ? `Active until ${formatDate(subscription.expiresAt)}.` : 'Active.')
                  : (subscription.expiresAt ? `Ended on ${formatDate(subscription.expiresAt)}.` : 'Not active.')}
                {` ${formatINR(PLATFORM_FEE)} for 30 days; paying early adds 30 days.`}
              </p>
            </div>
          </div>
          <Button size="sm" variant={subActive ? 'secondary' : 'primary'} onClick={handlePaySubscription} loading={paying} disabled={paying}>
            {subActive ? 'Extend 30 days' : `Pay ${formatINR(PLATFORM_FEE)}`}
          </Button>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-bold text-ink-950 uppercase tracking-wider">Monthly Summary</h2>
        <Table
          columns={historyColumns}
          data={earnings?.history || []}
          loading={loading}
          emptyTitle="No sales yet"
          emptyMessage="Monthly totals appear once clients buy a plan with you."
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-bold text-ink-950 uppercase tracking-wider">Client Payments</h2>
        {txError ? (
          <LoadError error={txError} onRetry={retry} title="Could not load payments" />
        ) : (
          <Table
            columns={txColumns}
            data={transactions}
            loading={loading}
            emptyTitle="No payments yet"
            emptyMessage="Payments from clients who buy a plan with you will be listed here."
          />
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-bold text-ink-950 uppercase tracking-wider">Payouts</h2>
        {payoutsError ? (
          <LoadError error={payoutsError} onRetry={retry} title="Could not load payouts" />
        ) : (
          <Table
            columns={payoutColumns}
            data={payouts}
            loading={loading}
            emptyTitle="No payouts yet"
            emptyMessage="Payouts you request will be listed here."
          />
        )}
      </section>

      <Modal isOpen={withdrawOpen} onClose={() => setWithdrawOpen(false)} title="Request Payout">
        <form onSubmit={handleWithdrawSubmit} className="space-y-4" autoComplete="off">
          <div className="glass-tile p-4 rounded-tile flex items-center justify-between">
            <div>
              <span className="eyebrow text-ink-500">Available</span>
              <p className="text-xl font-extrabold text-ink-950 tabular-nums">{formatINR(available)}</p>
            </div>
            <span className="text-xs uppercase font-bold text-ink-500">Min. {formatINR(MIN_PAYOUT)}</span>
          </div>

          {withdrawError && (
            <div role="alert" className="p-3 bg-red-50 text-status-danger border border-red-200 rounded-tile text-xs font-semibold">{withdrawError}</div>
          )}

          <Input
            label="Amount (₹, whole rupees)"
            type="number"
            inputMode="numeric"
            min={MIN_PAYOUT}
            max={Math.min(available, MAX_PAYOUT)}
            step={1}
            required
            value={withdrawAmount}
            onChange={(e) => setWithdrawAmount(e.target.value)}
            placeholder="e.g. 5000"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Bank name"
              required
              maxLength={100}
              value={bankDetails.bankName}
              onChange={(e) => setBankDetails(b => ({ ...b, bankName: e.target.value }))}
              placeholder="e.g. HDFC Bank"
            />
            <Input
              label="IFSC code"
              required
              maxLength={11}
              value={bankDetails.ifscCode}
              onChange={(e) => setBankDetails(b => ({ ...b, ifscCode: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') }))}
              placeholder="e.g. HDFC0001234"
            />
          </div>
          <Input
            label="Account number"
            required
            inputMode="numeric"
            maxLength={18}
            value={bankDetails.accountNumber}
            onChange={(e) => setBankDetails(b => ({ ...b, accountNumber: e.target.value.replace(/\D/g, '') }))}
            helperText="9 to 18 digits. After you submit, only the last 4 digits are shown."
          />
          <Input
            label="Account holder name"
            required
            maxLength={100}
            value={bankDetails.accountName}
            onChange={(e) => setBankDetails(b => ({ ...b, accountName: e.target.value }))}
            placeholder="Name as on the bank account"
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-line">
            <Button variant="secondary" size="sm" onClick={() => setWithdrawOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" loading={submitting} disabled={submitting}>Request Payout</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

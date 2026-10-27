import { useState, useEffect } from 'react'
import { DollarSign, TrendingUp, ArrowDownToLine, Info, Lock, Wallet, X, Download, Check, AlertCircle } from 'lucide-react'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, MetaCorner, StatTile } from '../../../shared/components/EditorialPrimitives'
import Modal from '../../../shared/components/Modal'
import Table from '../../../shared/components/Table'

export default function EarningsPage() {
  const [earningsData, setEarningsData] = useState({
    thisMonth: 0,
    totalEarned: 0,
    pendingPayout: 0,
    history: []
  })
  const [transactions, setTransactions] = useState([])
  const [subscription, setSubscription] = useState({
    isActive: true,
    status: 'pending',
    expiresAt: null
  })
  const [loading, setLoading] = useState(true)
  const [toastNotice, setToastNotice] = useState(null)

  // Withdraw Modal State
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false)
  const [withdrawAmount, setWithdrawAmount] = useState('')
  const [bankDetails, setBankDetails] = useState({
    accountName: '',
    accountNumber: '',
    ifscCode: '',
    bankName: ''
  })
  const [withdrawError, setWithdrawError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const showToast = (msg, type = 'success') => {
    setToastNotice({ msg, type })
    setTimeout(() => setToastNotice(null), 4000)
  }

  useEffect(() => {
    fetchEarnings()
  }, [])

  const fetchEarnings = async () => {
    try {
      const res = await fetch(`${API}/trainers/earnings`, { credentials: 'include' })
      if (res.ok) {
        const data = await res.json()
        if (data.success) {
          setEarningsData(data.earningsData)
          if (data.subscription) {
            setSubscription(data.subscription)
          }
        }
      }

      const txRes = await fetch(`${API}/payment/trainer-transactions`, { credentials: 'include' })
      if (txRes.ok) {
        const txData = await txRes.json()
        setTransactions(Array.isArray(txData) ? txData : [])
      }
    } catch (err) {
      console.error("Failed to load earnings", err)
    } finally {
      setLoading(false)
    }
  }

  const handleExportCSV = () => {
    const headers = ['Month', 'Sessions', 'Gross Earnings (₹)', 'Net Earnings (₹)']
    const rows = earningsData.history.map(m => [m.month, m.sessions, m.gross, m.net])
    
    const csvRows = [headers.join(','), ...rows.map(e => e.join(','))]
    const csvContent = "data:text/csv;charset=utf-8," + csvRows.join('\n')
    
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", "FitForge_Earnings_Breakdown.csv")
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.onload = () => resolve(true)
      script.onerror = () => resolve(false)
      document.body.appendChild(script)
    })
  }

  const handlePaySubscription = async () => {
    try {
      const orderRes = await fetch(`${API}/payment/trainer-subscription/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      })
      const orderData = await orderRes.json()

      if (!orderRes.ok) throw new Error(orderData.message || 'Failed to create subscription order')

      const isLoaded = await loadRazorpayScript()
      if (!isLoaded) throw new Error('Razorpay SDK failed to load')

      const keyRes = await fetch(`${API}/payment/key`, { credentials: 'include' })
      const { key } = await keyRes.json()

      const options = {
        key,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'FitForge Partner',
        description: 'Trainer Platform Subscription',
        order_id: orderData.orderId,
        handler: async function (response) {
          try {
            const verifyRes = await fetch(`${API}/payment/trainer-subscription/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify(response)
            })
            const verifyData = await verifyRes.json()
            if (verifyRes.ok) {
              showToast('Platform subscription activated!')
              fetchEarnings()
            } else {
              showToast(verifyData.message || 'Payment verification failed', 'error')
            }
          } catch (err) {
            showToast('Verification failed.', 'error')
          }
        },
        theme: { color: '#0B0B0C' }
      }

      const paymentObject = new window.Razorpay(options)
      paymentObject.open()
    } catch (error) {
      showToast(error.message || 'Payment initiation error.', 'error')
    }
  }

  const handleWithdrawSubmit = async (e) => {
    e.preventDefault()
    setWithdrawError('')
    const amount = Number(withdrawAmount)

    if (amount < 1000) return setWithdrawError("Minimum withdrawal amount is ₹1,000")
    if (amount > earningsData.thisMonth) return setWithdrawError("Insufficient balance")
    if (!bankDetails.accountName || !bankDetails.accountNumber || !bankDetails.ifscCode || !bankDetails.bankName) {
      return setWithdrawError("Please fill all bank details")
    }

    const cleanAccNo = bankDetails.accountNumber.trim()
    if (!/^\d{9,18}$/.test(cleanAccNo)) {
      return setWithdrawError("Invalid Account Number (must be between 9 and 18 digits)")
    }

    const cleanIfsc = bankDetails.ifscCode.trim().toUpperCase()
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      return setWithdrawError("Invalid IFSC Code (must be 11 characters, e.g. CNRB0001234)")
    }

    setIsSubmitting(true)
    try {
      const res = await fetch(`${API}/payouts/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ amount, bankDetails })
      })
      const data = await res.json()
      if (data.success) {
        showToast("Withdrawal request submitted successfully!")
        setIsWithdrawModalOpen(false)
        fetchEarnings()
      } else {
        setWithdrawError(data.message || "Failed to submit request")
      }
    } catch (err) {
      setWithdrawError("Server error. Try again later.")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!loading && (!subscription.isActive || subscription.status !== 'approved')) {
    return (
      <div className="space-y-6 max-w-xl mx-auto py-20 text-center">
        <div className="w-16 h-16 bg-ink-950 text-white rounded-full flex items-center justify-center mx-auto mb-4">
          <Lock size={28} />
        </div>
        <h1 className="text-2xl font-bold text-ink-950 font-display">Account Under Review</h1>
        <p className="text-xs text-ink-500 leading-relaxed">
          {subscription.status !== 'approved' 
            ? "Your coach profile is currently undergoing review. Access to payouts and billing will open once approved by operations."
            : "Platform subscription required to accept clients and process payouts. Please settle platform fee."}
        </p>
        
        {subscription.status === 'approved' && (
          <button 
            onClick={handlePaySubscription}
            className="btn-primary text-xs py-2.5 px-6 mx-auto"
          >
            Pay ₹399 Platform Fee
          </button>
        )}
      </div>
    )
  }

  const txColumns = [
    {
      header: 'Date',
      key: 'createdAt',
      render: (tx) => (
        <span className="text-xs font-semibold text-ink-950">
          {new Date(tx.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
        </span>
      )
    },
    {
      header: 'Type',
      key: 'type',
      render: (tx) => (
        <span className="text-xs font-bold uppercase text-ink-700">
          {tx.type || 'Subscription'}
        </span>
      )
    },
    {
      header: 'Amount',
      key: 'amount',
      render: (tx) => (
        <span className="text-xs font-bold text-ink-950 tabular-nums">
          ₹{tx.amount?.toLocaleString()}
        </span>
      )
    },
    {
      header: 'Status',
      key: 'status',
      render: (tx) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-[#067647] border border-success/20">
          {tx.status || 'Completed'}
        </span>
      )
    }
  ]

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-20 pt-2">
      {toastNotice && (
        <div className={`p-4 rounded-tile flex items-center gap-3 text-xs font-semibold ${
          toastNotice.type === 'error' ? 'bg-red-50 text-[#B42318] border border-danger/20' : 'bg-emerald-50 text-[#067647] border border-success/20'
        }`}>
          {toastNotice.type === 'error' ? <AlertCircle size={15} /> : <Check size={15} />}
          <span>{toastNotice.msg}</span>
        </div>
      )}

      <PageHeader
        eyebrow="FINANCIAL LEDGER"
        title="Trainer Earnings"
        callout="Payout distributions, revenue history & bank disbursements"
        action={
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCSV}
              className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
            >
              <Download size={13} /> Export CSV
            </button>
            <button
              onClick={() => setIsWithdrawModalOpen(true)}
              className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5"
            >
              <Wallet size={13} /> Withdraw Funds
            </button>
          </div>
        }
      />

      {/* Stat Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatTile
          label="AVAILABLE BALANCE"
          value={loading ? '...' : `₹${earningsData.thisMonth.toLocaleString()}`}
          sublabel="Ready for payout transfer"
        />
        <StatTile
          label="CUMULATIVE REVENUE"
          value={loading ? '...' : `₹${earningsData.totalEarned.toLocaleString()}`}
          sublabel="All-time gross receipts"
        />
        <StatTile
          label="PENDING DISBURSEMENTS"
          value={loading ? '...' : `₹${earningsData.pendingPayout.toLocaleString()}`}
          sublabel="Processing with partner bank"
        />
      </div>

      {/* Transaction History Table */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-ink-950 uppercase tracking-wider">
          Transaction History
        </h2>
        <Table
          columns={txColumns}
          data={transactions}
          loading={loading}
          emptyTitle="No recent transactions"
          emptyMessage="Your ledger has no past client subscriptions or disbursements recorded."
        />
      </div>

      {/* Withdraw Modal */}
      <Modal
        isOpen={isWithdrawModalOpen}
        onClose={() => setIsWithdrawModalOpen(false)}
        title="Disburse Payout"
      >
        <form onSubmit={handleWithdrawSubmit} className="space-y-4">
          <div className="glass-tile p-4 rounded-tile flex items-center justify-between">
            <div>
              <span className="eyebrow text-ink-500">DISBURSABLE BALANCE</span>
              <p className="text-xl font-extrabold text-ink-950 font-display tabular-nums">
                ₹{earningsData.thisMonth.toLocaleString()}
              </p>
            </div>
            <span className="text-[10px] uppercase font-bold text-ink-500">Min. ₹1,000</span>
          </div>

          {withdrawError && (
            <div className="p-3 bg-red-50 text-[#B42318] border border-danger/20 rounded-tile text-xs font-semibold">
              {withdrawError}
            </div>
          )}

          <div>
            <label className="eyebrow block mb-1 text-ink-700">Withdrawal Amount (₹)</label>
            <input
              type="number"
              min="1000"
              max={earningsData.thisMonth}
              value={withdrawAmount}
              onChange={(e) => setWithdrawAmount(e.target.value)}
              placeholder="e.g. 5000"
              className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="eyebrow block mb-1 text-ink-700">Bank Name</label>
              <input
                type="text"
                placeholder="e.g. HDFC Bank"
                value={bankDetails.bankName}
                onChange={(e) => setBankDetails({...bankDetails, bankName: e.target.value})}
                className="w-full h-11 px-3 rounded-control text-xs font-medium bg-white border border-black/15 text-ink-950 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="eyebrow block mb-1 text-ink-700">IFSC Code</label>
              <input
                type="text"
                maxLength={11}
                placeholder="e.g. HDFC0001234"
                value={bankDetails.ifscCode}
                onChange={(e) => setBankDetails({...bankDetails, ifscCode: e.target.value.toUpperCase()})}
                className="w-full h-11 px-3 rounded-control text-xs font-bold uppercase bg-white border border-black/15 text-ink-950 focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="eyebrow block mb-1 text-ink-700">Account Number</label>
            <input
              type="text"
              maxLength={18}
              placeholder="e.g. 50100234567890"
              value={bankDetails.accountNumber}
              onChange={(e) => setBankDetails({...bankDetails, accountNumber: e.target.value.replace(/\D/g, '')})}
              className="w-full h-11 px-3 rounded-control text-xs font-bold tabular-nums bg-white border border-black/15 text-ink-950 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="eyebrow block mb-1 text-ink-700">Account Beneficiary Name</label>
            <input
              type="text"
              placeholder="Full name as printed in bank record"
              value={bankDetails.accountName}
              onChange={(e) => setBankDetails({...bankDetails, accountName: e.target.value})}
              className="w-full h-11 px-3 rounded-control text-xs font-medium bg-white border border-black/15 text-ink-950 focus:outline-none"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-line">
            <button
              type="button"
              onClick={() => setIsWithdrawModalOpen(false)}
              className="btn-secondary text-xs py-2 px-3.5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary text-xs py-2 px-4"
            >
              {isSubmitting ? 'Submitting...' : 'Confirm Transfer'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

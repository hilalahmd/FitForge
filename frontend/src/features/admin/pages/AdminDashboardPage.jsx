import { useState, useEffect } from 'react'
import { ChevronRight, Loader2, ArrowUpRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, StatTile } from '../../../shared/components/EditorialPrimitives'
import Card from '../../../shared/components/Card'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import { SkeletonStat } from '../../../shared/components/Skeleton'

export default function AdminDashboardPage() {
  const navigate = useNavigate()
  const [pendingTrainers, setPendingTrainers] = useState([])
  const [dashboardStats, setDashboardStats] = useState({
    totalUsers: 0,
    activeTrainers: 0,
    monthlyRevenue: 0,
    commissionRevenue: 0,
    subscriptionRevenue: 0,
    recentRegistrations: []
  })
  const [loading, setLoading] = useState(true)

  const [isTxModalOpen, setIsTxModalOpen] = useState(false)
  const [txModalType, setTxModalType] = useState('commission') // 'commission' | 'subscription'
  const [txData, setTxData] = useState([])
  const [loadingTx, setLoadingTx] = useState(false)

  const openTxModal = async (type) => {
    setTxModalType(type)
    setIsTxModalOpen(true)
    setLoadingTx(true)
    try {
      const res = await fetch(`${API}/admin/revenue`, { credentials: 'include' })
      const data = await res.json()
      if (data.success && data.transactions) {
        const filtered = data.transactions.filter(tx => 
          type === 'subscription' 
            ? tx.planTier === 'platform_subscription'
            : tx.planTier !== 'platform_subscription'
        )
        setTxData(filtered)
      }
    } catch (error) {
      console.error("Failed to load tx details", error)
    } finally {
      setLoadingTx(false)
    }
  }

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [trainersRes, statsRes] = await Promise.all([
          fetch(`${API}/admin/trainers`, { credentials: 'include' }),
          fetch(`${API}/admin/dashboard`, { credentials: 'include' })
        ])

        if (trainersRes.ok) {
          const data = await trainersRes.json()
          setPendingTrainers(data.filter(t => t.status === 'pending'))
        }

        if (statsRes.ok) {
          const statsData = await statsRes.json()
          setDashboardStats(statsData)
        }
      } catch (err) {
        console.error("Failed to load dashboard data", err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  const handleApprove = async (trainerId) => {
    try {
      const res = await fetch(`${API}/admin/trainers/${trainerId}/approve`, {
        method: 'PUT',
        credentials: 'include'
      })
      if (res.ok) {
        setPendingTrainers(prev => prev.filter(t => t._id !== trainerId))
      }
    } catch (err) {
      console.error("Error approving trainer", err)
    }
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-['Inter_Tight'] text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="SYSTEM OVERVIEW"
        title="Admin Console"
        subtitle="Platform-wide telemetry, pending approvals, and ledger breakdown."
      />

      {/* 4 Stat Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {loading ? (
          <>
            <SkeletonStat />
            <SkeletonStat />
            <SkeletonStat />
            <SkeletonStat />
          </>
        ) : (
          <>
            <StatTile
              label="Total Registered Users"
              value={dashboardStats.totalUsers}
              meta="PLATFORM"
            />
            <StatTile
              label="Active Trainers"
              value={dashboardStats.activeTrainers}
              meta="COACHES"
            />
            <StatTile
              label="Monthly Revenue"
              value={`₹${(dashboardStats.monthlyRevenue || 0).toLocaleString()}`}
              meta="CURRENT CYCLE"
            />
            <StatTile
              label="Pending Approvals"
              value={pendingTrainers.length}
              meta="ACTION REQUIRED"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        {/* Left Column: Revenue Breakdown & Recent Registrations */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#55595F]">LEDGER TELEMETRY</span>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0B0B0C] mt-0.5">Revenue Breakdown</h2>
              </div>
              <LabelBox text="FISCAL OVERVIEW" />
            </div>

            {/* Monochrome Proportion Bar */}
            <div className="space-y-3">
              <div className="h-4 w-full bg-black/10 rounded-full overflow-hidden flex p-0.5">
                <div 
                  className="bg-[#0B0B0C] h-full rounded-full transition-all duration-700" 
                  style={{ width: `${dashboardStats.monthlyRevenue > 0 ? (dashboardStats.commissionRevenue / dashboardStats.monthlyRevenue) * 100 : 50}%` }}
                />
                <div 
                  className="bg-[#9EA3A9] h-full rounded-full transition-all duration-700 ml-1" 
                  style={{ width: `${dashboardStats.monthlyRevenue > 0 ? (dashboardStats.subscriptionRevenue / dashboardStats.monthlyRevenue) * 100 : 50}%` }}
                />
              </div>

              {/* Clickable Tiles to open Ledger Modal */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div 
                  onClick={() => openTxModal('commission')}
                  className="p-5 rounded-2xl glass-l2 border border-black/10 hover:border-black transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-[#0B0B0C]" />
                      <span className="text-xs font-bold text-[#55595F] uppercase tracking-wider">PT Commission (5%)</span>
                    </div>
                    <ArrowUpRight size={16} className="text-[#9EA3A9] group-hover:text-[#0B0B0C] transition-colors" />
                  </div>
                  <p className="text-2xl sm:text-3xl font-black font-['Syne'] text-[#0B0B0C]">
                    ₹{(dashboardStats.commissionRevenue || 0).toLocaleString()}
                  </p>
                </div>
                
                <div 
                  onClick={() => openTxModal('subscription')}
                  className="p-5 rounded-2xl glass-l2 border border-black/10 hover:border-black transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-[#9EA3A9]" />
                      <span className="text-xs font-bold text-[#55595F] uppercase tracking-wider">Platform Subscriptions</span>
                    </div>
                    <ArrowUpRight size={16} className="text-[#9EA3A9] group-hover:text-[#0B0B0C] transition-colors" />
                  </div>
                  <p className="text-2xl sm:text-3xl font-black font-['Syne'] text-[#0B0B0C]">
                    ₹{(dashboardStats.subscriptionRevenue || 0).toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          </Card>

          {/* Recent Registrations Card */}
          <Card className="p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between border-b border-black/10 pb-4">
              <h3 className="text-lg font-bold text-[#0B0B0C]">Recent Signups</h3>
              <button 
                onClick={() => navigate('/admin/users')}
                className="text-xs font-bold uppercase tracking-wider text-[#0B0B0C] hover:underline flex items-center gap-1 cursor-pointer"
              >
                View All Users <ChevronRight size={14} />
              </button>
            </div>

            {loading ? (
              <div className="py-8 flex justify-center"><Loader2 className="animate-spin text-[#55595F]" size={24} /></div>
            ) : (!dashboardStats.recentRegistrations || dashboardStats.recentRegistrations.length === 0) ? (
              <p className="text-sm text-[#55595F] py-6 text-center">No recent user registrations logged.</p>
            ) : (
              <div className="divide-y divide-black/5">
                {dashboardStats.recentRegistrations.slice(0, 5).map((user, idx) => (
                  <div key={user._id || idx} className="py-3 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-sm text-[#0B0B0C]">{user.name}</p>
                      <p className="text-xs text-[#55595F]">{user.email}</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/5 text-[#0B0B0C] border border-black/10">
                      {user.role}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Column: Pending Trainer Approvals Queue */}
        <div className="space-y-6">
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-black/10 pb-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#55595F]">GATEWAY REVIEW</span>
                <h3 className="text-lg font-bold text-[#0B0B0C]">Pending Coaches</h3>
              </div>
              <span className="w-6 h-6 rounded-full bg-[#0B0B0C] text-white text-xs font-bold flex items-center justify-center">
                {pendingTrainers.length}
              </span>
            </div>

            {loading ? (
              <div className="py-12 flex justify-center"><Loader2 className="animate-spin text-[#55595F]" size={24} /></div>
            ) : pendingTrainers.length === 0 ? (
              <div className="text-center py-12 space-y-2">
                <p className="text-sm font-bold text-[#0B0B0C]">Queue is clear</p>
                <p className="text-xs text-[#55595F]">All trainer applications have been reviewed.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingTrainers.slice(0, 5).map((trainer) => (
                  <div key={trainer._id} className="p-4 rounded-2xl glass-l1 border border-black/10 space-y-3">
                    <div>
                      <p className="font-bold text-sm text-[#0B0B0C]">{trainer.userId?.name || 'Applicant Coach'}</p>
                      <p className="text-xs text-[#55595F]">{trainer.userId?.email || 'No email'}</p>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => handleApprove(trainer._id)}
                        className="text-xs py-1.5 px-3"
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate('/admin/approvals')}
                        className="text-xs py-1.5 px-3"
                      >
                        Details
                      </Button>
                    </div>
                  </div>
                ))}

                {pendingTrainers.length > 5 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    fullWidth
                    onClick={() => navigate('/admin/approvals')}
                    className="text-xs"
                  >
                    View All {pendingTrainers.length} Pending →
                  </Button>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Transactions Modal */}
      <Modal
        isOpen={isTxModalOpen}
        onClose={() => setIsTxModalOpen(false)}
        title={txModalType === 'subscription' ? 'Platform Subscription Ledger' : 'Personal Training Commission Ledger'}
      >
        <div className="space-y-4">
          <p className="text-xs text-[#55595F]">
            Audit history for all settled transactions under this stream.
          </p>

          {loadingTx ? (
            <div className="py-12 flex justify-center"><Loader2 className="animate-spin text-[#55595F]" size={24} /></div>
          ) : txData.length === 0 ? (
            <p className="text-center py-8 text-sm text-[#55595F]">No recorded transactions found in this category.</p>
          ) : (
            <div className="max-h-80 overflow-y-auto divide-y divide-black/5">
              {txData.map((tx, idx) => (
                <div key={tx._id || idx} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-[#0B0B0C]">Order #{tx._id?.slice(-8) || idx + 1}</p>
                    <p className="text-[#55595F]">{tx.createdAt ? new Date(tx.createdAt).toLocaleDateString() : '—'}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#0B0B0C]">₹{(tx.amount || 0).toLocaleString()}</p>
                    <span className="text-[10px] text-[#067647] font-bold uppercase">Settled</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  )
}

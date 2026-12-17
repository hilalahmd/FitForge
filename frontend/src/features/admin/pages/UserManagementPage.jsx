import { useEffect, useState } from 'react'
import { Eye, ChevronLeft, ChevronRight, Send, Trash2 } from 'lucide-react'
import { PageHeader, StatusPill } from '../../../shared/components/EditorialPrimitives'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import Avatar from '../../../shared/components/Avatar'
import { Input, Select } from '../../../shared/components/Input'
import Table from '../../../shared/components/Table'
import { useAuth } from '../../../shared/context/AuthContext'
import { useToast, useConfirm } from '../../../shared/context/ToastContext'
import { apiClient } from '../../../shared/utils/api'
import { useApiData } from '../utils/useApiData'
import { formatDate, roleLabel, tierLabel, timeAgo } from '../utils/format'
import ReasonModal from '../components/ReasonModal'
import NotifyModal from '../components/NotifyModal'
import ErrorPanel from '../components/ErrorPanel'

const PAGE_SIZE = 20

/** Plan text for a client row: effective tier plus expiry. */
function PlanCell({ u }) {
  if (u.role !== 'user') return <span className="text-xs text-[#55595F]">—</span>
  const paidRaw = u.subscriptionTier && u.subscriptionTier !== 'free'
  const expired = paidRaw && u.activeTier === 'free'
  return (
    <div className="text-xs">
      <p className="font-bold text-[#0B0B0C]">{tierLabel(u.activeTier || 'free')}</p>
      {expired ? (
        <p className="text-[#55595F]">{tierLabel(u.subscriptionTier)} expired {formatDate(u.subscriptionExpiresAt)}</p>
      ) : paidRaw ? (
        <p className="text-[#55595F]">{u.subscriptionExpiresAt ? `Until ${formatDate(u.subscriptionExpiresAt)}` : 'No expiry date'}</p>
      ) : null}
    </div>
  )
}

export default function UserManagementPage() {
  const { user: me, role: myRole } = useAuth()
  const isAdmin = myRole === 'admin'
  const toast = useToast()
  const confirm = useConfirm()

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)

  const [selectedUser, setSelectedUser] = useState(null)
  const [reasonAction, setReasonAction] = useState(null) // { kind: 'suspend'|'activate'|'delete', user }
  const [notifyTarget, setNotifyTarget] = useState(null)

  // Debounce the search box.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [searchInput])

  const { data, error, loading, refreshing, reload, mutate } = useApiData('/admin/users', {
    page,
    limit: PAGE_SIZE,
    search: search || undefined,
    role: roleFilter || undefined,
    status: statusFilter || undefined
  })
  const users = data?.data || []
  const pagination = data?.pagination || { currentPage: page, totalPages: 1, totalRecords: 0 }

  const isSelf = (u) => me?._id && String(u._id) === String(me._id)
  // Managers cannot act on admins; nobody acts on their own account (the server refuses both).
  const canChangeStatus = (u) => !isSelf(u) && (isAdmin || u.role !== 'admin')
  const canDelete = (u) => isAdmin && !isSelf(u)
  const canNotify = (u) => ['user', 'trainer', 'wellness_coach'].includes(u.role)

  const patchUser = (id, patch) => {
    mutate((prev) => (prev ? { ...prev, data: (prev.data || []).map((u) => (u._id === id ? { ...u, ...patch } : u)) } : prev))
    setSelectedUser((s) => (s?._id === id ? { ...s, ...patch } : s))
  }

  const startSuspend = async (u) => {
    const ok = await confirm({
      title: 'Suspend this account?',
      message: `${u.name || u.email} will be signed out everywhere and cannot sign in until reactivated. You will be asked for a reason.`,
      confirmText: 'Continue',
      type: 'danger'
    })
    if (ok) setReasonAction({ kind: 'suspend', user: u })
  }

  const startDelete = async (u) => {
    const ok = await confirm({
      title: 'Delete this account permanently?',
      message: `${u.name || u.email} and all of their data (messages, plans, logs, bookings) will be removed. This cannot be undone. You will be asked for a reason.`,
      confirmText: 'Continue',
      type: 'danger'
    })
    if (ok) setReasonAction({ kind: 'delete', user: u })
  }

  const submitReason = async (text) => {
    const { kind, user: target } = reasonAction
    if (kind === 'delete') {
      const { data: res } = await apiClient.delete(`/admin/users/${target._id}`, { reason: text })
      toast.success(res.message || 'Account deleted')
      setReasonAction(null)
      setSelectedUser(null)
      reload()
      return
    }
    const body = kind === 'activate' ? (text ? { reason: text } : {}) : { reason: text }
    const { data: res } = await apiClient.put(`/admin/users/${target._id}/${kind}`, body)
    toast.success(res.message || 'Saved')
    patchUser(target._id, { status: res.user?.status || (kind === 'suspend' ? 'suspended' : 'active') })
    setReasonAction(null)
  }

  const reasonCopy = {
    suspend: { title: 'Suspend account', label: 'Reason', confirmLabel: 'Suspend account', variant: 'danger', description: 'Saved in the audit log.' },
    activate: { title: 'Reactivate account', label: 'Note', confirmLabel: 'Reactivate', variant: 'primary', description: 'The person can sign in again.' },
    delete: { title: 'Delete account', label: 'Reason', confirmLabel: 'Delete permanently', variant: 'danger', description: 'Saved in the audit log. Coaches with a pending payout or unpaid balance cannot be deleted.' }
  }[reasonAction?.kind || 'suspend']

  const statusButton = (u, size = 'sm') => {
    if (!canChangeStatus(u)) return null
    const cls = size === 'sm' ? 'text-xs py-1.5 px-3' : ''
    return u.status === 'suspended' ? (
      <Button size={size} variant="secondary" onClick={() => setReasonAction({ kind: 'activate', user: u })} className={cls}>
        Reactivate
      </Button>
    ) : (
      <Button size={size} variant="danger" onClick={() => startSuspend(u)} className={cls}>
        Suspend
      </Button>
    )
  }

  const columns = [
    {
      header: 'Account',
      render: (u) => (
        <div className="flex items-center gap-3">
          <Avatar src={u.avatar} name={u.name || u.email} />
          <div className="min-w-0">
            <p className="font-bold text-sm text-[#0B0B0C]">{u.name || 'No name'}{isSelf(u) ? ' (you)' : ''}</p>
            <p className="text-xs text-[#55595F] break-all">{u.email}</p>
          </div>
        </div>
      )
    },
    {
      header: 'Role',
      render: (u) => (
        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-black/5 text-[#0B0B0C] border border-black/10 whitespace-nowrap">
          {roleLabel(u.role)}
        </span>
      )
    },
    { header: 'Plan', render: (u) => <PlanCell u={u} /> },
    {
      header: 'Status',
      render: (u) => (
        <div className="flex flex-col items-start gap-1">
          <StatusPill status={u.status || 'active'} />
          {u.isVerified === false && <span className="text-[11px] text-[#55595F]">Email not verified</span>}
        </div>
      )
    },
    { header: 'Joined', render: (u) => <span className="text-xs text-[#55595F]">{formatDate(u.createdAt)}</span> },
    { header: 'Last active', render: (u) => <span className="text-xs text-[#55595F]">{timeAgo(u.lastActive)}</span> },
    {
      header: 'Actions',
      render: (u) => (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setSelectedUser(u)} className="text-xs py-1.5 px-3 flex items-center gap-1">
            <Eye size={14} aria-hidden="true" /> Details
          </Button>
          {statusButton(u)}
        </div>
      )
    }
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-sans text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="MEMBERSHIP DIRECTORY"
        title="User Management"
        subtitle={isAdmin
          ? 'Find accounts, check plans, and suspend, reactivate or delete accounts.'
          : 'Find client and coach accounts, check plans, and suspend or reactivate accounts.'}
      />

      <div className="flex flex-col lg:flex-row gap-4 lg:items-end justify-between">
        <div className="w-full lg:max-w-md">
          <Input
            label="Search"
            type="search"
            placeholder="Name or email"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
          <Select label="Role" value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1) }} className="sm:w-52">
            <option value="">All roles{isAdmin ? ' (except admins)' : ''}</option>
            <option value="user">Clients</option>
            <option value="trainer">Trainers</option>
            <option value="wellness_coach">Wellness coaches</option>
            {isAdmin && <option value="admin">Admins</option>}
          </Select>
          <Select label="Status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }} className="sm:w-44">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </Select>
        </div>
      </div>

      {error ? (
        <ErrorPanel error={error} title="Could not load accounts" onRetry={reload} />
      ) : (
        <div className={refreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'} aria-busy={refreshing}>
          <Table
            columns={columns}
            data={users}
            loading={loading}
            emptyTitle="No accounts found"
            emptyMessage={search || roleFilter || statusFilter ? 'Try a different search or filter.' : 'There are no accounts yet.'}
          />
        </div>
      )}

      {!error && !loading && pagination.totalRecords > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-2 pt-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#55595F]">
            Page {pagination.currentPage} of {Math.max(pagination.totalPages, 1)} · {pagination.totalRecords} accounts
          </p>
          {pagination.totalPages > 1 && (
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => Math.max(p - 1, 1))} className="px-3">
                <ChevronLeft size={16} aria-hidden="true" /> Previous
              </Button>
              <Button size="sm" variant="secondary" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="px-3">
                Next <ChevronRight size={16} aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
      )}

      <Modal isOpen={Boolean(selectedUser)} onClose={() => setSelectedUser(null)} title="Account details">
        {selectedUser && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 border-b border-black/10 pb-5">
              <Avatar src={selectedUser.avatar} name={selectedUser.name || selectedUser.email} size="lg" />
              <div className="min-w-0">
                <h3 className="text-xl font-bold text-[#0B0B0C]">{selectedUser.name || 'No name'}</h3>
                <p className="text-sm text-[#55595F] break-all">{selectedUser.email}</p>
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-black/5 border border-black/10">
                    {roleLabel(selectedUser.role)}
                  </span>
                  <StatusPill status={selectedUser.status || 'active'} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <Fact label="Plan"><PlanCell u={selectedUser} /></Fact>
              <Fact label="Coach assigned">{selectedUser.role === 'user' ? (selectedUser.assignedTrainer ? (selectedUser.assignedTrainer.name || 'Yes') : 'No') : '—'}</Fact>
              <Fact label="Email verified">{selectedUser.isVerified ? 'Yes' : 'No'}</Fact>
              <Fact label="Sign-in method">{selectedUser.authProvider === 'google' ? 'Google' : 'Password'}</Fact>
              <Fact label="Joined">{formatDate(selectedUser.createdAt)}</Fact>
              <Fact label="Last active">{timeAgo(selectedUser.lastActive)}</Fact>
            </div>
            <p className="text-xs text-[#55595F]">Account ID <span className="font-mono break-all">{selectedUser._id}</span></p>

            <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-black/10">
              {canNotify(selectedUser) && (
                <Button variant="secondary" onClick={() => setNotifyTarget({ _id: selectedUser._id, name: selectedUser.name || selectedUser.email })} className="flex items-center gap-2">
                  <Send size={14} aria-hidden="true" /> Notify
                </Button>
              )}
              {statusButton(selectedUser, 'md')}
              {canDelete(selectedUser) && (
                <Button variant="danger" onClick={() => startDelete(selectedUser)} className="flex items-center gap-2">
                  <Trash2 size={14} aria-hidden="true" /> Delete account
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ReasonModal
        isOpen={Boolean(reasonAction)}
        onClose={() => setReasonAction(null)}
        title={reasonCopy.title}
        description={reasonCopy.description}
        label={reasonCopy.label}
        optional={reasonAction?.kind === 'activate'}
        confirmLabel={reasonCopy.confirmLabel}
        confirmVariant={reasonCopy.variant}
        onSubmit={submitReason}
      >
        {reasonAction && (
          <p className="text-sm font-bold">{reasonAction.user.name || reasonAction.user.email} · {roleLabel(reasonAction.user.role)}</p>
        )}
      </ReasonModal>

      <NotifyModal isOpen={Boolean(notifyTarget)} target={notifyTarget} onClose={() => setNotifyTarget(null)} />
    </div>
  )
}

function Fact({ label, children }) {
  return (
    <div className="p-3.5 rounded-xl glass-l1 border border-black/5">
      <span className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#55595F] block mb-1">{label}</span>
      <div className="font-medium text-[#0B0B0C]">{children}</div>
    </div>
  )
}

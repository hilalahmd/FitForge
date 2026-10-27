import { useState, useEffect } from 'react'
import { Search, Eye, Ban, Trash2, X, ChevronLeft, ChevronRight, User } from 'lucide-react'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, StatusPill } from '../../../shared/components/EditorialPrimitives'
import Card from '../../../shared/components/Card'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import { Input, Select } from '../../../shared/components/Input'
import Table from '../../../shared/components/Table'

export default function UserManagementPage() {
  const [selectedUser, setSelectedUser] = useState(null)
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [roleFilter, setRoleFilter] = useState('All Roles')
  const [statusFilter, setStatusFilter] = useState('All Statuses')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  useEffect(() => {
    setPage(1)
  }, [searchTerm, roleFilter, statusFilter])

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const params = new URLSearchParams()
        params.append('page', page)
        params.append('limit', 10)
        if (searchTerm) params.append('search', searchTerm)
        if (roleFilter !== 'All Roles') params.append('role', roleFilter)
        if (statusFilter !== 'All Statuses') params.append('status', statusFilter)

        const res = await fetch(`${API}/admin/users?${params.toString()}`, { credentials: 'include' })
        if (res.ok) {
          const result = await res.json()
          setUsers(result.data || [])
          if (result.pagination) {
            setTotalPages(result.pagination.totalPages)
          }
        }
      } catch (err) {
        console.error("Failed to load users", err)
      } finally {
        setLoading(false)
      }
    }
    const timer = setTimeout(fetchUsers, 300)
    return () => clearTimeout(timer)
  }, [page, searchTerm, roleFilter, statusFilter])

  const handleSuspend = async (userId, currentStatus) => {
    try {
      const res = await fetch(`${API}/admin/users/${userId}/suspend`, {
        method: 'PUT',
        credentials: 'include'
      })
      if (res.ok) {
        setUsers(prev => prev.map(u => u._id === userId ? { ...u, status: currentStatus === 'active' ? 'suspended' : 'active' } : u))
        if (selectedUser && selectedUser._id === userId) {
          setSelectedUser(prev => ({ ...prev, status: currentStatus === 'active' ? 'suspended' : 'active' }))
        }
      }
    } catch (err) {
      console.error("Failed to update status", err)
    }
  }

  const columns = [
    {
      header: 'Account Identity',
      render: (u) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-black/5 border border-black/10 flex items-center justify-center font-bold text-sm text-[#0B0B0C] shrink-0">
            {u.name?.charAt(0) || 'U'}
          </div>
          <div>
            <p className="font-bold text-sm text-[#0B0B0C]">{u.name || 'Anonymous'}</p>
            <p className="text-xs text-[#55595F]">{u.email}</p>
          </div>
        </div>
      )
    },
    {
      header: 'Assigned Role',
      render: (u) => (
        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/5 text-[#0B0B0C] border border-black/10">
          {u.role}
        </span>
      )
    },
    {
      header: 'Account Status',
      render: (u) => {
        const variant = u.status === 'active' ? 'success' : 'danger'
        return <StatusPill label={(u.status || 'ACTIVE').toUpperCase()} variant={variant} />
      }
    },
    {
      header: 'Registered Date',
      render: (u) => (
        <span className="text-xs text-[#55595F]">
          {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}
        </span>
      )
    },
    {
      header: 'Actions',
      render: (u) => (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setSelectedUser(u)}
            className="text-xs py-1.5 px-3 flex items-center gap-1"
          >
            <Eye size={14} /> Profile
          </Button>
          <Button
            size="sm"
            variant={u.status === 'active' ? 'danger' : 'secondary'}
            onClick={() => handleSuspend(u._id, u.status)}
            className="text-xs py-1.5 px-3"
          >
            {u.status === 'active' ? 'Suspend' : 'Activate'}
          </Button>
        </div>
      )
    }
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-['Inter_Tight'] text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="MEMBERSHIP DIRECTORY"
        title="User Management"
        subtitle="Manage all platform member accounts, role privileges, and suspension controls."
      />

      {/* Filter Row */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="w-full sm:max-w-md">
          <Input
            type="text"
            placeholder="Search by member name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-11"
          />
        </div>

        <div className="flex gap-3 w-full sm:w-auto">
          <Select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-11"
          >
            <option value="All Roles">All Roles</option>
            <option value="user">Clients (User)</option>
            <option value="trainer">Personal Trainers</option>
            <option value="wellness_coach">Wellness Coaches</option>
            <option value="manager">Desk Managers</option>
            <option value="admin">Administrators</option>
          </Select>

          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-11"
          >
            <option value="All Statuses">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </Select>
        </div>
      </div>

      {/* Users Table */}
      <Table
        columns={columns}
        data={users}
        loading={loading}
        emptyTitle="No members found"
        emptyMessage="Try adjusting your search criteria or role filters."
      />

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-2 pt-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#55595F]">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage(prev => Math.max(prev - 1, 1))}
              className="px-3"
            >
              <ChevronLeft size={16} /> Previous
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={page >= totalPages}
              onClick={() => setPage(prev => Math.min(prev + 1, totalPages))}
              className="px-3"
            >
              Next <ChevronRight size={16} />
            </Button>
          </div>
        </div>
      )}

      {/* User Details Slide-out Drawer / Modal */}
      <Modal
        isOpen={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        title="Member Dossier"
      >
        {selectedUser && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 border-b border-black/10 pb-5">
              <div className="w-16 h-16 rounded-full bg-[#0B0B0C] text-white flex items-center justify-center font-black font-['Syne'] text-xl">
                {selectedUser.name?.charAt(0) || 'U'}
              </div>
              <div>
                <h3 className="text-xl font-bold text-[#0B0B0C]">{selectedUser.name}</h3>
                <p className="text-sm text-[#55595F]">{selectedUser.email}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/5 text-[#0B0B0C] border border-black/10">
                    {selectedUser.role}
                  </span>
                  <StatusPill
                    label={(selectedUser.status || 'ACTIVE').toUpperCase()}
                    variant={selectedUser.status === 'active' ? 'success' : 'danger'}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl glass-l1 border border-black/5">
                <span className="text-[10px] font-bold uppercase text-[#55595F] block mb-1">Account ID</span>
                <span className="font-mono text-[11px] text-[#0B0B0C] break-all">{selectedUser._id}</span>
              </div>
              <div className="p-3.5 rounded-xl glass-l1 border border-black/5">
                <span className="text-[10px] font-bold uppercase text-[#55595F] block mb-1">Creation Date</span>
                <span className="font-medium text-[#0B0B0C]">{selectedUser.createdAt ? new Date(selectedUser.createdAt).toLocaleDateString() : '—'}</span>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button
                variant="secondary"
                onClick={() => setSelectedUser(null)}
              >
                Close
              </Button>
              <Button
                variant={selectedUser.status === 'active' ? 'danger' : 'primary'}
                onClick={() => handleSuspend(selectedUser._id, selectedUser.status)}
              >
                {selectedUser.status === 'active' ? 'Suspend Account' : 'Reactivate Account'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

import { useState, useEffect, useCallback } from 'react'
import { Search, Plus, MoreVertical, Edit, Trash2, Loader2, AlertCircle, X, Eye, EyeOff } from 'lucide-react'
import Modal from '../../../shared/components/Modal'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, StatusPill } from '../../../shared/components/EditorialPrimitives'
import Button from '../../../shared/components/Button'
import { Input, Select } from '../../../shared/components/Input'
import Table from '../../../shared/components/Table'

export default function ManagerManagementPage() {
  const [managers, setManagers] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [roleFilter, setRoleFilter] = useState('All Roles')
  
  const [modalOpen, setModalOpen] = useState(false)
  const [editingManager, setEditingManager] = useState(null)
  
  const [formName, setFormName] = useState('')
  const [formEmail, setFormEmail] = useState('')
  const [formPassword, setFormPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [formStatus, setFormStatus] = useState('active')
  const [submitting, setSubmitting] = useState(false)
  const [toastMsg, setToastMsg] = useState(null)

  const fetchManagers = useCallback(async () => {
    try {
      setLoading(true)
      const res = await fetch(`${API}/managers`, { credentials: 'include' })
      const data = await res.json()
      if (res.ok) {
        setManagers(data)
      } else {
        setToastMsg(data.message || 'Failed to fetch managers')
      }
    } catch (err) {
      setToastMsg('Error fetching managers')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchManagers()
  }, [fetchManagers])

  const openAddModal = () => {
    setEditingManager(null)
    setFormName('')
    setFormEmail('')
    setFormPassword('')
    setFormStatus('active')
    setModalOpen(true)
  }

  const openEditModal = (manager) => {
    setEditingManager(manager)
    setFormName(manager.name)
    setFormEmail(manager.email)
    setFormPassword('')
    setFormStatus(manager.status || 'active')
    setModalOpen(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    
    try {
      if (editingManager) {
        const res = await fetch(`${API}/managers/${editingManager._id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            name: formName,
            status: formStatus
          })
        })
        const data = await res.json()
        if (res.ok) {
          setModalOpen(false)
          fetchManagers()
        } else {
          setToastMsg(data.message || 'Update failed')
        }
      } else {
        const res = await fetch(`${API}/managers`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            name: formName,
            email: formEmail,
            password: formPassword,
            status: formStatus
          })
        })
        const data = await res.json()
        if (res.ok) {
          setModalOpen(false)
          fetchManagers()
        } else {
          setToastMsg(data.message || 'Creation failed')
        }
      }
    } catch (err) {
      setToastMsg('Network error executing manager update')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id) => {
    try {
      const res = await fetch(`${API}/managers/${id}`, {
        method: 'DELETE',
        credentials: 'include'
      })
      if (res.ok) {
        fetchManagers()
      } else {
        const data = await res.json()
        setToastMsg(data.message || 'Delete failed')
      }
    } catch (err) {
      setToastMsg('Network error deleting manager')
    }
  }

  const filteredManagers = managers.filter(m => {
    const query = searchTerm.toLowerCase()
    return (m.name?.toLowerCase().includes(query) || m.email?.toLowerCase().includes(query))
  })

  const columns = [
    {
      header: 'Manager Identity',
      render: (m) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-black/5 border border-black/10 flex items-center justify-center font-bold text-sm text-[#0B0B0C] shrink-0">
            {m.name?.charAt(0) || 'M'}
          </div>
          <div>
            <p className="font-bold text-sm text-[#0B0B0C]">{m.name}</p>
            <p className="text-xs text-[#55595F]">{m.email}</p>
          </div>
        </div>
      )
    },
    {
      header: 'Status',
      render: (m) => {
        const variant = m.status === 'active' ? 'success' : 'danger'
        return <StatusPill label={(m.status || 'ACTIVE').toUpperCase()} variant={variant} />
      }
    },
    {
      header: 'Registered',
      render: (m) => (
        <span className="text-xs text-[#55595F]">
          {m.createdAt ? new Date(m.createdAt).toLocaleDateString() : '—'}
        </span>
      )
    },
    {
      header: 'Actions',
      render: (m) => (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => openEditModal(m)}
            className="text-xs py-1.5 px-3"
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => handleDelete(m._id)}
            className="text-xs py-1.5 px-3"
          >
            Delete
          </Button>
        </div>
      )
    }
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-['Inter_Tight'] text-[#0B0B0C] pb-12">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <PageHeader
          eyebrow="OPERATIONAL STAFF"
          title="Manager Roster"
          subtitle="Provision and manage supervisory desk staff across platform divisions."
        />
        <Button
          variant="primary"
          onClick={openAddModal}
          className="flex items-center gap-2 shrink-0"
        >
          <Plus size={16} /> New Manager
        </Button>
      </div>

      {toastMsg && (
        <div className="p-4 rounded-2xl glass-l2 border border-black/10 text-xs font-bold text-[#B42318] flex items-center justify-between">
          <span>{toastMsg}</span>
          <button onClick={() => setToastMsg(null)} className="cursor-pointer">✕</button>
        </div>
      )}

      {/* Filter Row */}
      <div className="w-full sm:max-w-md">
        <Input
          type="text"
          placeholder="Search by manager name or email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="h-11"
        />
      </div>

      {/* Table */}
      <Table
        columns={columns}
        data={filteredManagers}
        loading={loading}
        emptyTitle="No managers appointed"
        emptyMessage="Click 'New Manager' above to provision your first supervisory account."
      />

      {/* Provision / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingManager ? 'Update Manager Credentials' : 'Provision New Desk Manager'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Full Name"
            type="text"
            required
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
            placeholder="e.g. Maya Krishnan"
          />

          {!editingManager && (
            <>
              <Input
                label="Email Address"
                type="email"
                required
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                placeholder="manager@fitforge.app"
              />

              <Input
                label="Temporary Password"
                type={showPassword ? 'text' : 'password'}
                required
                value={formPassword}
                onChange={(e) => setFormPassword(e.target.value)}
                placeholder="••••••••••••"
              />
            </>
          )}

          <Select
            label="Account Status"
            value={formStatus}
            onChange={(e) => setFormStatus(e.target.value)}
          >
            <option value="active">Active Privileges</option>
            <option value="inactive">Inactive</option>
          </Select>

          <div className="flex justify-end gap-3 pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={submitting}
            >
              {submitting ? 'Saving...' : editingManager ? 'Save Changes' : 'Create Manager'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

import { useState } from 'react'
import { Plus } from 'lucide-react'
import Modal from '../../../shared/components/Modal'
import { PageHeader, StatusPill } from '../../../shared/components/EditorialPrimitives'
import Button from '../../../shared/components/Button'
import Avatar from '../../../shared/components/Avatar'
import { Input, PasswordInput, Select, Textarea, PasswordStrengthBar } from '../../../shared/components/Input'
import Table from '../../../shared/components/Table'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { useToast, useConfirm } from '../../../shared/context/ToastContext'
import { useApiData } from '../utils/useApiData'
import { formatDate } from '../utils/format'
import ReasonModal from '../components/ReasonModal'
import ErrorPanel from '../components/ErrorPanel'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Mirrors the server password rule: 8–128 chars, upper, lower and a digit. */
const passwordProblem = (pw) => {
  if (pw.length < 8 || pw.length > 128) return 'Use 8 to 128 characters.'
  if (!/[A-Z]/.test(pw)) return 'Add an upper-case letter.'
  if (!/[a-z]/.test(pw)) return 'Add a lower-case letter.'
  if (!/\d/.test(pw)) return 'Add a digit.'
  return ''
}

export default function ManagerManagementPage() {
  const toast = useToast()
  const confirm = useConfirm()
  const { data, error, loading, reload, mutate } = useApiData('/managers')
  const managers = data?.data || []

  const [searchTerm, setSearchTerm] = useState('')
  const [modal, setModal] = useState(null) // { mode: 'create' } | { mode: 'edit', manager }
  const [deleting, setDeleting] = useState(null)

  const filteredManagers = managers.filter((m) => {
    const q = searchTerm.toLowerCase()
    return !q || m.name?.toLowerCase().includes(q) || m.email?.toLowerCase().includes(q)
  })

  const startDelete = async (m) => {
    const ok = await confirm({
      title: 'Delete this manager?',
      message: `${m.name} (${m.email}) will be signed out and the account removed. This cannot be undone.`,
      confirmText: 'Continue',
      type: 'danger'
    })
    if (ok) setDeleting(m)
  }

  const submitDelete = async (reason) => {
    const { data: res } = await apiClient.delete(`/managers/${deleting._id}`, reason ? { reason } : undefined)
    toast.success(res.message || 'Manager deleted')
    mutate((prev) => (prev ? { ...prev, data: (prev.data || []).filter((m) => m._id !== deleting._id) } : prev))
    setDeleting(null)
  }

  const handleSaved = (manager, isNew) => {
    mutate((prev) => {
      const list = prev?.data || []
      return { ...(prev || {}), data: isNew ? [manager, ...list] : list.map((m) => (m._id === manager._id ? manager : m)) }
    })
    setModal(null)
  }

  const columns = [
    {
      header: 'Manager',
      render: (m) => (
        <div className="flex items-center gap-3">
          <Avatar name={m.name} />
          <div className="min-w-0">
            <p className="font-bold text-sm text-[#0B0B0C]">{m.name}</p>
            <p className="text-xs text-[#55595F] break-all">{m.email}</p>
          </div>
        </div>
      )
    },
    { header: 'Status', render: (m) => <StatusPill status={m.status || 'active'} /> },
    { header: 'Created', render: (m) => <span className="text-xs text-[#55595F]">{formatDate(m.createdAt)}</span> },
    {
      header: 'Actions',
      render: (m) => (
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setModal({ mode: 'edit', manager: m })} className="text-xs py-1.5 px-3">
            Edit
          </Button>
          <Button size="sm" variant="danger" onClick={() => startDelete(m)} className="text-xs py-1.5 px-3">
            Delete
          </Button>
        </div>
      )
    }
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-sans text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="OPERATIONAL STAFF"
        title="Manager Roster"
        subtitle="Create manager accounts, rename them, suspend or reactivate them, or remove them."
        action={
          <Button variant="primary" onClick={() => setModal({ mode: 'create' })} className="flex items-center gap-2">
            <Plus size={16} aria-hidden="true" /> New manager
          </Button>
        }
      />

      <div className="w-full sm:max-w-md">
        <Input
          label="Search"
          type="search"
          placeholder="Manager name or email"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {error ? (
        <ErrorPanel error={error} title="Could not load managers" onRetry={reload} />
      ) : (
        <Table
          columns={columns}
          data={filteredManagers}
          loading={loading}
          emptyTitle={searchTerm ? 'No managers match' : 'No managers yet'}
          emptyMessage={searchTerm ? 'Try a different name or email.' : 'Use "New manager" to create the first manager account.'}
        />
      )}

      <Modal
        isOpen={Boolean(modal)}
        onClose={() => setModal(null)}
        title={modal?.mode === 'edit' ? 'Edit manager' : 'New manager'}
        subtitle={modal?.mode === 'edit' ? modal.manager.email : 'They sign in with this email and password at the manager login.'}
      >
        {modal && (
          <ManagerForm
            key={modal.mode === 'edit' ? modal.manager._id : 'new'}
            manager={modal.mode === 'edit' ? modal.manager : null}
            onCancel={() => setModal(null)}
            onSaved={handleSaved}
            toast={toast}
            confirm={confirm}
          />
        )}
      </Modal>

      <ReasonModal
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete manager"
        description="The reason is saved in the audit log."
        optional
        confirmLabel="Delete manager"
        onSubmit={submitDelete}
      >
        {deleting && <p className="text-sm font-bold">{deleting.name} · {deleting.email}</p>}
      </ReasonModal>
    </div>
  )
}

function ManagerForm({ manager, onCancel, onSaved, toast, confirm }) {
  const isEdit = Boolean(manager)
  const [name, setName] = useState(manager?.name || '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState(manager?.status || 'active')
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [busy, setBusy] = useState(false)

  const statusChanged = isEdit && status !== manager.status

  const validate = () => {
    const next = {}
    const n = name.trim()
    if (n.length < 2 || n.length > 80) next.name = 'Name must be 2 to 80 characters.'
    if (!isEdit && !EMAIL_RE.test(email.trim())) next.email = 'Enter a valid email address.'
    if (!isEdit || password) {
      const p = passwordProblem(password)
      if (p) next.password = p
    }
    if (reason.trim().length > 500) next.reason = 'Keep it under 500 characters.'
    return next
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const next = validate()
    setErrors(next)
    if (Object.keys(next).length) return

    if (isEdit && statusChanged && status === 'suspended') {
      const ok = await confirm({
        title: 'Suspend this manager?',
        message: `${manager.name} will be signed out at once and cannot sign in until reactivated.`,
        confirmText: 'Suspend',
        type: 'danger'
      })
      if (!ok) return
    }

    setBusy(true)
    setSubmitError('')
    try {
      if (isEdit) {
        const body = {}
        if (name.trim() !== manager.name) body.name = name.trim()
        if (statusChanged) body.status = status
        if (password) body.password = password
        if (reason.trim()) body.reason = reason.trim()
        const { data } = await apiClient.put(`/managers/${manager._id}`, body)
        if (data.message === 'Nothing to change') toast.info('Nothing to change')
        else toast.success(data.message || 'Manager updated')
        onSaved(data.manager || { ...manager, ...body }, false)
      } else {
        const { data } = await apiClient.post('/managers', { name: name.trim(), email: email.trim(), password })
        toast.success(data.message || 'Manager created')
        onSaved(data.manager, true)
      }
    } catch (err) {
      if (err?.data?.errors) setErrors(err.data.errors)
      setSubmitError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <Input
        label="Full name"
        required
        maxLength={80}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={errors.name}
        autoComplete="off"
      />

      {!isEdit && (
        <>
          <Input
            label="Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
            autoComplete="off"
          />
          <div className="space-y-2">
            <PasswordInput
              label="Temporary password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              autoComplete="new-password"
              helperText="8 to 128 characters with an upper-case letter, a lower-case letter and a digit."
            />
            {password && <PasswordStrengthBar password={password} />}
          </div>
          <p className="text-xs text-[#55595F]">
            Share the password privately. Managers cannot use the forgot-password flow.
          </p>
        </>
      )}

      {isEdit && (
        <>
          <div className="space-y-2">
            <PasswordInput
              label="New password (optional)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              autoComplete="new-password"
              helperText="Leave empty to keep the current password. Setting one signs the manager out everywhere."
            />
            {password && <PasswordStrengthBar password={password} />}
          </div>
          <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </Select>
          {statusChanged && (
            <Textarea
              label="Reason (optional, saved in the audit log)"
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              error={errors.reason}
            />
          )}
        </>
      )}

      {submitError && <p role="alert" className="text-sm font-medium text-[#B42318]">{submitError}</p>}

      <div className="flex justify-end gap-3 pt-3">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="submit" variant="primary" loading={busy} disabled={busy}>
          {isEdit ? 'Save changes' : 'Create manager'}
        </Button>
      </div>
    </form>
  )
}

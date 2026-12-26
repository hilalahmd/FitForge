import { useState } from 'react'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import { Input, Textarea } from '../../../shared/components/Input'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { useToast } from '../../../shared/context/ToastContext'

/**
 * Sends an in-app notification to a client or coach (POST /managers/notify, staff only).
 * `target` = { _id (User id), name }.
 */
export default function NotifyModal({ isOpen, onClose, target, defaultTitle = '', defaultBody = '' }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Send a notification" subtitle={target?.name ? `To ${target.name}` : undefined} size="sm">
      {isOpen && target && (
        <NotifyForm target={target} onClose={onClose} defaultTitle={defaultTitle} defaultBody={defaultBody} />
      )}
    </Modal>
  )
}

function NotifyForm({ target, onClose, defaultTitle, defaultBody }) {
  const toast = useToast()
  const [title, setTitle] = useState(defaultTitle)
  const [body, setBody] = useState(defaultBody)
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    const t = title.trim()
    const b = body.trim()
    const next = {}
    if (t.length < 2 || t.length > 100) next.title = 'Title must be 2 to 100 characters.'
    if (b.length < 2 || b.length > 1000) next.body = 'Message must be 2 to 1000 characters.'
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    setSubmitError('')
    try {
      await apiClient.post('/managers/notify', { userId: target._id, title: t, body: b })
      toast.success(`Notification sent to ${target.name || 'the user'}`)
      onClose()
    } catch (err) {
      setSubmitError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <p className="text-sm text-ink-500">
        It appears in their notifications right away. Keep it short and specific.
      </p>
      <Input
        label="Title"
        required
        maxLength={100}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        error={errors.title}
      />
      <Textarea
        label="Message"
        required
        rows={4}
        maxLength={1000}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        error={errors.body}
        helperText={`${body.trim().length}/1000`}
      />
      {submitError && <p role="alert" className="text-sm font-medium text-status-danger">{submitError}</p>}
      <div className="flex justify-end gap-3 pt-1">
        <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" variant="primary" loading={busy} disabled={busy}>Send</Button>
      </div>
    </form>
  )
}

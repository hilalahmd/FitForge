import { useState } from 'react'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import { Textarea } from '../../../shared/components/Input'
import { errorMessage } from '../../../shared/utils/api'

/**
 * Small form that collects a reason (or remarks) before a staff action is sent.
 * `onSubmit(text)` performs the request; if it throws, the message is shown inline
 * and the dialog stays open. The form mounts fresh each time the modal opens.
 */
export default function ReasonModal({
  isOpen,
  onClose,
  title,
  description,
  label = 'Reason',
  placeholder,
  minLength = 3,
  maxLength = 500,
  optional = false,
  confirmLabel = 'Confirm',
  confirmVariant = 'danger',
  onSubmit,
  children
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="sm">
      {isOpen && (
        <ReasonForm
          onClose={onClose}
          description={description}
          label={label}
          placeholder={placeholder}
          minLength={minLength}
          maxLength={maxLength}
          optional={optional}
          confirmLabel={confirmLabel}
          confirmVariant={confirmVariant}
          onSubmit={onSubmit}
        >
          {children}
        </ReasonForm>
      )}
    </Modal>
  )
}

function ReasonForm({ onClose, description, label, placeholder, minLength, maxLength, optional, confirmLabel, confirmVariant, onSubmit, children }) {
  const [value, setValue] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    const text = value.trim()
    if (!optional || text) {
      if (text.length < minLength) {
        setFieldError(`Please write at least ${minLength} characters.`)
        return
      }
    }
    if (text.length > maxLength) {
      setFieldError(`Please keep it under ${maxLength} characters.`)
      return
    }
    setFieldError('')
    setSubmitError('')
    setBusy(true)
    try {
      await onSubmit(text)
    } catch (err) {
      setSubmitError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {description && <p className="text-sm text-ink-500">{description}</p>}
      {children}
      <Textarea
        rows={4}
        label={optional ? `${label} (optional)` : label}
        required={!optional}
        placeholder={placeholder}
        value={value}
        maxLength={maxLength}
        onChange={(e) => {
          setValue(e.target.value)
          if (fieldError) setFieldError('')
        }}
        error={fieldError}
        helperText={`${value.trim().length}/${maxLength}${optional ? '' : ` · at least ${minLength} characters`}`}
        autoFocus
      />
      {submitError && (
        <p role="alert" className="text-sm font-medium text-status-danger">{submitError}</p>
      )}
      <div className="flex justify-end gap-3 pt-1">
        <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" variant={confirmVariant} loading={busy} disabled={busy}>
          {confirmLabel}
        </Button>
      </div>
    </form>
  )
}

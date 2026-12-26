import { useState, useId, useRef, forwardRef } from 'react'
import { Eye, EyeOff, AlertCircle, Upload, Check } from 'lucide-react'

// Height utilities (h-11, md:h-12...) passed in `className` are meant for the
// control, not the wrapper. Split them out so they size the field itself.
function splitHeightClasses(className = '') {
  const control = []
  const wrapper = []
  className.split(/\s+/).filter(Boolean).forEach((c) => {
    if (/^(?:[a-z0-9-]+:)*h-/.test(c)) control.push(c)
    else wrapper.push(c)
  })
  return { controlHeight: control.join(' '), wrapperClass: wrapper.join(' ') }
}

const LABEL_CLASS = "text-[12px] font-bold uppercase tracking-[0.16em] text-ink-500 mb-1.5 font-sans"

function FieldError({ id, children, className = '' }) {
  return (
    <p
      id={id}
      role="alert"
      className={`flex items-center gap-1.5 text-xs font-medium text-status-danger mt-1.5 font-sans animate-in fade-in ${className}`}
    >
      <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}

// ── Standard Input ───────────────────────────────────────────────────────────
/**
 * Input: labelled text field (forwardRef to the <input>).
 * @param {React.ReactNode} [label] visible label, bound via htmlFor/id
 * @param {React.ReactNode} [error] error message (sets aria-invalid, red border)
 * @param {React.ReactNode} [helperText] hint under the field
 * @param {React.ElementType} [icon] leading icon component
 * @param {React.ReactNode} [rightElement] trailing slot (e.g. a toggle button)
 * @param {string} [type='text']
 * @param {string} [className] wrapper classes; height classes (h-*) are applied to the input
 * @param {string} [inputClassName] classes for the <input>
 * @param {string} [id] input id (generated if omitted)
 * @param {boolean} [disabled]
 * @param {boolean} [required]
 * @param {...any} rest forwarded to the <input> (value, onChange, placeholder, aria-label...)
 */
export const Input = forwardRef(function Input(
  {
    label,
    error,
    helperText,
    icon: Icon,
    rightElement,
    type = 'text',
    className = '',
    inputClassName = '',
    id,
    disabled = false,
    required = false,
    ...props
  },
  ref
) {
  const generatedId = useId()
  const inputId = id || generatedId
  const errorId = `${inputId}-error`
  const helperId = `${inputId}-helper`
  const { controlHeight, wrapperClass } = splitHeightClasses(className)
  const ariaLabel = props['aria-label'] ?? (!label && typeof props.placeholder === 'string' ? props.placeholder : undefined)

  return (
    <div className={`w-full flex flex-col ${wrapperClass}`}>
      {label && (
        <label
          htmlFor={inputId}
          className={`${LABEL_CLASS} flex items-center justify-between`}
        >
          <span>
            {label} {required && <span className="text-status-danger" aria-hidden="true">*</span>}
          </span>
        </label>
      )}

      <div className="relative flex items-center">
        {Icon && (
          <div className="absolute left-4 text-ink-500 pointer-events-none flex items-center" aria-hidden="true">
            <Icon size={18} />
          </div>
        )}

        <input
          ref={ref}
          id={inputId}
          type={type}
          disabled={disabled}
          required={required}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? errorId : helperText ? helperId : undefined}
          {...props}
          aria-label={ariaLabel}
          className={`
            w-full ${controlHeight || 'h-[52px]'} px-4 rounded-2xl
            bg-white/80 hover:bg-white text-ink-950 placeholder-ink-300
            border ${error ? 'border-status-danger ring-1 ring-status-danger/20 animate-shake' : 'border-black/15 hover:border-black/30'}
            focus:border-ink-950 focus:ring-[3px] focus:ring-black/10 focus:outline-none
            focus-visible:ring-ink-950/25
            text-[16px] md:text-sm font-sans transition-all duration-200
            disabled:opacity-50 disabled:cursor-not-allowed
            ${Icon ? 'pl-11' : ''}
            ${rightElement ? 'pr-11' : ''}
            ${inputClassName}
          `}
        />

        {rightElement && (
          <div className="absolute right-3.5 flex items-center">{rightElement}</div>
        )}
      </div>

      {error ? (
        <FieldError id={errorId}>{error}</FieldError>
      ) : helperText ? (
        <p id={helperId} className="text-xs text-ink-500 mt-1.5 font-sans">
          {helperText}
        </p>
      ) : null}
    </div>
  )
})

export default Input

// ── Password Input with Toggle ───────────────────────────────────────────────
/**
 * PasswordInput: Input with a show/hide toggle (aria-labelled icon button).
 * @param {React.ReactNode} [label='Password']
 * @param {React.ReactNode} [error]
 * @param {string} [className]
 * @param {...any} rest forwarded to Input
 */
export const PasswordInput = forwardRef(function PasswordInput(
  { label = 'Password', error, className = '', ...props },
  ref
) {
  const [show, setShow] = useState(false)

  return (
    <Input
      ref={ref}
      label={label}
      type={show ? 'text' : 'password'}
      error={error}
      className={className}
      rightElement={
        <button
          type="button"
          onClick={() => setShow(!show)}
          aria-label={show ? 'Hide password' : 'Show password'}
          aria-pressed={show}
          className="text-ink-500 hover:text-ink-950 p-1 rounded-md cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-950"
        >
          {show ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      }
      {...props}
    />
  )
})

// ── Select Dropdown ──────────────────────────────────────────────────────────
/**
 * Select: labelled native <select> (forwardRef).
 * @param {React.ReactNode} [label]
 * @param {React.ReactNode} [error]
 * @param {React.ReactNode} [helperText]
 * @param {React.ReactNode} [children] <option> elements (takes priority over options)
 * @param {Array<string|{value:any,label:React.ReactNode}>} [options]
 * @param {string} [className] wrapper classes; height classes (h-*) are applied to the select
 * @param {string} [selectClassName]
 * @param {string} [id]
 * @param {boolean} [disabled]
 * @param {boolean} [required]
 * @param {...any} rest forwarded to the <select>
 */
export const Select = forwardRef(function Select(
  {
    label,
    error,
    helperText,
    children,
    options = [],
    className = '',
    selectClassName = '',
    id,
    disabled = false,
    required = false,
    ...props
  },
  ref
) {
  const generatedId = useId()
  const selectId = id || generatedId
  const errorId = `${selectId}-error`
  const helperId = `${selectId}-helper`
  const { controlHeight, wrapperClass } = splitHeightClasses(className)

  return (
    <div className={`w-full flex flex-col ${wrapperClass}`}>
      {label && (
        <label htmlFor={selectId} className={LABEL_CLASS}>
          {label} {required && <span className="text-status-danger" aria-hidden="true">*</span>}
        </label>
      )}

      <select
        ref={ref}
        id={selectId}
        disabled={disabled}
        required={required}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? errorId : helperText ? helperId : undefined}
        className={`
          w-full ${controlHeight || 'h-[52px]'} px-4 rounded-2xl
          bg-white/80 hover:bg-white text-ink-950
          border ${error ? 'border-status-danger' : 'border-black/15 hover:border-black/30'}
          focus:border-ink-950 focus:ring-[3px] focus:ring-black/10 focus:outline-none
          text-[16px] md:text-sm font-sans transition-all duration-200
          disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer
          ${selectClassName}
        `}
        {...props}
      >
        {children ||
          options.map((opt) => (
            <option key={opt.value ?? opt} value={opt.value ?? opt}>
              {opt.label ?? opt}
            </option>
          ))}
      </select>

      {error ? (
        <FieldError id={errorId}>{error}</FieldError>
      ) : helperText ? (
        <p id={helperId} className="text-xs text-ink-500 mt-1.5 font-sans">{helperText}</p>
      ) : null}
    </div>
  )
})

// ── Textarea ─────────────────────────────────────────────────────────────────
/**
 * Textarea: labelled multi-line field (forwardRef).
 * @param {React.ReactNode} [label]
 * @param {React.ReactNode} [error]
 * @param {React.ReactNode} [helperText]
 * @param {number} [rows=4]
 * @param {string} [className] wrapper classes
 * @param {string} [textareaClassName]
 * @param {string} [id]
 * @param {boolean} [disabled]
 * @param {boolean} [required]
 * @param {...any} rest forwarded to the <textarea>
 */
export const Textarea = forwardRef(function Textarea(
  {
    label,
    error,
    helperText,
    rows = 4,
    className = '',
    textareaClassName = '',
    id,
    disabled = false,
    required = false,
    ...props
  },
  ref
) {
  const generatedId = useId()
  const textareaId = id || generatedId
  const errorId = `${textareaId}-error`
  const helperId = `${textareaId}-helper`

  return (
    <div className={`w-full flex flex-col ${className}`}>
      {label && (
        <label htmlFor={textareaId} className={LABEL_CLASS}>
          {label} {required && <span className="text-status-danger" aria-hidden="true">*</span>}
        </label>
      )}

      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        disabled={disabled}
        required={required}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? errorId : helperText ? helperId : undefined}
        className={`
          w-full p-4 rounded-2xl
          bg-white/80 hover:bg-white text-ink-950 placeholder-ink-300
          border ${error ? 'border-status-danger' : 'border-black/15 hover:border-black/30'}
          focus:border-ink-950 focus:ring-[3px] focus:ring-black/10 focus:outline-none
          text-[16px] md:text-sm font-sans transition-all duration-200
          disabled:opacity-50 disabled:cursor-not-allowed resize-y
          ${textareaClassName}
        `}
        {...props}
      />

      {error ? (
        <FieldError id={errorId}>{error}</FieldError>
      ) : helperText ? (
        <p id={helperId} className="text-xs text-ink-500 mt-1.5 font-sans">{helperText}</p>
      ) : null}
    </div>
  )
})

// ── 6-Box OTP Input ──────────────────────────────────────────────────────────
/**
 * OtpInput: N single-digit boxes producing one numeric string.
 * Digits always fill left to right (no gaps); paste fills all boxes;
 * Backspace on an empty box moves to the previous one.
 * @param {number} [length=6]
 * @param {string} [value=''] current code
 * @param {(value:string)=>void} [onChange] receives the full code string
 * @param {React.ReactNode} [error]
 * @param {string} [label='One-time code'] accessible name for the group
 * @param {string} [className]
 */
export function OtpInput({ length = 6, value = '', onChange, error, label = 'One-time code', className = '' }) {
  const baseId = useId()
  const errorId = `${baseId}-error`
  const boxId = (i) => `${baseId}-otp-${i}`
  const code = String(value || '').replace(/\D/g, '').slice(0, length)

  const focusBox = (i) => {
    const el = document.getElementById(boxId(Math.max(0, Math.min(i, length - 1))))
    el?.focus()
    el?.select?.()
  }

  const handleChange = (e, index) => {
    const char = e.target.value.replace(/\D/g, '').slice(-1)
    // Never leave gaps: typing past the end of the code appends instead.
    const pos = Math.min(index, code.length)
    let next
    if (char) {
      next = (code.slice(0, pos) + char + code.slice(pos + 1)).slice(0, length)
      onChange?.(next)
      if (pos < length - 1) focusBox(pos + 1)
    } else {
      next = code.slice(0, pos) + code.slice(pos + 1)
      onChange?.(next)
    }
  }

  const handleKeyDown = (e, index) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      e.preventDefault()
      onChange?.(code.slice(0, index - 1) + code.slice(index))
      focusBox(index - 1)
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault()
      focusBox(index - 1)
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      e.preventDefault()
      focusBox(index + 1)
    }
  }

  const handlePaste = (e) => {
    const digits = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, length)
    if (!digits) return
    e.preventDefault()
    onChange?.(digits)
    focusBox(digits.length >= length ? length - 1 : digits.length)
  }

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="flex gap-2 sm:gap-3 justify-center" role="group" aria-label={label}>
        {Array.from({ length }).map((_, i) => (
          <input
            key={i}
            id={boxId(i)}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            maxLength={1}
            value={code[i] || ''}
            onChange={(e) => handleChange(e, i)}
            onKeyDown={(e) => handleKeyDown(e, i)}
            onPaste={handlePaste}
            onFocus={(e) => e.target.select()}
            aria-label={`Digit ${i + 1} of ${length}`}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={error ? errorId : undefined}
            className={`
              w-12 h-14 sm:w-14 sm:h-16 text-center text-xl font-bold font-syne
              rounded-2xl bg-white/80 text-ink-950
              border ${error ? 'border-status-danger' : 'border-black/15'}
              focus:border-ink-950 focus:ring-[3px] focus:ring-black/10 focus:outline-none
              transition-all duration-200
            `}
          />
        ))}
      </div>
      {error && <FieldError id={errorId} className="mt-3">{error}</FieldError>}
    </div>
  )
}

// ── FileDrop Component ───────────────────────────────────────────────────────
function matchesAccept(file, accept) {
  if (!accept) return true
  const tokens = accept.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
  if (tokens.length === 0) return true
  const name = (file.name || '').toLowerCase()
  const type = (file.type || '').toLowerCase()
  return tokens.some((t) => {
    if (t.startsWith('.')) return name.endsWith(t)
    if (t.endsWith('/*')) return type.startsWith(t.slice(0, -1))
    return type === t
  })
}

/**
 * FileDrop: click / drag-and-drop file picker. Keyboard focusable (the real
 * file input is visually hidden, not display:none) with a visible focus ring.
 * Supports BOTH callback styles:
 *  - onChange(event): DOM-style; `event.target.files` holds the picked files
 *    (for drops a synthetic event with the same shape is passed).
 *  - onFileSelect(file, files): first picked file plus the full array.
 * @param {React.ReactNode} [label] visible label (bound to the input via aria-labelledby)
 * @param {string} [accept='image/*,application/pdf'] also enforced for dropped files
 * @param {boolean} [multiple=false] allow several files per pick/drop
 * @param {(event:{target:{files:FileList|File[]}})=>void} [onChange]
 * @param {(file:File, files:File[])=>void} [onFileSelect]
 * @param {string} [fileName] controlled name to display (single-file use)
 * @param {React.ReactNode} [error]
 * @param {React.ReactNode} [helperText='PDF, PNG, JPG up to 10MB']
 * @param {React.ReactNode} [hint] alias for helperText
 * @param {boolean} [disabled]
 * @param {string} [id] input id
 * @param {string} [name] input name
 * @param {string} [className]
 */
export function FileDrop({
  label,
  accept = 'image/*,application/pdf',
  multiple = false,
  onChange,
  onFileSelect,
  fileName,
  error,
  helperText,
  hint,
  disabled = false,
  id,
  name,
  className = ''
}) {
  const [isDragOver, setIsDragOver] = useState(false)
  const [pickedName, setPickedName] = useState('')
  const inputRef = useRef(null)
  const generatedId = useId()
  const inputId = id || generatedId
  const labelId = `${inputId}-label`
  const helperId = `${inputId}-helper`
  const errorId = `${inputId}-error`
  const helper = helperText ?? hint ?? 'PDF, PNG, JPG up to 10MB'
  const shownName = fileName ?? (multiple ? '' : pickedName)

  const emit = (fileArray, event) => {
    if (!fileArray.length) return
    if (!multiple) setPickedName(fileArray[0].name)
    onChange?.(event)
    onFileSelect?.(fileArray[0], fileArray)
  }

  const handleInputChange = (e) => {
    const fileArray = Array.from(e.target.files || [])
    emit(fileArray, e)
    // Let the same file be picked again after the caller removes it from its list.
    if (multiple && inputRef.current) inputRef.current.value = ''
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragOver(false)
    if (disabled) return
    let fileArray = Array.from(e.dataTransfer?.files || []).filter((f) => matchesAccept(f, accept))
    if (!multiple) fileArray = fileArray.slice(0, 1)
    if (!fileArray.length) return
    const target = { files: fileArray, value: '', name, id: inputId }
    emit(fileArray, {
      type: 'drop',
      target,
      currentTarget: target,
      dataTransfer: e.dataTransfer,
      nativeEvent: e.nativeEvent,
      preventDefault: () => {},
      stopPropagation: () => {},
      persist: () => {},
    })
  }

  return (
    <div className={`w-full flex flex-col ${className}`}>
      {label && (
        <span id={labelId} className={LABEL_CLASS}>
          {label}
        </span>
      )}

      <label
        htmlFor={inputId}
        onDragOver={(e) => { e.preventDefault(); if (!disabled) setIsDragOver(true) }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        className={`
          flex flex-col items-center justify-center p-6 rounded-tile
          border-2 border-dashed transition-all duration-200
          has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink-950 has-[:focus-visible]:ring-offset-2
          ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
          ${isDragOver ? 'border-ink-950 bg-white/90 scale-[1.01]' : 'border-black/15 bg-white/50 hover:bg-white/80 hover:border-black/30'}
          ${error ? 'border-status-danger' : ''}
        `}
      >
        <input
          ref={inputRef}
          id={inputId}
          name={name}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          className="sr-only"
          aria-labelledby={label ? labelId : undefined}
          aria-label={label ? undefined : 'Upload file'}
          aria-describedby={error ? errorId : shownName ? undefined : helperId}
          aria-invalid={error ? 'true' : 'false'}
          onChange={handleInputChange}
        />

        <div className="w-12 h-12 rounded-full bg-black/5 flex items-center justify-center mb-3 text-ink-950" aria-hidden="true">
          {shownName ? <Check size={20} className="text-status-success" /> : <Upload size={20} />}
        </div>

        {shownName ? (
          <p className="text-sm font-bold text-ink-950 font-sans truncate max-w-full px-4">
            {shownName}
          </p>
        ) : (
          <>
            <p className="text-sm font-bold text-ink-950 font-sans">
              {multiple ? 'Click or drag files to upload' : 'Click or drag file to upload'}
            </p>
            <p id={helperId} className="text-xs text-ink-500 mt-1 font-sans">{helper}</p>
          </>
        )}
      </label>

      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  )
}

// ── Password Strength Bar ─────────────────────────────────────────────────────
/**
 * PasswordStrengthBar: 4-step strength meter (announced politely).
 * @param {string} [password='']
 */
export function PasswordStrengthBar({ password = '' }) {
  if (!password) return null

  let score = 0
  if (password.length >= 8) score++
  if (/[A-Z]/.test(password)) score++
  if (/[0-9]/.test(password)) score++
  if (/[^A-Za-z0-9]/.test(password)) score++

  const levels = [
    { label: 'Very Weak', color: 'bg-status-danger' },
    { label: 'Weak', color: 'bg-status-warning' },
    { label: 'Fair', color: 'bg-ink-500' },
    { label: 'Strong', color: 'bg-status-success' },
  ]
  const current = levels[Math.min(score, 3)]

  return (
    <div className="w-full mt-2 space-y-1.5 animate-in fade-in" aria-live="polite">
      <div className="flex gap-1.5 h-1.5 w-full" aria-hidden="true">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className={`h-full flex-1 rounded-full transition-all duration-300 ${
              idx <= score - 1 ? current.color : 'bg-black/10'
            }`}
          />
        ))}
      </div>
      <div className="flex justify-between items-center text-[12px] uppercase tracking-wider font-bold text-ink-500">
        <span>Password strength</span>
        <span className={score >= 3 ? 'text-status-success' : score <= 1 ? 'text-status-danger' : 'text-status-warning'}>
          {current.label}
        </span>
      </div>
    </div>
  )
}

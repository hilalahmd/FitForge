import { useState, useId, forwardRef } from 'react'
import { Eye, EyeOff, AlertCircle, Upload, Check } from 'lucide-react'

// ── Standard Input ───────────────────────────────────────────────────────────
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

  return (
    <div className={`w-full flex flex-col ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#55595F] mb-1.5 font-['Inter_Tight'] flex items-center justify-between"
        >
          <span>
            {label} {required && <span className="text-[#B42318]">*</span>}
          </span>
        </label>
      )}

      <div className="relative flex items-center">
        {Icon && (
          <div className="absolute left-4 text-[#55595F] pointer-events-none flex items-center">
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
          className={`
            w-full h-[52px] px-4 rounded-[16px]
            bg-white/80 hover:bg-white text-[#0B0B0C] placeholder-[#9EA3A9]
            border ${error ? 'border-[#B42318] ring-1 ring-[#B42318]/20 animate-shake' : 'border-black/15 hover:border-black/30'}
            focus:border-[#0B0B0C] focus:ring-[3px] focus:ring-black/10 focus:outline-none
            text-[16px] md:text-sm font-['Inter_Tight'] transition-all duration-200
            disabled:opacity-50 disabled:cursor-not-allowed
            ${Icon ? 'pl-11' : ''}
            ${rightElement ? 'pr-11' : ''}
            ${inputClassName}
          `}
          {...props}
        />

        {rightElement && (
          <div className="absolute right-3.5 flex items-center">{rightElement}</div>
        )}
      </div>

      {error ? (
        <p
          id={errorId}
          className="flex items-center gap-1.5 text-xs font-medium text-[#B42318] mt-1.5 font-['Inter_Tight'] animate-in fade-in duration-200"
        >
          <AlertCircle size={14} className="shrink-0" />
          <span>{error}</span>
        </p>
      ) : helperText ? (
        <p id={helperId} className="text-xs text-[#55595F] mt-1.5 font-['Inter_Tight']">
          {helperText}
        </p>
      ) : null}
    </div>
  )
})

export default Input

// ── Password Input with Toggle ───────────────────────────────────────────────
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
          className="text-[#55595F] hover:text-[#0B0B0C] p-1 cursor-pointer transition-colors"
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      }
      {...props}
    />
  )
})

// ── Select Dropdown ──────────────────────────────────────────────────────────
export const Select = forwardRef(function Select(
  {
    label,
    error,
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

  return (
    <div className={`w-full flex flex-col ${className}`}>
      {label && (
        <label
          htmlFor={selectId}
          className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#55595F] mb-1.5 font-['Inter_Tight']"
        >
          {label} {required && <span className="text-[#B42318]">*</span>}
        </label>
      )}

      <select
        ref={ref}
        id={selectId}
        disabled={disabled}
        required={required}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? errorId : undefined}
        className={`
          w-full h-[52px] px-4 rounded-[16px]
          bg-white/80 hover:bg-white text-[#0B0B0C]
          border ${error ? 'border-[#B42318]' : 'border-black/15 hover:border-black/30'}
          focus:border-[#0B0B0C] focus:ring-[3px] focus:ring-black/10 focus:outline-none
          text-[16px] md:text-sm font-['Inter_Tight'] transition-all duration-200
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

      {error && (
        <p id={errorId} className="flex items-center gap-1.5 text-xs font-medium text-[#B42318] mt-1.5 font-['Inter_Tight']">
          <AlertCircle size={14} className="shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  )
})

// ── Textarea ─────────────────────────────────────────────────────────────────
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

  return (
    <div className={`w-full flex flex-col ${className}`}>
      {label && (
        <label
          htmlFor={textareaId}
          className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#55595F] mb-1.5 font-['Inter_Tight']"
        >
          {label} {required && <span className="text-[#B42318]">*</span>}
        </label>
      )}

      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        disabled={disabled}
        required={required}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? errorId : undefined}
        className={`
          w-full p-4 rounded-[16px]
          bg-white/80 hover:bg-white text-[#0B0B0C] placeholder-[#9EA3A9]
          border ${error ? 'border-[#B42318]' : 'border-black/15 hover:border-black/30'}
          focus:border-[#0B0B0C] focus:ring-[3px] focus:ring-black/10 focus:outline-none
          text-[16px] md:text-sm font-['Inter_Tight'] transition-all duration-200
          disabled:opacity-50 disabled:cursor-not-allowed resize-y
          ${textareaClassName}
        `}
        {...props}
      />

      {error ? (
        <p id={errorId} className="flex items-center gap-1.5 text-xs font-medium text-[#B42318] mt-1.5 font-['Inter_Tight']">
          <AlertCircle size={14} className="shrink-0" />
          <span>{error}</span>
        </p>
      ) : helperText ? (
        <p className="text-xs text-[#55595F] mt-1.5 font-['Inter_Tight']">{helperText}</p>
      ) : null}
    </div>
  )
})

// ── 6-Box OTP Input ──────────────────────────────────────────────────────────
export function OtpInput({ length = 6, value = '', onChange, error, className = '' }) {
  const handleChange = (e, index) => {
    const char = e.target.value.replace(/\D/g, '').slice(-1)
    const valArr = value.split('')
    valArr[index] = char
    const nextVal = valArr.join('')
    onChange?.(nextVal)

    if (char && index < length - 1) {
      const nextInput = document.getElementById(`otp-box-${index + 1}`)
      nextInput?.focus()
    }
  }

  const handleKeyDown = (e, index) => {
    if (e.key === 'Backspace' && !value[index] && index > 0) {
      const prevInput = document.getElementById(`otp-box-${index - 1}`)
      prevInput?.focus()
    }
  }

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="flex gap-2 sm:gap-3 justify-center">
        {Array.from({ length }).map((_, i) => (
          <input
            key={i}
            id={`otp-box-${i}`}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={value[i] || ''}
            onChange={(e) => handleChange(e, i)}
            onKeyDown={(e) => handleKeyDown(e, i)}
            aria-label={`Digit ${i + 1}`}
            className={`
              w-12 h-14 sm:w-14 sm:h-16 text-center text-xl font-bold font-['Syne']
              rounded-[14px] bg-white/80 text-[#0B0B0C]
              border ${error ? 'border-[#B42318]' : 'border-black/15'}
              focus:border-[#0B0B0C] focus:ring-[3px] focus:ring-black/10 focus:outline-none
              transition-all duration-200
            `}
          />
        ))}
      </div>
      {error && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-[#B42318] mt-3 font-['Inter_Tight']">
          <AlertCircle size={14} className="shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  )
}

// ── FileDrop Component ───────────────────────────────────────────────────────
export function FileDrop({
  label,
  accept = 'image/*,application/pdf',
  onFileSelect,
  fileName,
  error,
  className = '',
  helperText = 'PDF, PNG, JPG up to 10MB'
}) {
  const [isDragOver, setIsDragOver] = useState(false)

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragOver(false)
    if (e.dataTransfer.files?.[0]) {
      onFileSelect?.(e.dataTransfer.files[0])
    }
  }

  return (
    <div className={`w-full flex flex-col ${className}`}>
      {label && (
        <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#55595F] mb-1.5 font-['Inter_Tight']">
          {label}
        </span>
      )}

      <label
        onDragOver={(e) => { e.preventDefault(); setIsDragOver(true) }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        className={`
          flex flex-col items-center justify-center p-6 rounded-[20px]
          border-2 border-dashed cursor-pointer transition-all duration-200
          ${isDragOver ? 'border-[#0B0B0C] bg-white/90 scale-[1.01]' : 'border-black/15 bg-white/50 hover:bg-white/80 hover:border-black/30'}
          ${error ? 'border-[#B42318]' : ''}
        `}
      >
        <input
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.[0]) onFileSelect?.(e.target.files[0])
          }}
        />

        <div className="w-12 h-12 rounded-full bg-black/5 flex items-center justify-center mb-3 text-[#0B0B0C]">
          {fileName ? <Check size={20} className="text-[#067647]" /> : <Upload size={20} />}
        </div>

        {fileName ? (
          <p className="text-sm font-bold text-[#0B0B0C] font-['Inter_Tight'] truncate max-w-full px-4">
            {fileName}
          </p>
        ) : (
          <>
            <p className="text-sm font-bold text-[#0B0B0C] font-['Inter_Tight']">
              Click or drag file to upload
            </p>
            <p className="text-xs text-[#55595F] mt-1 font-['Inter_Tight']">{helperText}</p>
          </>
        )}
      </label>

      {error && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-[#B42318] mt-1.5 font-['Inter_Tight']">
          <AlertCircle size={14} className="shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  )
}

// ── Password Strength Bar ─────────────────────────────────────────────────────
export function PasswordStrengthBar({ password = '' }) {
  if (!password) return null

  let score = 0
  if (password.length >= 8) score++
  if (/[A-Z]/.test(password)) score++
  if (/[0-9]/.test(password)) score++
  if (/[^A-Za-z0-9]/.test(password)) score++

  const levels = [
    { label: 'Very Weak', color: 'bg-[#B42318]' },
    { label: 'Weak', color: 'bg-[#93370D]' },
    { label: 'Fair', color: 'bg-[#55595F]' },
    { label: 'Strong', color: 'bg-[#067647]' },
  ]
  const current = levels[Math.min(score, 3)]

  return (
    <div className="w-full mt-2 space-y-1.5 animate-in fade-in duration-200" aria-live="polite">
      <div className="flex gap-1.5 h-1.5 w-full">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className={`h-full flex-1 rounded-full transition-all duration-300 ${
              idx <= score - 1 ? current.color : 'bg-black/10'
            }`}
          />
        ))}
      </div>
      <div className="flex justify-between items-center text-[10px] uppercase tracking-wider font-bold text-[#55595F]">
        <span>Security</span>
        <span className={score >= 3 ? 'text-[#067647]' : score <= 1 ? 'text-[#B42318]' : 'text-[#93370D]'}>
          {current.label}
        </span>
      </div>
    </div>
  )
}

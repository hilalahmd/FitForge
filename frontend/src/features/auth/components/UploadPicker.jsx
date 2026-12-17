import { useState } from 'react'
import { FileText, X } from 'lucide-react'
import { FileDrop } from '../../../shared/components/Input'
import { toFileArray, checkUpload, MAX_UPLOAD_BYTES } from './authHelpers'

const sameFile = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified

/**
 * FileDrop + the list of chosen files (with remove buttons).
 * `setFiles` is a React state setter (functional updates are used, so several files
 * reported in a row are all kept). `kind`: 'document' (PDF or image) or 'image'.
 */
export default function UploadPicker({ label, files, setFiles, max = 5, kind = 'document', error }) {
  const [localError, setLocalError] = useState('')

  // FileDrop may call onFileSelect(file) or onFileSelect(firstFile, allFiles); take every file given.
  const add = (input, allFiles) => {
    const picked = toFileArray(allFiles?.length ? allFiles : input)
    if (!picked.length) return
    const problems = []
    const valid = []
    for (const f of picked) {
      const problem = checkUpload(f, kind)
      if (problem) problems.push(problem)
      else valid.push(f)
    }
    if (max > 1 && files.length + valid.length > max) problems.push(`You can attach up to ${max} files.`)
    setLocalError(problems.join(' '))
    if (!valid.length) return
    setFiles((prev) => {
      if (max === 1) return [valid[valid.length - 1]]
      const merged = [...prev]
      for (const f of valid) if (!merged.some((x) => sameFile(x, f))) merged.push(f)
      return merged.slice(0, max)
    })
  }

  const remove = (index) => {
    setLocalError('')
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const accept = kind === 'image' ? '.jpg,.jpeg,.png,.webp' : '.pdf,.jpg,.jpeg,.png,.webp'
  const helperText = `${kind === 'image' ? 'JPG, PNG or WebP' : 'PDF, JPG, PNG or WebP'}, up to ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB${max > 1 ? ` each (max ${max})` : ''}`

  return (
    <div className="space-y-2">
      <FileDrop
        label={label}
        accept={accept}
        multiple={max > 1}
        onFileSelect={add}
        fileName={max === 1 ? (files[0]?.name || '') : undefined}
        helperText={helperText}
        error={error || localError}
      />

      {max > 1 && files.length > 0 && (
        <ul className="space-y-1.5" aria-label={`${label || 'Files'} selected`}>
          {files.map((f, i) => (
            <li
              key={`${f.name}-${f.size}-${f.lastModified}`}
              className="flex items-center justify-between p-2.5 bg-white/70 border border-line rounded-xl text-xs font-medium text-ink-950"
            >
              <div className="flex items-center gap-2 min-w-0">
                <FileText size={14} className="text-ink-500 shrink-0" aria-hidden="true" />
                <span className="truncate">{f.name}</span>
              </div>
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={`Remove ${f.name}`}
                className="text-ink-500 hover:text-status-danger transition-colors p-1 cursor-pointer"
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {max === 1 && files[0] && (
        <button
          type="button"
          onClick={() => remove(0)}
          className="text-[11px] font-semibold text-ink-500 hover:text-ink-950 underline cursor-pointer"
        >
          Remove {files[0].name}
        </button>
      )}
    </div>
  )
}

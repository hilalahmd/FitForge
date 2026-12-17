import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Check, FileText, X, AlertCircle } from 'lucide-react'
import API from '../../../shared/utils/api'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import { Input, Textarea, FileDrop } from '../../../shared/components/Input'
import { EditorialHeadline, LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'

export default function TrainerResubmitPage() {
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  
  const [bio, setBio] = useState('')
  const [experience, setExperience] = useState('')
  const [files, setFiles] = useState([])
  
  const [errorMsg, setErrorMsg] = useState('')
  const [rejectionReason, setRejectionReason] = useState('')

  useEffect(() => {
    const reason = sessionStorage.getItem('rejectionReason')
    if (reason) setRejectionReason(reason)
  }, [])

  const handleFiles = (e) => {
    const picked = Array.from(e.target.files)
    setFiles(prev => [...prev, ...picked])
  }
  const removeFile = (i) => setFiles(prev => prev.filter((_, idx) => idx !== i))

  const handleResubmit = async (e) => {
    e?.preventDefault()
    if (submitting) return
    setSubmitting(true)
    try {
      const formData = new FormData()
      if (bio) formData.append('bio', bio)
      if (experience) formData.append('experience', experience)
      
      files.forEach(f => {
        formData.append('certifications', f)
      })

      const res = await fetch(`${API}/trainers/resubmit`, {
        method: 'PUT',
        credentials: 'include',
        body: formData
      })

      if (!res.ok) {
        const errorData = await res.json()
        throw new Error(errorData.message || 'Failed to resubmit application')
      }
      
      setDone(true)
    } catch (error) {
      setErrorMsg(error.message || 'Failed to resubmit application. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <div className="min-h-screen bg-canvas-gradient text-ink-950 font-editorial flex items-center justify-center p-6 relative">
        <Card variant="glass-l3" className="max-w-md w-full p-8 sm:p-12 text-center shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-ink-950 text-white flex items-center justify-center mx-auto mb-6 shadow-md">
            <Check size={28} strokeWidth={3} />
          </div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-ink-500 block mb-1">
            DOSSIER AMENDMENT CONFIRMED
          </span>
          <h2 className="text-3xl font-black font-syne uppercase text-ink-950 mb-3 tracking-tight">
            Application Resubmitted.
          </h2>
          <p className="text-sm text-ink-500 font-medium mb-8 leading-relaxed">
            Your amended profile and documents have been prioritized in our admissions queue. We will notify you via email shortly.
          </p>
          <Button
            variant="primary"
            fullWidth
            onClick={() => window.location.href = '/auth/trainer-login'}
          >
            Return to Coach Login
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-canvas-gradient text-ink-950 font-editorial flex flex-col justify-between p-6 sm:p-10 relative">
      <div className="max-w-2xl mx-auto w-full pt-8 pb-12">
        <div className="mb-6 flex justify-between items-center">
          <Link to="/" className="text-2xl font-black font-syne text-ink-950">
            FITFORGE
          </Link>
          <MetaCorner leftText="ADMISSIONS REVIEW" rightText="AMENDMENT FORM" />
        </div>

        <Card variant="glass-l3" className="p-6 sm:p-10 shadow-2xl space-y-6">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono uppercase tracking-widest text-ink-500">
                APPLICATION RESUBMISSION
              </span>
              <LabelBox text="STATUS: PENDING RE-EVALUATION" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black font-syne uppercase text-ink-950 tracking-tight">
              Amend Coach Credentials
            </h1>
            <p className="text-xs text-ink-500 mt-1">
              Address the review feedback below and provide updated credentials or certifications.
            </p>
          </div>

          {rejectionReason && (
            <div className="bg-status-danger/10 border border-status-danger/30 text-status-danger p-4 rounded-xl flex items-start gap-3 shadow-sm">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider mb-1">Admissions Feedback</h2>
                <p className="text-xs font-medium leading-relaxed">{rejectionReason}</p>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="bg-[#B42318]/10 border border-[#B42318]/25 text-[#B42318] p-4 rounded-xl flex items-center gap-3 shadow-sm text-xs font-semibold animate-shake">
              <AlertCircle size={18} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleResubmit} className="space-y-4">
            <Input
              label="Years of Experience"
              type="number"
              placeholder="e.g. 5"
              value={experience}
              onChange={e => setExperience(e.target.value)}
            />

            <Textarea
              label="Updated Bio & Qualifications"
              rows={4}
              placeholder="Detail your background, certifications, and updated credentials..."
              value={bio}
              onChange={e => setBio(e.target.value)}
            />

            <FileDrop
              label="Upload Revised Documentation"
              hint="Attach updated PDF, PNG, JPG files"
              accept=".pdf,.png,.jpg,.jpeg"
              multiple
              onChange={handleFiles}
            />

            {files.length > 0 && (
              <div className="space-y-1.5">
                {files.map((f, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-2.5 bg-white/70 border border-line rounded-xl text-xs font-medium text-ink-950"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <FileText size={14} className="text-ink-500 shrink-0" />
                      <span className="truncate">{f.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(i)}
                      className="text-ink-500 hover:text-status-danger transition-colors p-1"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-4 flex gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => window.location.href = '/auth/trainer-login'}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={submitting}
                disabled={submitting}
                className="flex-1"
              >
                Submit Re-evaluation
              </Button>
            </div>
          </form>
        </Card>
      </div>

      <footer className="text-center text-[11px] text-ink-500 py-4">
        FITFORGE ATHLETIC PERFORMANCE · COACH RE-EVALUATION
      </footer>
    </div>
  )
}

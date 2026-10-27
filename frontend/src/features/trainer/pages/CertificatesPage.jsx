import { useState, useEffect } from 'react'
import { Award, FileText, ExternalLink, Loader, ImageOff, CheckCircle2 } from 'lucide-react'
import { apiClient as api } from '../../../shared/utils/api'
import { PageHeader, LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'

const getFileType = (url) => {
  if (!url) return 'unknown'
  const lower = url.toLowerCase()
  if (lower.includes('.pdf') || lower.includes('/raw/')) return 'pdf'
  return 'image'
}

export default function CertificatesPage() {
  const [certUrls, setCertUrls] = useState([])
  const [profilePhoto, setProfilePhoto] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetchCertificates()
  }, [])

  const fetchCertificates = async () => {
    try {
      const res = await api.get('/trainers/me/profile')
      const trainer = res.data
      setCertUrls(trainer.certifications || [])
      setProfilePhoto(trainer.profilePhoto || '')
    } catch (err) {
      console.error('Failed to load certificates:', err)
      setError('Could not load certificates. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center py-24 text-xs text-ink-500 font-semibold">
        Loading verified credentials...
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-20 pt-2">
      <PageHeader
        eyebrow="CREDENTIAL VERIFICATION"
        title="Certifications"
        callout="Verified athletic accreditations, NASM/ACE certificates & licensing"
        action={<MetaCorner section="CREDENTIALS" counter="VERIFIED" />}
      />

      {error && (
        <div className="p-4 rounded-tile bg-red-50 text-[#B42318] border border-danger/20 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Certificates Grid */}
      {certUrls.length === 0 ? (
        <div className="glass-l1 rounded-panel p-12 text-center border-dashed border-black/15">
          <Award size={36} className="mx-auto mb-3 text-ink-300" />
          <h3 className="text-sm font-bold text-ink-950">No certificates on record</h3>
          <p className="text-xs text-ink-500 mt-1 max-w-sm mx-auto">
            Certifications are validated during the trainer approval process. If you need to append credentials, contact support or resubmit.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="eyebrow text-ink-500">{certUrls.length} VERIFIED CREDENTIALS</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {certUrls.map((url, index) => {
              const fileType = getFileType(url)
              return (
                <div key={index} className="glass-l2 rounded-panel p-5 space-y-4 flex flex-col justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-ink-950 text-white flex items-center justify-center shrink-0">
                      {fileType === 'pdf' ? <FileText size={18} /> : <Award size={18} />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-ink-950 truncate">Credential #{index + 1}</p>
                      <p className="text-[11px] text-ink-500 uppercase font-semibold">
                        {fileType === 'pdf' ? 'PDF Document' : 'Accreditation Image'}
                      </p>
                    </div>
                  </div>

                  {fileType === 'image' && (
                    <div className="h-40 rounded-tile overflow-hidden border border-black/10 bg-black/5">
                      <img src={url} alt="Certificate" className="w-full h-full object-cover" />
                    </div>
                  )}

                  <div className="pt-2 flex justify-between items-center border-t border-line">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#067647]">
                      <CheckCircle2 size={13} /> Verified
                    </span>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary text-[11px] py-1.5 px-3 flex items-center gap-1"
                    >
                      <ExternalLink size={12} /> View Document
                    </a>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

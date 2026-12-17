import { useState, useEffect } from 'react'
import { Award, FileText, ExternalLink, Info } from 'lucide-react'
import { apiClient } from '../../../shared/utils/api'
import { PageHeader, StatusPill } from '../../../shared/components/EditorialPrimitives'
import EmptyState from '../../../shared/components/EmptyState'
import { SkeletonCard } from '../../../shared/components/Skeleton'
import LoadError from '../components/LoadError'
import { formatDate } from '../utils/coach'

const isPdf = (url = '') => {
  const lower = url.toLowerCase().split('?')[0]
  return lower.endsWith('.pdf') || lower.includes('/raw/')
}

const STATUS_TEXT = {
  approved: 'Approved',
  pending: 'Under review',
  rejected: 'Changes requested',
  suspended: 'Suspended'
}

export default function CertificatesPage() {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let alive = true
    const run = async () => {
      try {
        const { data } = await apiClient.get('/trainers/me/profile')
        if (!alive) return
        setProfile(data.data || null)
        setError(null)
      } catch (err) {
        if (alive) setError(err)
      } finally {
        if (alive) setLoading(false)
      }
    }
    run()
    return () => { alive = false }
  }, [reloadKey])

  const retry = () => {
    setLoading(true)
    setError(null)
    setReloadKey(k => k + 1)
  }

  const certUrls = profile?.certifications || []

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-20 pt-2">
      <PageHeader
        eyebrow="CREDENTIALS"
        title="Certificates"
        callout="The documents you sent with your coach application"
      />

      <div className="glass-l1 rounded-panel p-4 flex items-start gap-3 text-xs text-ink-700">
        <Info size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          This page is read-only. Certificates are reviewed as part of your application, and once you are approved
          they cannot be added or replaced from here. To change them, contact the FitForge team.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <LoadError error={error} onRetry={retry} title="Could not load your certificates" />
      ) : certUrls.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No certificates on file"
          description="No documents were stored with your application."
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-500">
            <span className="eyebrow">{certUrls.length} document{certUrls.length === 1 ? '' : 's'}</span>
            {profile?.status && (
              <StatusPill status={profile.status} text={`Application: ${STATUS_TEXT[profile.status] || profile.status}`} />
            )}
            {profile?.createdAt && <span>Submitted {formatDate(profile.createdAt)}</span>}
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {certUrls.map((url, index) => {
              const pdf = isPdf(url)
              return (
                <li key={url} className="glass-l2 rounded-panel p-5 space-y-4 flex flex-col justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-ink-950 text-white flex items-center justify-center shrink-0">
                      {pdf ? <FileText size={18} aria-hidden="true" /> : <Award size={18} aria-hidden="true" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-ink-950 truncate">Document {index + 1}</p>
                      <p className="text-xs text-ink-500 uppercase font-semibold">{pdf ? 'PDF' : 'Image'}</p>
                    </div>
                  </div>

                  {!pdf && (
                    <div className="h-40 rounded-tile overflow-hidden border border-black/10 bg-black/5">
                      <img src={url} alt={`Certificate document ${index + 1}`} loading="lazy" className="w-full h-full object-cover" />
                    </div>
                  )}

                  <div className="pt-2 flex justify-end items-center border-t border-line">
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
                    >
                      <ExternalLink size={12} aria-hidden="true" /> Open document
                    </a>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

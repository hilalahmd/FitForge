import { useMemo, useState } from 'react'
import { FileText, Send } from 'lucide-react'
import { PageHeader, StatusPill } from '../../../shared/components/EditorialPrimitives'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import Avatar from '../../../shared/components/Avatar'
import { Input, Select } from '../../../shared/components/Input'
import Table from '../../../shared/components/Table'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import { useToast, useConfirm } from '../../../shared/context/ToastContext'
import { useApiData } from '../utils/useApiData'
import { formatDate, formatINR, roleLabel } from '../utils/format'
import ReasonModal from './ReasonModal'
import NotifyModal from './NotifyModal'
import ErrorPanel from './ErrorPanel'

const TABS = ['pending', 'approved', 'rejected', 'suspended']

// Certificates are stored as file URLs. Only link to http(s) or same-origin paths.
const safeUrl = (url) => (typeof url === 'string' && (/^https?:\/\//i.test(url) || url.startsWith('/')) ? url : null)

const coachName = (t) => t?.userId?.name || t?.name || 'Unnamed coach'
const coachEmail = (t) => t?.userId?.email || t?.email || ''

/**
 * Coach application review, shared by the admin and manager consoles.
 * Both roles may approve, reject, suspend and reinstate (staff routes on /admin/trainers).
 */
export default function TrainerReviewBoard({ eyebrow, title, subtitle }) {
  const toast = useToast()
  const confirm = useConfirm()
  const [activeTab, setActiveTab] = useState('pending')
  const [searchQuery, setSearchQuery] = useState('')
  const [specialtyFilter, setSpecialtyFilter] = useState('')
  const [details, setDetails] = useState(null)
  const [reasonAction, setReasonAction] = useState(null) // { kind: 'reject'|'suspend'|'reinstate', trainer }
  const [notifyTarget, setNotifyTarget] = useState(null)
  const [busyId, setBusyId] = useState(null)

  const { data, error, loading, reload, mutate } = useApiData('/admin/trainers', { status: activeTab })
  const trainers = useMemo(() => data?.data || [], [data])

  const allSpecialties = useMemo(
    () => Array.from(new Set(trainers.flatMap((t) => t.specialties || []))).sort(),
    [trainers]
  )

  const filteredTrainers = trainers.filter((t) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      if (!coachName(t).toLowerCase().includes(q) && !coachEmail(t).toLowerCase().includes(q)) return false
    }
    if (specialtyFilter && !(t.specialties || []).includes(specialtyFilter)) return false
    return true
  })

  // After a status change the coach leaves the current tab.
  const removeFromList = (id) => {
    mutate((prev) => (prev ? { ...prev, data: (prev.data || []).filter((t) => t._id !== id) } : prev))
    setDetails((d) => (d?._id === id ? null : d))
  }

  const handleApprove = async (trainer) => {
    setBusyId(trainer._id)
    try {
      const { data: res } = await apiClient.put(`/admin/trainers/${trainer._id}/approve`)
      toast.success(res.message || 'Coach approved')
      removeFromList(trainer._id)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const startReject = async (trainer) => {
    const ok = await confirm({
      title: 'Reject this application?',
      message: `${coachName(trainer)} will be told the application needs changes and can resubmit. You will be asked for a reason.`,
      confirmText: 'Continue',
      type: 'danger'
    })
    if (ok) setReasonAction({ kind: 'reject', trainer })
  }

  const startSuspend = async (trainer) => {
    const ok = await confirm({
      title: 'Suspend this coach?',
      message: `${coachName(trainer)} will lose access to coach tools and be signed out of live sessions. You will be asked for a reason.`,
      confirmText: 'Continue',
      type: 'danger'
    })
    if (ok) setReasonAction({ kind: 'suspend', trainer })
  }

  const submitReason = async (text) => {
    const { kind, trainer } = reasonAction
    const body = kind === 'reinstate' ? (text ? { reason: text } : {}) : { reason: text }
    const { data: res } = await apiClient.put(`/admin/trainers/${trainer._id}/${kind}`, body)
    toast.success(res.message || 'Saved')
    setReasonAction(null)
    removeFromList(trainer._id)
  }

  const reasonCopy = {
    reject: {
      title: 'Reject application',
      description: 'The coach sees this reason and can fix the application and resubmit.',
      confirmLabel: 'Reject application',
      variant: 'danger'
    },
    suspend: {
      title: 'Suspend coach',
      description: 'The coach sees this reason. Their clients stay assigned.',
      confirmLabel: 'Suspend coach',
      variant: 'danger'
    },
    reinstate: {
      title: 'Reinstate coach',
      description: 'The coach gets access to coach tools again.',
      confirmLabel: 'Reinstate',
      variant: 'primary'
    }
  }[reasonAction?.kind || 'reject']

  const renderActions = (t, { inDetails = false } = {}) => {
    const busy = busyId === t._id
    const size = inDetails ? 'md' : 'sm'
    const cls = inDetails ? '' : 'text-xs py-1.5 px-3'
    return (
      <>
        {(t.status === 'pending' || t.status === 'rejected') && (
          <Button size={size} variant="primary" loading={busy} disabled={busy} onClick={() => handleApprove(t)} className={cls}>
            Approve
          </Button>
        )}
        {t.status === 'pending' && (
          <Button size={size} variant="danger" disabled={busy} onClick={() => startReject(t)} className={cls}>
            Reject
          </Button>
        )}
        {t.status === 'approved' && (
          <Button size={size} variant="danger" disabled={busy} onClick={() => startSuspend(t)} className={cls}>
            Suspend
          </Button>
        )}
        {t.status === 'suspended' && (
          <Button size={size} variant="primary" disabled={busy} onClick={() => setReasonAction({ kind: 'reinstate', trainer: t })} className={cls}>
            Reinstate
          </Button>
        )}
      </>
    )
  }

  const columns = [
    {
      header: 'Coach',
      render: (t) => (
        <div className="flex items-center gap-3">
          <Avatar src={t.profilePhoto || t.userId?.avatar} name={coachName(t)} />
          <div className="min-w-0">
            <p className="font-bold text-sm text-[#0B0B0C]">{coachName(t)}</p>
            <p className="text-xs text-[#55595F] break-all">{coachEmail(t) || '—'}</p>
          </div>
        </div>
      )
    },
    {
      header: 'Type',
      render: (t) => <span className="text-xs font-medium">{roleLabel(t.role)}</span>
    },
    {
      header: 'Specialties',
      render: (t) => (
        (t.specialties || []).length === 0 ? (
          <span className="text-xs text-[#55595F]">—</span>
        ) : (
          <div className="flex flex-wrap gap-1.5 max-w-xs">
            {t.specialties.slice(0, 3).map((s) => (
              <span key={s} className="px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-black/5 text-[#0B0B0C] border border-black/10">
                {s}
              </span>
            ))}
            {t.specialties.length > 3 && (
              <span className="text-[11px] text-[#55595F] self-center">+{t.specialties.length - 3}</span>
            )}
          </div>
        )
      )
    },
    {
      header: 'Experience',
      render: (t) => (
        <span className="text-xs font-medium">
          {Number.isFinite(t.experience) ? `${t.experience} ${t.experience === 1 ? 'year' : 'years'}` : '—'}
        </span>
      )
    },
    {
      header: activeTab === 'pending' ? 'Applied' : 'Updated',
      render: (t) => (
        <span className="text-xs text-[#55595F]">
          {formatDate(activeTab === 'pending' ? t.createdAt : (t.reviewedAt || t.suspendedAt || t.approvedAt || t.updatedAt))}
        </span>
      )
    },
    {
      header: 'Status',
      render: (t) => <StatusPill status={t.status} />
    },
    {
      header: 'Actions',
      render: (t) => (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setDetails(t)} className="text-xs py-1.5 px-3 flex items-center gap-1.5">
            <FileText size={14} aria-hidden="true" /> Details
          </Button>
          {renderActions(t)}
        </div>
      )
    }
  ]

  const certs = (details?.certifications || []).map(safeUrl).filter(Boolean)

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-sans text-[#0B0B0C] pb-12">
      <PageHeader eyebrow={eyebrow} title={title} subtitle={subtitle} />

      <div className="space-y-4">
        <div role="tablist" aria-label="Application status" className="flex flex-wrap gap-2 p-1.5 rounded-2xl glass-l2 border border-black/10 w-fit">
          {TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              onClick={() => { setActiveTab(tab); setSpecialtyFilter('') }}
              className={`px-5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === tab ? 'bg-[#0B0B0C] text-white shadow-sm' : 'text-[#55595F] hover:text-[#0B0B0C] hover:bg-black/5'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-4 sm:items-end justify-between">
          <div className="w-full sm:max-w-md">
            <Input
              label="Search"
              type="search"
              placeholder="Coach name or email"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="w-full sm:w-64">
            <Select label="Specialty" value={specialtyFilter} onChange={(e) => setSpecialtyFilter(e.target.value)}>
              <option value="">All specialties</option>
              {allSpecialties.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </div>
        </div>
      </div>

      {error ? (
        <ErrorPanel error={error} title="Could not load coaches" onRetry={reload} />
      ) : (
        <Table
          columns={columns}
          data={filteredTrainers}
          loading={loading}
          emptyTitle={`No ${activeTab} coaches`}
          emptyMessage={searchQuery || specialtyFilter ? 'Nothing matches your search.' : `There are no ${activeTab} coaches right now.`}
        />
      )}

      {/* Details */}
      <Modal isOpen={Boolean(details)} onClose={() => setDetails(null)} title="Coach application" size="lg">
        {details && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 border-b border-black/10 pb-5">
              <Avatar src={details.profilePhoto || details.userId?.avatar} name={coachName(details)} size="lg" />
              <div className="min-w-0">
                <h3 className="text-xl font-bold">{coachName(details)}</h3>
                <p className="text-sm text-[#55595F] break-all">{coachEmail(details)}</p>
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  <StatusPill status={details.status} />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#55595F]">{roleLabel(details.role)}</span>
                  {details.userId?.status === 'suspended' && <StatusPill status="suspended" text="Account suspended" />}
                </div>
              </div>
            </div>

            {details.status === 'rejected' && details.rejectionReason && (
              <InfoBlock label="Rejection reason">{details.rejectionReason}</InfoBlock>
            )}
            {details.status === 'suspended' && details.reason && (
              <InfoBlock label="Suspension reason">{details.reason}</InfoBlock>
            )}

            <div className="grid grid-cols-2 gap-3 text-sm">
              <Fact label="Experience">{Number.isFinite(details.experience) ? `${details.experience} years` : '—'}</Fact>
              <Fact label="Applied">{formatDate(details.createdAt)}</Fact>
              <Fact label="Wellness plan">{details.pricing?.wellnessMonthly ? `${formatINR(details.pricing.wellnessMonthly)} / month` : '—'}</Fact>
              <Fact label="Personal training">
                {details.role === 'trainer' && details.pricing?.personalTrainingMonthly ? `${formatINR(details.pricing.personalTrainingMonthly)} / month` : '—'}
              </Fact>
              <Fact label="Rating">
                {details.reviewCount ? `${Number(details.rating || 0).toFixed(1)} (${details.reviewCount} reviews)` : 'No reviews yet'}
              </Fact>
              <Fact label="Languages">{(details.languagesSpoken || []).join(', ') || '—'}</Fact>
            </div>

            {(details.specialties || []).length > 0 && (
              <div>
                <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#55595F] block mb-2">Specialties</span>
                <div className="flex flex-wrap gap-1.5">
                  {details.specialties.map((s) => (
                    <span key={s} className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-black/5 border border-black/10">{s}</span>
                  ))}
                </div>
              </div>
            )}

            {details.bio && <InfoBlock label="Bio">{details.bio}</InfoBlock>}

            <div>
              <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#55595F] block mb-2">Certificates</span>
              {certs.length === 0 ? (
                <p className="text-sm text-[#55595F]">No certificate files on this application.</p>
              ) : (
                <ul className="space-y-2">
                  {certs.map((url, idx) => (
                    <li key={url}>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-3.5 rounded-2xl glass-l1 border border-black/10 text-sm font-bold hover:border-black/30"
                      >
                        <span className="flex items-center gap-2"><FileText size={16} aria-hidden="true" /> Certificate {idx + 1}</span>
                        <span className="text-xs">Open in new tab ↗</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-black/10">
              {details.userId?._id && (
                <Button
                  variant="secondary"
                  onClick={() => setNotifyTarget({ _id: details.userId._id, name: coachName(details) })}
                  className="flex items-center gap-2"
                >
                  <Send size={14} aria-hidden="true" /> Notify coach
                </Button>
              )}
              {renderActions(details, { inDetails: true })}
            </div>
          </div>
        )}
      </Modal>

      <ReasonModal
        isOpen={Boolean(reasonAction)}
        onClose={() => setReasonAction(null)}
        title={reasonCopy.title}
        description={reasonAction ? `${reasonCopy.description}` : ''}
        optional={reasonAction?.kind === 'reinstate'}
        confirmLabel={reasonCopy.confirmLabel}
        confirmVariant={reasonCopy.variant}
        onSubmit={submitReason}
      >
        {reasonAction && <p className="text-sm font-bold">{coachName(reasonAction.trainer)}</p>}
      </ReasonModal>

      <NotifyModal isOpen={Boolean(notifyTarget)} target={notifyTarget} onClose={() => setNotifyTarget(null)} />
    </div>
  )
}

function Fact({ label, children }) {
  return (
    <div className="p-3.5 rounded-xl glass-l1 border border-black/5">
      <span className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#55595F] block mb-1">{label}</span>
      <span className="font-medium text-[#0B0B0C] break-words">{children}</span>
    </div>
  )
}

function InfoBlock({ label, children }) {
  return (
    <div>
      <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#55595F] block mb-1.5">{label}</span>
      <p className="text-sm text-[#2A2D31] leading-relaxed whitespace-pre-line p-3.5 rounded-xl bg-black/5">{children}</p>
    </div>
  )
}

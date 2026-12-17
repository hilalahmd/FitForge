import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, MessageSquare, Activity } from 'lucide-react'
import { apiClient } from '../../../shared/utils/api'
import Table from '../../../shared/components/Table'
import Avatar from '../../../shared/components/Avatar'
import { SkeletonStat } from '../../../shared/components/Skeleton'
import { PageHeader, StatTile } from '../../../shared/components/EditorialPrimitives'
import LoadError from '../components/LoadError'
import { formatDate } from '../utils/coach'

const MEASUREMENT_KEYS = ['chest', 'waist', 'hips', 'thigh', 'arm', 'neck']

const signed = (n, unit) => `${n > 0 ? '+' : ''}${n.toFixed(1)}${unit} since first entry`

export default function ClientProgressDashboardPage() {
  const { clientId } = useParams()
  const [data, setData] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let alive = true
    const run = async () => {
      try {
        const res = await apiClient.get(`/progress/${clientId}`)
        if (!alive) return
        setData(res.data)
        setError(null)
      } catch (err) {
        if (alive) setError(err)
      } finally {
        if (alive) setIsLoading(false)
      }
    }
    run()
    return () => { alive = false }
  }, [clientId, reloadKey])

  const retry = () => {
    setIsLoading(true)
    setError(null)
    setReloadKey(k => k + 1)
  }

  const client = data?.client
  const history = data?.history || [] // oldest to newest
  const workouts = data?.workouts || [] // newest first

  const backLink = (
    <Link to="/trainer/clients" className="btn-secondary text-xs p-2 rounded-full shrink-0" aria-label="Back to clients">
      <ArrowLeft size={16} aria-hidden="true" />
    </Link>
  )

  if (error) {
    return (
      <div className="max-w-6xl mx-auto space-y-6 pb-20 pt-2">
        <div className="flex items-center gap-3">
          {backLink}
          <PageHeader eyebrow="CLIENT PROGRESS" title="Progress" />
        </div>
        <LoadError error={error} onRetry={retry} title="Could not load this client's progress" />
      </div>
    )
  }

  const weights = history.filter(l => l.weight)
  const fats = history.filter(l => l.bodyFat)
  const latestWeight = weights.at(-1)
  const latestFat = fats.at(-1)
  const weightChange = weights.length > 1 ? latestWeight.weight - weights[0].weight : null
  const fatChange = fats.length > 1 ? latestFat.bodyFat - fats[0].bodyFat : null

  const logColumns = [
    {
      header: 'Date',
      key: 'date',
      render: (log) => <span className="text-xs font-semibold text-ink-950">{formatDate(log.date)}</span>
    },
    {
      header: 'Weight',
      key: 'weight',
      render: (log) => <span className="text-xs font-bold text-ink-950 tabular-nums">{log.weight ? `${log.weight} kg` : '—'}</span>
    },
    {
      header: 'Body Fat',
      key: 'bodyFat',
      render: (log) => <span className="text-xs font-bold text-ink-950 tabular-nums">{log.bodyFat ? `${log.bodyFat}%` : '—'}</span>
    },
    {
      header: 'Measurements (cm)',
      key: 'measurements',
      render: (log) => {
        const entries = MEASUREMENT_KEYS.filter(k => log.measurements?.[k])
        return (
          <div className="flex gap-2 flex-wrap text-xs text-ink-700">
            {entries.length ? entries.map(k => <span key={k} className="capitalize">{k}: {log.measurements[k]}</span>) : '—'}
          </div>
        )
      }
    },
    {
      header: 'Strength',
      key: 'strengthLogs',
      render: (log) => (
        <div className="space-y-1 text-xs">
          {log.strengthLogs?.length ? log.strengthLogs.map((s) => (
            <div key={s._id || s.exercise} className="flex gap-2 items-center text-ink-700">
              <span className="font-bold text-ink-950">{s.exercise}:</span>
              <span className="tabular-nums">{s.weight} kg × {s.reps} ({s.sets} sets)</span>
            </div>
          )) : <span className="text-ink-500">—</span>}
        </div>
      )
    }
  ]

  const workoutColumns = [
    { header: 'Date', key: 'date', render: (w) => <span className="text-xs font-semibold text-ink-950">{formatDate(w.date)}</span> },
    { header: 'Workout', key: 'title', render: (w) => <span className="text-xs font-bold text-ink-950">{w.title || 'Workout'}</span> },
    { header: 'Duration', key: 'durationMinutes', render: (w) => <span className="text-xs tabular-nums">{w.durationMinutes ? `${w.durationMinutes} min` : '—'}</span> },
    { header: 'Sets', key: 'totalSets', render: (w) => <span className="text-xs tabular-nums">{w.totalSets ?? 0}</span> },
    { header: 'Volume', key: 'totalVolume', render: (w) => <span className="text-xs tabular-nums">{w.totalVolume ? `${Math.round(w.totalVolume).toLocaleString()} kg` : '—'}</span> },
    {
      header: 'PRs',
      key: 'prBadges',
      render: (w) => <span className="text-xs text-ink-700">{w.prBadges?.length ? w.prBadges.join(', ') : '—'}</span>
    }
  ]

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20 pt-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {backLink}
          {client && <Avatar src={client.avatar} name={client.name || 'Client'} size="lg" />}
          <PageHeader
            eyebrow="CLIENT PROGRESS"
            title={isLoading ? 'Progress' : `${client?.name || 'Client'}'s Progress`}
            callout="Weight, body composition, strength entries and logged workouts"
            className="mb-0"
          />
        </div>
        {client && (
          <div className="flex items-center gap-2">
            <Link to={`/trainer/plans/build/new?client=${client._id}`} className="btn-secondary text-xs py-2 px-3 flex items-center gap-1">
              <Activity size={13} aria-hidden="true" /> Plan
            </Link>
            <Link to={`/trainer/chat/${client._id}`} className="btn-primary text-xs py-2 px-3 flex items-center gap-1">
              <MessageSquare size={13} aria-hidden="true" /> Message
            </Link>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {isLoading ? (
          <>
            <SkeletonStat />
            <SkeletonStat />
            <SkeletonStat />
          </>
        ) : (
          <>
            <StatTile
              label="Latest Weight"
              value={latestWeight ? `${latestWeight.weight} kg` : '—'}
              subtext={weightChange !== null ? signed(weightChange, ' kg') : latestWeight ? 'Only one entry so far' : 'No weight logged yet'}
            />
            <StatTile
              label="Latest Body Fat"
              value={latestFat ? `${latestFat.bodyFat}%` : '—'}
              subtext={fatChange !== null ? signed(fatChange, '%') : latestFat ? 'Only one entry so far' : 'No body fat logged yet'}
            />
            <StatTile
              label="Logged Workouts"
              value={String(workouts.length)}
              subtext={workouts[0] ? `Last on ${formatDate(workouts[0].date)}` : 'No workouts logged yet'}
            />
          </>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-bold text-ink-950 uppercase tracking-wider">Check-ins</h2>
        <Table
          columns={logColumns}
          data={[...history].reverse()}
          loading={isLoading}
          emptyTitle="No check-ins yet"
          emptyMessage="This client has not logged weight, measurements or strength entries yet."
        />
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-bold text-ink-950 uppercase tracking-wider">Logged Workouts</h2>
        <Table
          columns={workoutColumns}
          data={workouts}
          loading={isLoading}
          emptyTitle="No workouts logged"
          emptyMessage="Workouts the client logs in the workout tracker will appear here."
        />
      </div>
    </div>
  )
}

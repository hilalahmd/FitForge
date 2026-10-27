import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, TrendingUp, Scale, Percent, Activity } from 'lucide-react'
import API from '../../../shared/utils/api'
import Table from '../../../shared/components/Table'
import { PageHeader, LabelBox, MetaCorner, StatTile } from '../../../shared/components/EditorialPrimitives'

export default function ClientProgressDashboardPage() {
  const { clientId } = useParams()
  const [history, setHistory] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [clientInfo, setClientInfo] = useState({ name: 'Client' })

  useEffect(() => {
    const fetchProgress = async () => {
      try {
        const res = await fetch(`${API}/progress/${clientId}`, { credentials: 'include' })
        const data = await res.json()
        if (data.success) {
          setHistory(data.history || [])
        } else {
          setError(data.message)
        }

        const clientRes = await fetch(`${API}/users/${clientId}`, { credentials: 'include' })
        const clientData = await clientRes.json()
        if (clientData.success) {
          setClientInfo(clientData.data || { name: 'Client' })
        }
      } catch (err) {
        setError('Failed to fetch client progress.')
      } finally {
        setIsLoading(false)
      }
    }
    fetchProgress()
  }, [clientId])

  if (isLoading) {
    return (
      <div className="py-20 text-center text-xs text-ink-500 font-semibold">
        Loading athlete metrics...
      </div>
    )
  }

  if (error) {
    return (
      <div className="py-20 text-center text-xs text-[#B42318] font-bold">
        {error}
      </div>
    )
  }

  const latestLog = history.length > 0 ? history[history.length - 1] : null
  const firstLog = history.length > 0 ? history[0] : null
  const weightChange = (latestLog?.weight && firstLog?.weight) ? (latestLog.weight - firstLog.weight).toFixed(1) : 0
  const bodyFatChange = (latestLog?.bodyFat && firstLog?.bodyFat) ? (latestLog.bodyFat - firstLog.bodyFat).toFixed(1) : 0

  const columns = [
    {
      header: 'Date',
      key: 'date',
      render: (log) => (
        <span className="text-xs font-semibold text-ink-950">
          {new Date(log.date).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
        </span>
      )
    },
    {
      header: 'Weight',
      key: 'weight',
      render: (log) => (
        <span className="text-xs font-bold text-ink-950 tabular-nums">
          {log.weight ? `${log.weight} kg` : '--'}
        </span>
      )
    },
    {
      header: 'Body Fat',
      key: 'bodyFat',
      render: (log) => (
        <span className="text-xs font-bold text-ink-950 tabular-nums">
          {log.bodyFat ? `${log.bodyFat}%` : '--'}
        </span>
      )
    },
    {
      header: 'Measurements',
      key: 'measurements',
      render: (log) => (
        <div className="flex gap-2 flex-wrap text-xs text-ink-700">
          {log.measurements?.chest && <span>Chest: {log.measurements.chest}</span>}
          {log.measurements?.waist && <span>Waist: {log.measurements.waist}</span>}
          {log.measurements?.arm && <span>Arm: {log.measurements.arm}</span>}
          {!log.measurements?.chest && !log.measurements?.waist && !log.measurements?.arm && '--'}
        </div>
      )
    },
    {
      header: 'Strength Overload',
      key: 'strengthLogs',
      render: (log) => (
        <div className="space-y-1 text-xs">
          {log.strengthLogs && log.strengthLogs.length > 0 ? (
            log.strengthLogs.map((s, i) => (
              <div key={i} className="flex gap-2 items-center text-ink-700">
                <span className="font-bold text-ink-950">{s.exercise}:</span>
                <span className="tabular-nums">{s.weight}kg × {s.reps} ({s.sets} sets)</span>
              </div>
            ))
          ) : (
            <span className="text-ink-300">--</span>
          )}
        </div>
      )
    }
  ]

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20 pt-2">
      <div className="flex items-center gap-3">
        <Link to="/trainer/clients" className="btn-secondary text-xs p-2 rounded-full">
          <ArrowLeft size={16} />
        </Link>
        <PageHeader
          eyebrow="ATHLETE PERFORMANCE METRICS"
          title={`${clientInfo.name}'s Analytics`}
          callout="Progressive overload, weight trend & body composition logs"
        />
      </div>

      {/* Top Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatTile
          label="CURRENT WEIGHT"
          value={latestLog?.weight ? `${latestLog.weight} kg` : '--'}
          sublabel={weightChange !== 0 ? `${weightChange > 0 ? '+' : ''}${weightChange} kg from start` : 'Baseline weight'}
        />
        <StatTile
          label="BODY FAT PERCENTAGE"
          value={latestLog?.bodyFat ? `${latestLog.bodyFat}%` : '--'}
          sublabel={bodyFatChange !== 0 ? `${bodyFatChange > 0 ? '+' : ''}${bodyFatChange}% from start` : 'Composition baseline'}
        />
        <StatTile
          label="TOTAL LOGGED ENTRIES"
          value={history.length.toString()}
          sublabel="Check-in tracking entries"
        />
      </div>

      {/* History Table */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-ink-950 uppercase tracking-wider">
          Progressive Overload History
        </h2>
        <Table
          columns={columns}
          data={[...history].reverse()}
          loading={false}
          emptyTitle="No progress records"
          emptyMessage="This athlete has not logged weight or exercise history yet."
        />
      </div>
    </div>
  )
}

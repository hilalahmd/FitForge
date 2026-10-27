import { useState, useEffect } from 'react'
import { Activity, ShieldAlert, Users, Search, Clock, Calendar, X, AlertCircle, Eye } from 'lucide-react'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, StatTile, StatusPill } from '../../../shared/components/EditorialPrimitives'
import Card from '../../../shared/components/Card'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import { Input } from '../../../shared/components/Input'
import Table from '../../../shared/components/Table'

export default function TrainerMonitorPage() {
  const [trainers, setTrainers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  
  const [selectedTrainer, setSelectedTrainer] = useState(null)
  const [monitorData, setMonitorData] = useState(null)
  const [loadingDetails, setLoadingDetails] = useState(false)

  useEffect(() => {
    fetchTrainers()
  }, [])

  const fetchTrainers = async () => {
    try {
      const res = await fetch(`${API}/managers/trainers`, { credentials: 'include' })
      const data = await res.json()
      if (res.ok) setTrainers(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error('Failed to fetch monitored trainers', error)
    } finally {
      setLoading(false)
    }
  }

  const openMonitorModal = async (trainer) => {
    setSelectedTrainer(trainer)
    setLoadingDetails(true)
    try {
      const res = await fetch(`${API}/managers/trainers/${trainer._id}/monitor`, { credentials: 'include' })
      const data = await res.json()
      if (res.ok) setMonitorData(data)
    } catch (error) {
      console.error('Failed to fetch monitor details', error)
    } finally {
      setLoadingDetails(false)
    }
  }

  const filteredTrainers = trainers.filter(t => 
    t.userId?.name?.toLowerCase().includes(search.toLowerCase()) ||
    t.userId?.email?.toLowerCase().includes(search.toLowerCase())
  )

  const columns = [
    {
      header: 'Coach',
      render: (t) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-black/5 border border-black/10 flex items-center justify-center font-bold text-sm text-[#0B0B0C] shrink-0">
            {t.userId?.name?.charAt(0) || 'C'}
          </div>
          <div>
            <p className="font-bold text-sm text-[#0B0B0C]">{t.userId?.name || 'Trainer'}</p>
            <p className="text-xs text-[#55595F]">{t.userId?.email || 'N/A'}</p>
          </div>
        </div>
      )
    },
    {
      header: 'Roster Count',
      render: (t) => (
        <span className="font-black text-sm text-[#0B0B0C] font-['Syne']">
          {t.clients?.length || 0} Clients
        </span>
      )
    },
    {
      header: 'Experience',
      render: (t) => (
        <span className="text-xs text-[#0B0B0C]">
          {t.experience ? `${t.experience} Years` : 'N/A'}
        </span>
      )
    },
    {
      header: 'Status',
      render: (t) => {
        const variant = t.status === 'approved' ? 'success' : 'danger'
        return <StatusPill label={(t.status || 'ACTIVE').toUpperCase()} variant={variant} />
      }
    },
    {
      header: 'Telemetric Audit',
      render: (t) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => openMonitorModal(t)}
          className="text-xs py-1.5 px-3 flex items-center gap-1.5"
        >
          <Activity size={14} /> Monitor Live
        </Button>
      )
    }
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-['Inter_Tight'] text-[#0B0B0C] pb-12">
      <PageHeader
        eyebrow="SUPERVISORY RADAR"
        title="Trainer Monitor"
        subtitle="Live telemetry on coach attendance, active client roster density, and session fidelity."
      />

      <div className="w-full sm:max-w-md">
        <Input
          type="text"
          placeholder="Search coach by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-11"
        />
      </div>

      <Table
        columns={columns}
        data={filteredTrainers}
        loading={loading}
        emptyTitle="No coaches found"
        emptyMessage="No monitored coaches match your search parameters."
      />

      {/* Monitor Audit Modal */}
      <Modal
        isOpen={Boolean(selectedTrainer)}
        onClose={() => {
          setSelectedTrainer(null)
          setMonitorData(null)
        }}
        title="Coach Telemetry Audit"
      >
        {selectedTrainer && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 border-b border-black/10 pb-4">
              <div className="w-14 h-14 rounded-full bg-[#0B0B0C] text-white flex items-center justify-center font-black font-['Syne'] text-lg">
                {selectedTrainer.userId?.name?.charAt(0) || 'C'}
              </div>
              <div>
                <h4 className="font-bold text-base text-[#0B0B0C]">{selectedTrainer.userId?.name}</h4>
                <p className="text-xs text-[#55595F]">{selectedTrainer.userId?.email}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] uppercase font-bold text-[#55595F]">
                    Hourly: ₹{selectedTrainer.hourlyRate || 999}
                  </span>
                </div>
              </div>
            </div>

            {loadingDetails ? (
              <p className="text-xs text-[#55595F] text-center py-6">Connecting to session radar...</p>
            ) : monitorData ? (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl glass-l1 border border-black/5">
                    <span className="text-[10px] font-bold uppercase text-[#55595F] block mb-1">Active Roster</span>
                    <span className="font-black text-lg text-[#0B0B0C] font-['Syne']">{monitorData.clientCount || 0}</span>
                  </div>
                  <div className="p-3.5 rounded-xl glass-l1 border border-black/5">
                    <span className="text-[10px] font-bold uppercase text-[#55595F] block mb-1">Upcoming Sessions</span>
                    <span className="font-black text-lg text-[#0B0B0C] font-['Syne']">{monitorData.upcomingSessionCount || 0}</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl glass-l1 border border-black/5 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-[#55595F] block">Disciplinary History</span>
                  <p className="text-[#0B0B0C]">
                    Complaints Filed: <strong className="font-bold">{monitorData.complaintsCount || 0}</strong>
                  </p>
                  <p className="text-[#0B0B0C]">
                    Resolution Status: <strong className="text-[#067647]">Good Standing</strong>
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#55595F] py-4 text-center">Telemetry unavailable for this record.</p>
            )}

            <div className="flex justify-end pt-2">
              <Button
                variant="secondary"
                onClick={() => setSelectedTrainer(null)}
              >
                Close Audit
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

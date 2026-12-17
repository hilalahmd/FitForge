import { useState, useEffect, useMemo } from 'react'
import Modal from '../../../../shared/components/Modal'
import { apiClient, errorMessage } from '../../../../shared/utils/api'
import { Calendar, Trophy, TrendingUp, Flame, Dumbbell, ChevronDown, Search } from 'lucide-react'

export default function ExerciseHistoryModal({
  isOpen,
  onClose,
  exerciseName,
  allExercises = [],
  onSelectExercise
}) {
  const [currentExercise, setCurrentExercise] = useState(exerciseName || '')
  const [loading, setLoading] = useState(false)
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false)
  const [switcherSearch, setSwitcherSearch] = useState('')

  // Follow the exercise chosen by the parent (adjusting state during render, not in an effect)
  const [syncedName, setSyncedName] = useState(exerciseName)
  if (exerciseName !== syncedName) {
    setSyncedName(exerciseName)
    if (exerciseName) setCurrentExercise(exerciseName)
  }

  // Load the exercise's progression history
  const [requested, setRequested] = useState(null)
  const requestKey = isOpen && currentExercise ? currentExercise : null
  if (requestKey !== requested) {
    setRequested(requestKey)
    setStats(null)
    setError('')
    setLoading(Boolean(requestKey))
  }

  useEffect(() => {
    if (!requestKey) return undefined
    let alive = true
    apiClient.get(`/progress/exercise-stats/${encodeURIComponent(requestKey.slice(0, 100))}`).then(
      ({ data }) => { if (alive) { setStats(data.stats); setLoading(false) } },
      (err) => { if (alive) { setError(errorMessage(err, 'Could not load this exercise history.')); setLoading(false) } }
    )
    return () => { alive = false }
  }, [requestKey])

  const historyList = useMemo(() => stats?.history || [], [stats])

  // Helper to format date nicely
  const formatDate = (dateStr) => {
    if (!dateStr) return 'Past Session'
    try {
      const d = new Date(dateStr)
      if (isNaN(d.getTime())) return dateStr
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    } catch {
      return dateStr
    }
  }

  // Calculate relative week info (e.g. "This Week", "1 week ago", etc.)
  const getRelativeTime = (dateStr) => {
    if (!dateStr) return ''
    try {
      const sessionDate = new Date(dateStr)
      const now = new Date()
      const diffMs = now.getTime() - sessionDate.getTime()
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

      if (diffDays <= 0) return 'Today'
      if (diffDays === 1) return 'Yesterday'
      if (diffDays < 7) return `${diffDays}d ago`
      const weeks = Math.floor(diffDays / 7)
      return weeks === 1 ? '1w ago' : `${weeks}w ago`
    } catch {
      return ''
    }
  }

  // Filtered exercises for switcher
  const filteredExercises = useMemo(() => {
    if (!switcherSearch.trim()) return (allExercises || []).slice(0, 15)
    const q = switcherSearch.toLowerCase().trim()
    return (allExercises || [])
      .filter(e => e?.name?.toLowerCase().includes(q) || e?.muscle?.toLowerCase().includes(q))
      .slice(0, 20)
  }, [allExercises, switcherSearch])

  // Chronological list for the visual chart (oldest to newest, max 8 sessions)
  const chartSessions = useMemo(() => {
    return [...historyList].reverse().slice(-8)
  }, [historyList])

  const maxChartWeight = useMemo(() => {
    if (!chartSessions.length) return 100
    const highest = Math.max(...chartSessions.map(s => Number(s.sessionMaxWeight) || 0))
    return highest > 0 ? highest : 100
  }, [chartSessions])

  const handleSwitch = (name) => {
    setCurrentExercise(name)
    setIsSwitcherOpen(false)
    setSwitcherSearch('')
    if (onSelectExercise) onSelectExercise(name)
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Exercise Progression Tracker">
      <div className="space-y-4 max-h-[75vh] flex flex-col pr-1">

        {/* ── EXERCISE SELECTOR / SWITCHER HEADER ── */}
        <div className="relative">
          <div className="flex items-center justify-between gap-3 p-3 bg-zinc-50 border border-zinc-200 rounded-xl">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-black text-white flex items-center justify-center shrink-0">
                <Dumbbell size={16} />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                  Current Movement
                </span>
                <h3 className="text-sm sm:text-base font-black text-black font-syne truncate">
                  {currentExercise || 'Select Exercise'}
                </h3>
              </div>
            </div>

            {allExercises.length > 0 && (
              <button
                type="button"
                onClick={() => setIsSwitcherOpen(!isSwitcherOpen)}
                aria-expanded={isSwitcherOpen}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-zinc-200 hover:border-black rounded-lg text-xs font-bold text-zinc-800 transition-colors cursor-pointer shrink-0"
              >
                Change Movement
                <ChevronDown size={13} className={`transition-transform ${isSwitcherOpen ? 'rotate-180' : ''}`} />
              </button>
            )}
          </div>

          {/* Switcher Dropdown */}
          {isSwitcherOpen && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-zinc-200 rounded-xl shadow-xl z-50 p-2 space-y-2">
              <div className="relative">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  aria-label="Search exercises"
                  placeholder="Search exercises..."
                  value={switcherSearch}
                  onChange={(e) => setSwitcherSearch(e.target.value)}
                  autoFocus
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:border-black font-medium"
                />
              </div>

              <div className="max-h-48 overflow-y-auto divide-y divide-zinc-50">
                {filteredExercises.map((ex) => (
                  <button
                    key={ex.id || ex.name}
                    type="button"
                    onClick={() => handleSwitch(ex.name)}
                    className={`w-full text-left p-2 hover:bg-zinc-50 rounded-lg flex items-center justify-between transition-colors cursor-pointer ${
                      ex.name === currentExercise ? 'bg-zinc-100 font-bold' : ''
                    }`}
                  >
                    <span className="text-xs text-zinc-900 truncate">{ex.name}</span>
                    <span className="text-[10px] text-zinc-400 uppercase tracking-wider shrink-0 ml-2">
                      {ex.muscle}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {loading ? (
          <div className="py-16 text-center space-y-2">
            <div className="w-8 h-8 border-2 border-black border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-zinc-400 font-medium">Loading progression logs...</p>
          </div>
        ) : error ? (
          <div className="py-10 text-center text-xs text-red-500 font-medium bg-red-50/50 rounded-xl border border-red-200" role="alert">
            {error}
          </div>
        ) : (
          <>
            {/* ── LIFETIME STATS SUMMARY CARDS ── */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="p-2.5 sm:p-3 bg-zinc-50 border border-zinc-200 rounded-xl space-y-0.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                  <Trophy size={11} className="text-amber-500 shrink-0" /> Max Weight
                </span>
                <p className="text-base sm:text-lg font-black text-black font-syne">
                  {stats?.maxWeight || 0} <span className="text-xs font-normal text-zinc-500">kg</span>
                </p>
              </div>

              <div className="p-2.5 sm:p-3 bg-zinc-50 border border-zinc-200 rounded-xl space-y-0.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                  <TrendingUp size={11} className="text-emerald-500 shrink-0" /> Est. 1RM
                </span>
                <p className="text-base sm:text-lg font-black text-black font-syne">
                  {stats?.best1RM || 0} <span className="text-xs font-normal text-zinc-500">kg</span>
                </p>
              </div>

              <div className="p-2.5 sm:p-3 bg-zinc-50 border border-zinc-200 rounded-xl space-y-0.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                  <Calendar size={11} className="text-zinc-500 shrink-0" /> Total Logged
                </span>
                <p className="text-base sm:text-lg font-black text-black font-syne">
                  {stats?.timesPerformed || 0} <span className="text-xs font-normal text-zinc-500">sessions</span>
                </p>
              </div>

              <div className="p-2.5 sm:p-3 bg-zinc-50 border border-zinc-200 rounded-xl space-y-0.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                  <Flame size={11} className="text-indigo-500 shrink-0" /> Peak Vol
                </span>
                <p className="text-base sm:text-lg font-black text-black font-syne truncate">
                  {(stats?.bestVolume || 0).toLocaleString()} <span className="text-xs font-normal text-zinc-500">kg</span>
                </p>
              </div>
            </div>

            {/* ── VISUAL MULTI-WEEK PROGRESSION TRAJECTORY (BAR CHART) ── */}
            {chartSessions.length > 0 && (
              <div className="p-3.5 bg-zinc-50 border border-zinc-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-zinc-700 flex items-center gap-1.5 font-syne">
                    <TrendingUp size={13} className="text-emerald-600" />
                    Overload Trajectory (Last {chartSessions.length} Sessions)
                  </span>
                  <span className="text-[10px] text-zinc-400 font-medium">
                    Peak: {maxChartWeight} kg
                  </span>
                </div>

                <div className="pt-3 pb-1">
                  <div className="flex items-end justify-between gap-2 h-28 px-1 border-b border-zinc-200">
                    {chartSessions.map((session, idx) => {
                      const weight = Number(session.sessionMaxWeight) || 0
                      const prevSession = chartSessions[idx - 1]
                      const prevWeight = prevSession ? (Number(prevSession.sessionMaxWeight) || 0) : 0
                      const isOverload = prevWeight > 0 && weight > prevWeight

                      // Relative height with minimum 15% for visual visibility
                      const heightPercent = maxChartWeight > 0 
                        ? Math.max(16, Math.min(100, Math.round((weight / maxChartWeight) * 100))) 
                        : 20

                      return (
                        <div key={session.workoutId || idx} className="flex-1 flex flex-col items-center justify-end h-full group">
                          {/* Weight Label above bar */}
                          <span className={`text-[10px] font-black mb-1 transition-transform group-hover:scale-110 ${
                            isOverload ? 'text-emerald-600' : 'text-zinc-700'
                          }`}>
                            {weight}kg
                          </span>

                          {/* Bar */}
                          <div
                            style={{ height: `${heightPercent}%` }}
                            className={`w-full max-w-[36px] rounded-t-md transition-all ${
                              isOverload
                                ? 'bg-emerald-500 group-hover:bg-emerald-600 shadow-xs'
                                : 'bg-black group-hover:bg-zinc-800'
                            }`}
                          />
                        </div>
                      )
                    })}
                  </div>

                  {/* Dates / Relative labels under each bar */}
                  <div className="flex items-center justify-between gap-2 mt-1 px-1">
                    {chartSessions.map((session, idx) => (
                      <div key={idx} className="flex-1 text-center truncate">
                        <span className="text-[9px] font-bold text-zinc-400 block truncate">
                          {getRelativeTime(session.date) || formatDate(session.date).split(',')[0]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ── DETAILED MULTI-WEEK TIMELINE OF SESSIONS ── */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Weekly Session Logs ({historyList.length})
                </h4>
                <span className="text-[10px] font-semibold text-zinc-400">
                  Reverse Chronological
                </span>
              </div>

              {historyList.length === 0 ? (
                <div className="py-10 text-center bg-zinc-50 rounded-xl border border-dashed border-zinc-200 p-6 space-y-2">
                  <div className="w-10 h-10 rounded-full bg-white border border-zinc-200 flex items-center justify-center mx-auto text-zinc-400">
                    <Calendar size={18} />
                  </div>
                  <h5 className="text-sm font-bold text-black font-syne">
                    No Past Sessions Logged
                  </h5>
                  <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                    Log this exercise in today’s workout and hit "Save Workout". Every week's progress will be charted here automatically!
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 overflow-y-auto max-h-[40vh] pr-1">
                  {historyList.map((session, sIdx) => {
                    // Check if max weight increased compared to older session
                    const olderSession = historyList[sIdx + 1]
                    const currentMax = Number(session.sessionMaxWeight) || 0
                    const olderMax = olderSession ? (Number(olderSession.sessionMaxWeight) || 0) : 0
                    const weightOverload = olderMax > 0 && currentMax > olderMax ? (currentMax - olderMax).toFixed(1) : null

                    const relativeTime = getRelativeTime(session.date)

                    return (
                      <div
                        key={session.workoutId || sIdx}
                        className="p-3.5 rounded-xl border border-zinc-200 bg-white hover:border-zinc-300 transition-colors space-y-2.5 shadow-2xs"
                      >
                        {/* Session Header */}
                        <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-black font-syne">
                              {formatDate(session.date)}
                            </span>
                            {relativeTime && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-600">
                                {relativeTime}
                              </span>
                            )}
                          </div>

                          {weightOverload ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <Flame size={11} className="text-amber-500" />
                              +{weightOverload} kg PR Overload
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-zinc-400">
                              Vol: {(session.totalExerciseVolume || 0).toLocaleString()} kg
                            </span>
                          )}
                        </div>

                        {/* Sets Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {(session.sets || []).map((set, setIdx) => {
                            const isDone = Boolean(set.isCompleted)
                            return (
                              <div
                                key={setIdx}
                                className={`p-2 rounded-lg border text-center text-xs space-y-0.5 ${
                                  isDone
                                    ? 'bg-zinc-50 border-zinc-200'
                                    : 'bg-white border-zinc-100 opacity-60'
                                }`}
                              >
                                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
                                  Set {set.setNumber || setIdx + 1}
                                </span>
                                <span className="font-black text-black block">
                                  {set.weight || 0} kg × {set.reps || 0}
                                </span>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </>
        )}

      </div>
    </Modal>
  )
}

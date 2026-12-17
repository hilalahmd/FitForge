import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Calendar, Trophy, Trash2, ChevronDown, ChevronUp, TrendingUp } from 'lucide-react'
import { formatDay } from '../../utils/localDay'

export default function PastWorkoutsFeed({ workouts = [], onDeleteWorkout, onViewExerciseHistory }) {
  const [expandedId, setExpandedId] = useState(null)
  const safeWorkouts = Array.isArray(workouts) ? workouts : []

  if (safeWorkouts.length === 0) {
    return (
      <div className="py-12 text-center bg-white rounded-2xl border border-gray-200/80 p-6">
        <div className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center mx-auto text-gray-400 mb-2">
          <Calendar size={18} />
        </div>
        <h4 className="text-sm font-bold text-ink-950 font-syne">No Past Workouts</h4>
        <p className="text-xs text-gray-400 mt-0.5">
          Complete your first workout session to view your history log here.
        </p>
      </div>
    )
  }

  const toggleExpand = (id) => {
    setExpandedId(prev => (prev === id ? null : id))
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <h3 className="text-base font-bold text-ink-950 font-syne">Workout Log History</h3>
        <span className="text-xs text-gray-500 font-semibold">{safeWorkouts.length} sessions</span>
      </div>

      <div className="space-y-2.5">
        {safeWorkouts.map((w) => {
          const isExpanded = expandedId === w._id
          return (
            <div
              key={w._id}
              className="bg-white rounded-xl border border-gray-200/80 p-4 hover:border-gray-300 transition-colors"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] text-gray-400 font-medium mb-0.5">
                    <span>{formatDay(w.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    <span>•</span>
                    <span>{w.durationMinutes || 0}m</span>
                    <span>•</span>
                    <span className="font-semibold text-gray-600">{(w.totalVolume || 0).toLocaleString()} kg</span>
                  </div>

                  <h4 className="text-sm font-bold text-ink-950 truncate font-syne">
                    {w.title}
                  </h4>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onDeleteWorkout(w._id)}
                    className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg transition-colors cursor-pointer"
                    title="Delete"
                    aria-label={`Delete workout ${w.title}`}
                  >
                    <Trash2 size={14} />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleExpand(w._id)}
                    aria-expanded={isExpanded}
                    aria-label={isExpanded ? `Hide details of ${w.title}` : `Show details of ${w.title}`}
                    className="p-1.5 text-gray-400 hover:text-ink-950 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                  >
                    {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  </button>
                </div>
              </div>

              {/* PR Pills */}
              {w.prBadges && w.prBadges.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {w.prBadges.map((badge, bIdx) => (
                    <span key={bIdx} className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200/60">
                      <Trophy size={10} /> {badge}
                    </span>
                  ))}
                </div>
              )}

              {/* Exercises Summary Line */}
              <div className="flex flex-wrap gap-1.5 mt-2.5 pt-2 border-t border-gray-100 text-[11px] text-gray-600">
                {(w.exercises || []).map((ex, exIdx) => (
                  <button
                    key={exIdx}
                    type="button"
                    onClick={() => onViewExerciseHistory && onViewExerciseHistory(ex.name)}
                    className="bg-gray-50 hover:bg-black hover:text-white px-2 py-0.5 rounded text-gray-700 font-medium transition-colors cursor-pointer inline-flex items-center gap-1 group"
                    title={`View weekly progression for ${ex.name}`}
                  >
                    <span>{ex.name} ({ex.sets?.length || 0})</span>
                    <TrendingUp size={10} className="text-emerald-600 group-hover:text-white" />
                  </button>
                ))}
              </div>

              {/* Expanded Details */}
              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="pt-3 mt-2 border-t border-gray-100 space-y-2 overflow-hidden text-xs"
                  >
                    {w.exercises?.map((ex, exI) => (
                      <div key={exI} className="bg-gray-50/70 p-2.5 rounded-lg space-y-1.5">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-bold text-ink-950">{ex.name}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-gray-400 uppercase tracking-wider">{ex.muscle}</span>
                            {onViewExerciseHistory && (
                              <button
                                type="button"
                                onClick={() => onViewExerciseHistory(ex.name)}
                                className="text-[10px] font-bold text-zinc-700 hover:text-black bg-white hover:bg-zinc-100 border border-zinc-200 px-2 py-0.5 rounded flex items-center gap-1 transition-colors cursor-pointer"
                                title="View multi-week progression chart"
                              >
                                <TrendingUp size={11} className="text-emerald-600" />
                                Multi-Week Progress
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {ex.sets?.map((s, sI) => (
                            <span key={sI} className="px-2 py-1 bg-white border border-gray-200 rounded font-bold text-gray-700 text-[10px]">
                              Set {s.setNumber}: {s.weight}kg × {s.reps}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}

                    {w.notes && (
                      <p className="text-[11px] text-gray-500 italic mt-1 bg-amber-50/50 p-2 rounded">
                        Note: {w.notes}
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )
        })}
      </div>
    </div>
  )
}

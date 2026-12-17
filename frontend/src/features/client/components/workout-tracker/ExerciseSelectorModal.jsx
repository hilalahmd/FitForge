import { useState, useMemo } from 'react'
import Modal from '../../../../shared/components/Modal'
import { Search, Plus, Dumbbell, X, Check } from 'lucide-react'

const MUSCLE_CATEGORIES = [
  'All',
  'Chest',
  'Back',
  'Legs',
  'Shoulders',
  'Arms',
  'Core',
  'Cardio',
  'Full Body'
]

const EQUIPMENT_CATEGORIES = [
  'All Equipment',
  'Barbell',
  'Dumbbell',
  'Machine',
  'Cable',
  'Bodyweight',
  'Kettlebell',
  'Other'
]

export default function ExerciseSelectorModal({
  isOpen,
  onClose,
  exercises = [],
  onSelectExercise,
  onOpenCustomModal,
  alreadyAddedNames = []
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedMuscle, setSelectedMuscle] = useState('All')
  const [selectedEquipment, setSelectedEquipment] = useState('All Equipment')

  // Normalizer to match muscle groups accurately
  const filteredExercises = useMemo(() => {
    const q = searchTerm.toLowerCase().trim()
    return exercises.filter((ex) => {
      const name = ex?.name?.toLowerCase() || ''
      const muscle = (ex?.muscle || ex?.primaryMuscle || '').toLowerCase()
      const equip = (ex?.equipment || '').toLowerCase()

      const matchSearch = !q || name.includes(q) || muscle.includes(q)

      let matchMuscle = true
      if (selectedMuscle !== 'All') {
        const target = selectedMuscle.toLowerCase()
        if (target === 'arms') {
          matchMuscle = muscle.includes('biceps') || muscle.includes('triceps') || muscle.includes('forearms') || muscle.includes('arms')
        } else if (target === 'legs') {
          matchMuscle = muscle.includes('quadriceps') || muscle.includes('hamstrings') || muscle.includes('glutes') || muscle.includes('calves') || muscle.includes('legs') || muscle.includes('abductors') || muscle.includes('adductors')
        } else if (target === 'back') {
          matchMuscle = muscle.includes('back') || muscle.includes('lats') || muscle.includes('traps')
        } else if (target === 'core') {
          matchMuscle = muscle.includes('abdominals') || muscle.includes('core') || muscle.includes('obliques')
        } else {
          matchMuscle = muscle.includes(target)
        }
      }

      const matchEquipment = selectedEquipment === 'All Equipment' || equip.includes(selectedEquipment.toLowerCase())

      return matchSearch && matchMuscle && matchEquipment
    })
  }, [exercises, searchTerm, selectedMuscle, selectedEquipment])

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Exercise Library (All Movements)">
      <div className="space-y-4 max-h-[75vh] flex flex-col pr-1">

        {/* ── TOP SEARCH & ACTIONS ── */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              aria-label="Search exercises"
              placeholder="Search by exercise name (e.g. Bench, Squat, Lat Pulldown)..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              autoFocus
              className="w-full pl-10 pr-9 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold text-black focus:bg-white focus:outline-none focus:border-black transition-all"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-black cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={selectedEquipment}
              onChange={(e) => setSelectedEquipment(e.target.value)}
              className="bg-zinc-50 border border-zinc-200 text-xs font-bold text-zinc-800 rounded-xl px-3 py-2.5 focus:outline-none focus:border-black cursor-pointer"
            >
              {EQUIPMENT_CATEGORIES.map((eq) => (
                <option key={eq} value={eq}>{eq}</option>
              ))}
            </select>

            {onOpenCustomModal && (
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onOpenCustomModal()
                }}
                className="px-3.5 py-2.5 bg-zinc-100 hover:bg-zinc-200 text-black font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer"
              >
                <Plus size={14} /> Custom
              </button>
            )}
          </div>
        </div>

        {/* ── MUSCLE CATEGORY FILTER CHIPS ── */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {MUSCLE_CATEGORIES.map((category) => {
            const isSelected = selectedMuscle === category
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedMuscle(category)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-black text-white shadow-2xs'
                    : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600'
                }`}
              >
                {category}
              </button>
            )
          })}
        </div>

        {/* ── RESULTS HEADER ── */}
        <div className="flex items-center justify-between px-1 text-[11px] font-bold text-zinc-400">
          <span>Select an exercise to add</span>
          {(searchTerm || selectedMuscle !== 'All' || selectedEquipment !== 'All Equipment') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('')
                setSelectedMuscle('All')
                setSelectedEquipment('All Equipment')
              }}
              className="text-black hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>

        {/* ── EXERCISE LIST ── */}
        <div className="overflow-y-auto max-h-[48vh] pr-1 space-y-1.5 divide-y divide-zinc-100">
          {filteredExercises.length === 0 ? (
            <div className="py-14 text-center space-y-2 bg-zinc-50 rounded-xl border border-dashed border-zinc-200">
              <div className="w-9 h-9 rounded-full bg-white border border-zinc-200 flex items-center justify-center mx-auto text-zinc-400">
                <Dumbbell size={16} />
              </div>
              <p className="text-xs text-zinc-500 font-medium">
                No exercises found matching "{searchTerm}".
              </p>
              {onOpenCustomModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onOpenCustomModal()
                  }}
                  className="px-3 py-1.5 bg-black text-white rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={12} /> Add "{searchTerm}" as Custom Exercise
                </button>
              )}
            </div>
          ) : (
            filteredExercises.map((ex) => {
              const isAlreadyAdded = alreadyAddedNames.some(
                name => name?.toLowerCase() === ex?.name?.toLowerCase()
              )

              return (
                <div
                  key={ex.id || ex.name}
                  onClick={() => {
                    if (!isAlreadyAdded) {
                      onSelectExercise(ex)
                      onClose()
                    }
                  }}
                  className={`flex items-center justify-between p-3 rounded-xl transition-all ${
                    isAlreadyAdded
                      ? 'bg-zinc-50 opacity-60 cursor-default'
                      : 'hover:bg-zinc-50 cursor-pointer group'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-800 group-hover:bg-black group-hover:text-white transition-colors shrink-0">
                      <Dumbbell size={15} />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs sm:text-sm font-bold text-black font-syne truncate">
                        {ex.name}
                      </h4>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                        <span>{ex.muscle}</span>
                        <span>•</span>
                        <span>{ex.equipment}</span>
                        {ex.isCustom && (
                          <span className="px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded font-black text-[9px]">
                            Custom
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isAlreadyAdded}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 ml-2 ${
                      isAlreadyAdded
                        ? 'bg-zinc-200 text-zinc-500 cursor-default flex items-center gap-1'
                        : 'bg-zinc-100 group-hover:bg-black group-hover:text-white text-black cursor-pointer'
                    }`}
                  >
                    {isAlreadyAdded ? (
                      <>
                        <Check size={12} strokeWidth={3} /> Added
                      </>
                    ) : (
                      '+ Add'
                    )}
                  </button>
                </div>
              )
            })
          )}
        </div>

      </div>
    </Modal>
  )
}

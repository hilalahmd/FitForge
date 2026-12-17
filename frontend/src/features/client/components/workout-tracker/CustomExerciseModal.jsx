import { useState } from 'react'
import Modal from '../../../../shared/components/Modal'
import { apiClient, errorMessage } from '../../../../shared/utils/api'

const MUSCLES = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Full Body', 'Cardio', 'Other']
const EQUIPMENTS = ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight', 'Kettlebell', 'Other']

export default function CustomExerciseModal({ isOpen, onClose, onExerciseCreated }) {
  const [name, setName] = useState('')
  const [muscle, setMuscle] = useState('Chest')
  const [equipment, setEquipment] = useState('Barbell')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (trimmed.length < 2 || trimmed.length > 60) {
      setError('The exercise name must be 2 to 60 characters.')
      return
    }

    try {
      setLoading(true)
      setError('')
      const { data } = await apiClient.post('/progress/exercises/custom', { name: trimmed, muscle, equipment })
      onExerciseCreated(data.exercise)
      setName('')
      onClose()
    } catch (err) {
      setError(errorMessage(err, 'Could not create that exercise.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Custom Exercise">
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-bold" role="alert">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="custom-exercise-name" className="block text-[11px] font-bold text-ink-500 uppercase tracking-wider mb-2">
            Exercise Name
          </label>
          <input
            id="custom-exercise-name"
            type="text"
            required
            minLength={2}
            maxLength={60}
            placeholder="e.g. Incline Smith Machine Press"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl text-ink-950 text-sm focus:outline-none focus:border-[#0B0B0C] transition-colors"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="custom-exercise-muscle" className="block text-[11px] font-bold text-ink-500 uppercase tracking-wider mb-2">
              Target Muscle
            </label>
            <select
              id="custom-exercise-muscle"
              value={muscle}
              onChange={(e) => setMuscle(e.target.value)}
              className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl text-ink-950 text-sm focus:outline-none focus:border-[#0B0B0C] transition-colors cursor-pointer"
            >
              {MUSCLES.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="custom-exercise-equipment" className="block text-[11px] font-bold text-ink-500 uppercase tracking-wider mb-2">
              Equipment
            </label>
            <select
              id="custom-exercise-equipment"
              value={equipment}
              onChange={(e) => setEquipment(e.target.value)}
              className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl text-ink-950 text-sm focus:outline-none focus:border-[#0B0B0C] transition-colors cursor-pointer"
            >
              {EQUIPMENTS.map((eq) => (
                <option key={eq} value={eq}>{eq}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-4 border-t border-gray-200 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 border border-gray-300 text-ink-950 hover:bg-gray-100 rounded-full text-xs font-bold transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 bg-[#0B0B0C] hover:bg-[#1E2024] text-white rounded-full text-xs font-black transition-all shadow-md cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Creating...' : 'Save Exercise'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

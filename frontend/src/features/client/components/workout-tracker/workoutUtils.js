/**
 * Utility functions for progressive overload and real previous performance tracking
 */

export function getPreviousPerformance(exerciseName, pastWorkouts = []) {
  if (!exerciseName || !pastWorkouts || pastWorkouts.length === 0) return null

  // Sort workouts by date descending
  const sorted = [...pastWorkouts].sort((a, b) => {
    const dateA = new Date(a.date || a.createdAt).getTime()
    const dateB = new Date(b.date || b.createdAt).getTime()
    return dateB - dateA
  })

  for (const w of sorted) {
    const foundEx = (w.exercises || []).find(
      e => e.name?.toLowerCase().trim() === exerciseName?.toLowerCase().trim()
    )

    if (foundEx && foundEx.sets && foundEx.sets.length > 0) {
      // Only consider completed sets or sets with real weight/reps recorded
      const validSets = foundEx.sets.filter(s => s.isCompleted || (Number(s.weight) > 0 && Number(s.reps) > 0))
      if (validSets.length > 0) {
        return {
          workoutId: w._id,
          workoutTitle: w.title,
          date: w.date,
          sets: validSets
        }
      }
    }
  }

  return null
}

export function generateInitialSets(exerciseName, pastWorkouts = []) {
  const prev = getPreviousPerformance(exerciseName, pastWorkouts)

  if (prev && prev.sets.length > 0) {
    return {
      lastDate: prev.date,
      // If user performed this in past, generate matching number of sets, but with weight = 0, reps = 0
      sets: prev.sets.map((s, idx) => ({
        setNumber: idx + 1,
        weight: 0,
        reps: 0,
        isCompleted: false,
        previous: `${s.weight}kg × ${s.reps}`,
        previousWeight: Number(s.weight) || 0,
        previousReps: Number(s.reps) || 0
      }))
    }
  }

  // Brand new exercise: 1 clean initial set with 0 weight, 0 reps (Zero dummy data)
  return {
    lastDate: null,
    sets: [
      {
        setNumber: 1,
        weight: 0,
        reps: 0,
        isCompleted: false,
        previous: '—',
        previousWeight: null,
        previousReps: null
      }
    ]
  }
}

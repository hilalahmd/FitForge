import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { PREDEFINED_EXERCISES as existingExercises } from '../modules/progress/exerciseData.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rawFile = path.join(__dirname, 'raw_exercises.txt')
const targetFile = path.resolve(__dirname, '../modules/progress/exerciseData.js')

const text = fs.readFileSync(rawFile, 'utf-8')
const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('<') && !l.startsWith('-') && !l.startsWith('The current') && !l.startsWith('Active Document') && !l.startsWith('Cursor') && !l.startsWith('Other open') && !l.startsWith('The user'))

let mode = 'popular'
const popularNames = new Set()
const rawList = []

for (let i = 0; i < lines.length; i++) {
  const line = lines[i]
  if (line.toLowerCase() === 'popular exercises') {
    mode = 'popular'
    continue
  }
  if (line.toLowerCase() === 'all exercises') {
    mode = 'all'
    continue
  }
  
  const name = line
  const primaryMuscle = lines[i + 1]
  i++
  if (!name || !primaryMuscle) continue

  if (mode === 'popular') {
    popularNames.add(name)
    rawList.push({ name, primaryMuscle, isPopular: true })
  } else {
    rawList.push({ name, primaryMuscle, isPopular: popularNames.has(name) })
  }
}

// Muscle mapping helper
function mapToCategory(primary) {
  const p = primary.toLowerCase()
  if (p === 'chest') return 'Chest'
  if (['upper back', 'lower back', 'lats', 'traps'].includes(p)) return 'Back'
  if (p === 'shoulders') return 'Shoulders'
  if (['biceps', 'triceps', 'forearms'].includes(p)) return 'Arms'
  if (['quadriceps', 'hamstrings', 'glutes', 'calves', 'abductors', 'adductors'].includes(p)) return 'Legs'
  if (p === 'abdominals') return 'Core'
  if (p === 'cardio') return 'Cardio'
  if (p === 'full body') return 'Full Body'
  return 'Other'
}

// Equipment mapping helper
function detectEquipment(name) {
  const n = name.toLowerCase()
  if (n.includes('barbell') || n.includes('ez bar')) return 'Barbell'
  if (n.includes('dumbbell')) return 'Dumbbell'
  if (n.includes('cable')) return 'Cable'
  if (n.includes('smith') || n.includes('machine') || n.includes('pec deck') || n.includes('elliptical') || n.includes('treadmill') || n.includes('bike') || n.includes('ski erg') || n.includes('rowing machine') || n.includes('stair machine')) return 'Machine'
  if (n.includes('kettlebell')) return 'Kettlebell'
  if (n.includes('band')) return 'Other'
  if (n.includes('sandbag') || n.includes('suspension')) return 'Other'
  if (
    n.includes('push up') || n.includes('pull up') || n.includes('chin up') || 
    n.includes('dip') || n.includes('crunch') || n.includes('plank') || 
    n.includes('sit up') || n.includes('l-sit') || n.includes('burpee') || 
    n.includes('jumping') || n.includes('bodyweight') || n.includes('handstand') ||
    n.includes('crawl') || n.includes('running') || n.includes('walking') || n.includes('sprints')
  ) {
    return 'Bodyweight'
  }
  return 'Bodyweight'
}

// Slug generator
function toSlug(name) {
  return name
    .toLowerCase()
    .replace(/[()]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// Map existing exercises by normalized name
const existingMap = new Map()
for (const ex of existingExercises) {
  const norm = ex.name.toLowerCase().replace(/[^a-z0-9]/g, '')
  existingMap.set(norm, ex)
}

// Deduplicate and process rawList
const uniqueExercises = new Map()
const popularOrder = []

for (const item of rawList) {
  const { name, primaryMuscle, isPopular } = item
  const norm = name.toLowerCase().replace(/[^a-z0-9]/g, '')

  if (uniqueExercises.has(norm)) {
    if (isPopular) {
      uniqueExercises.get(norm).isPopular = true
    }
    continue
  }

  // Check if we already have an existing exercise with video/instructions
  const existing = existingMap.get(norm)
  const category = mapToCategory(primaryMuscle)
  const equipment = existing?.equipment || detectEquipment(name)
  const id = existing?.id || toSlug(name)

  const exerciseObj = {
    id,
    name,
    muscle: category,
    primaryMuscle,
    secondaryMuscles: existing?.secondaryMuscles || '',
    equipment,
    isPopular: Boolean(isPopular),
    instructions: existing?.instructions || [
      `Position yourself safely for ${name} using proper form and core engagement.`,
      `Perform the repetition with full control through the eccentric and concentric range of motion.`,
      `Avoid momentum and breathe out on exertion.`
    ]
  }

  if (existing?.videoUrl) {
    exerciseObj.videoUrl = existing.videoUrl
  }
  if (existing?.thumbnailUrl) {
    exerciseObj.thumbnailUrl = existing.thumbnailUrl
  }

  uniqueExercises.set(norm, exerciseObj)
  if (isPopular) {
    popularOrder.push(norm)
  }
}

// Split into Popular first, then remaining sorted alphabetically
const popularList = []
const otherList = []

for (const norm of popularOrder) {
  if (uniqueExercises.has(norm)) {
    popularList.push(uniqueExercises.get(norm))
    uniqueExercises.delete(norm)
  }
}

for (const ex of uniqueExercises.values()) {
  otherList.push(ex)
}

// Sort non-popular alphabetically
otherList.sort((a, b) => a.name.localeCompare(b.name))

const finalExercises = [...popularList, ...otherList]

console.log(`\n✅ Generated total of ${finalExercises.length} exercises!`)
console.log(`⭐ Popular exercises: ${popularList.length}`)
console.log(`📚 Other exercises: ${otherList.length}`)

// Generate JS file content
const fileHeader = `/**
 * Complete FitForge Predefined Exercise Catalog
 * Generated with Popular & Complete Movement Database
 * Total Exercises: ${finalExercises.length}
 */

export const PREDEFINED_EXERCISES = `

const fileContent = fileHeader + JSON.stringify(finalExercises, null, 2) + ';\n'

fs.writeFileSync(targetFile, fileContent, 'utf-8')
console.log(`📁 Successfully written to: ${targetFile}`)


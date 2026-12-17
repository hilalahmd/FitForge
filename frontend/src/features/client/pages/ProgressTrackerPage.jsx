import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { ArrowDownRight, TrendingUp, Scale, Percent, Info, Plus, Upload, Dumbbell } from 'lucide-react'
import { motion, useScroll, useTransform, AnimatePresence, useInView } from 'framer-motion'
import Button from '../../../shared/components/Button'
import Modal from '../../../shared/components/Modal'
import Toast from '../../../shared/components/Toast'
import API from '../../../shared/utils/api'
import HevyWorkoutSection from '../components/workout-tracker/HevyWorkoutSection'

// ─── Reusable Scroll Reveal Wrapper ──────────────────────────────────────
function ScrollReveal({ children, delay = 0, className = "" }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// ─── Animated stat counter ─────────────────────────────────────────────
function AnimatedStat({ target, duration = 1200, delay = 0, decimals = 0 }) {
  const [current, setCurrent] = useState(0)
  const rafRef = useRef(null)
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, amount: 0.5 })
  
  useEffect(() => {
    if (!isInView) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) {
      setCurrent(target)
      return
    }

    const t = setTimeout(() => {
      if (target === 0) { setCurrent(0); return }
      const start = performance.now()
      const tick = (now) => {
        const progress = Math.min((now - start) / duration, 1)
        const eased = 1 - Math.pow(1 - progress, 3)
        setCurrent(target * eased)
        if (progress < 1) rafRef.current = requestAnimationFrame(tick)
      }
      rafRef.current = requestAnimationFrame(tick)
    }, delay)
    return () => { clearTimeout(t); cancelAnimationFrame(rafRef.current) }
  }, [target, duration, delay, isInView])
  
  return <span ref={ref}>{current.toFixed(decimals)}</span>
}

// ─── Mini SVG Line Chart (Scroll Scrubbed & Morphing) ──────────────────────
function LineChartSVG({ data, color = '#0B0B0C', height = 120 }) {
  const containerRef = useRef(null)
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 85%", "end 45%"]
  })
  
  const pathRef = useRef(null)
  const [pathLength, setPathLength] = useState(2000)

  useEffect(() => {
    if (pathRef.current) {
      setPathLength(pathRef.current.getTotalLength())
    }
  }, [data])

  // Map scroll progress to path drawing
  const strokeDashoffset = useTransform(scrollYProgress, [0, 1], [pathLength, 0])
  const opacityFill = useTransform(scrollYProgress, [0, 1], [0, 1])

  if (!data || data.length === 0) return null
  const values = data.map(d => Number(d.value) || 0)
  const max = Math.max(...values, 0)
  const min = Math.min(...values, max)
  const range = max - min || 1
  const w = 100
  const pad = 4

  const points = data.map((d, i) => {
    const val = Number(d.value) || 0
    const x = data.length > 1 ? pad + (i / (data.length - 1)) * (w - pad * 2) : w / 2
    const y = pad + (range > 0 ? (1 - (val - min) / range) * (height - pad * 2) : (height - pad * 2) / 2)
    return { x, y }
  })

  const polylineStr = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x},${p.y}`).join(' ')
  const areaPointsStr = `${polylineStr} L ${w - pad},${height - pad} L ${pad},${height - pad} Z`

  return (
    <div ref={containerRef} className="w-full h-full relative">
      <svg viewBox={`0 0 ${w} ${height}`} className="w-full h-full overflow-visible" preserveAspectRatio="none">
        <defs>
          <linearGradient id={`grad-line`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.3" />
            <stop offset="100%" stopColor={color} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        
        {/* Area */}
        <motion.path 
          animate={{ d: areaPointsStr }}
          transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
          fill="url(#grad-line)" 
          style={{ opacity: opacityFill }}
        />
        
        {/* Path Line */}
        <motion.path 
          ref={pathRef}
          animate={{ d: polylineStr }}
          transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
          fill="none" 
          stroke={color} 
          strokeWidth="2.5" 
          strokeLinecap="round" 
          strokeLinejoin="round"
          strokeDasharray={pathLength}
          style={{ strokeDashoffset }}
        />
        
        {/* Points */}
        {points.map((p, i) => (
          <ChartPoint 
            key={i} 
            p={p} 
            color={color} 
          />
        ))}
      </svg>
    </div>
  )
}

function ChartPoint({ p, color }) {
  return (
    <motion.circle 
      cx={p.x}
      cy={p.y}
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
      r="3.5" 
      fill={color} 
      stroke="#0A0A0B" 
      strokeWidth="2" 
    />
  )
}

// ─── Mini SVG Bar Chart (Scroll Scrubbed & Morphing) ───────────────────────
function BarChartSVG({ data, color = '#0B0B0C', height = 120 }) {
  const containerRef = useRef(null)
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 90%", "end 50%"]
  })

  if (data.length === 0) return null
  const max = Math.max(...data.map(d => d.value)) || 1
  const gap = 4
  const totalGap = gap * (data.length + 1)
  const barW = (100 - totalGap) / data.length

  return (
    <div ref={containerRef} className="w-full h-full relative">
      <svg viewBox={`0 0 100 ${height}`} className="w-full h-full overflow-visible" preserveAspectRatio="none">
        <defs>
          <linearGradient id="bargrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.9" />
            <stop offset="100%" stopColor={color} stopOpacity="0.3" />
          </linearGradient>
        </defs>
        {data.map((d, i) => {
          const x = gap + i * (barW + gap)
          const targetBarH = (d.value / max) * (height - 12)
          
          const start = i * (0.6 / data.length)
          const end = start + 0.4
          
          return (
            <Bar 
              key={d.date} 
              x={x} 
              targetBarH={targetBarH} 
              height={height} 
              barW={barW} 
              scrollYProgress={scrollYProgress} 
              start={start} 
              end={end} 
            />
          )
        })}
      </svg>
    </div>
  )
}

function Bar({ x, targetBarH, height, barW, scrollYProgress, start, end }) {
  // Tie scale to scroll progression for that specific bar (staggered)
  const scrollScale = useTransform(scrollYProgress, [start, end], [0, 1])
  
  return (
    <motion.rect
      x={x}
      width={barW}
      rx="3"
      fill="url(#bargrad)"
      // Animate morphs layout smoothly on data change (dropdown swap)
      initial={{ height: targetBarH, y: height - targetBarH - 4 }}
      animate={{ height: targetBarH, y: height - targetBarH - 4 }}
      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
      style={{ scaleY: scrollScale, originY: 1 }}
    />
  )
}

const GLASS = 'bg-white/75 backdrop-blur-md border border-white/50 shadow-sm rounded-[24px] hover:border-white transition-colors'

export default function ProgressTrackerPage() {
  const [strengthExercise, setStrengthExercise] = useState('Bench Press')
  const [modalOpen, setModalOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState(null)
  const [hasLoggedData, setHasLoggedData] = useState(false)

  // ─── Scroll Hook for Parallax ───
  const { scrollY } = useScroll()
  const yParallax = useTransform(scrollY, [0, 1000], [0, 50])

  // ─── States (Pure real data from DB, zero dummy numbers for new users) ───
  const [currentWeight, setCurrentWeight] = useState(0)
  const [goalWeight, setGoalWeight] = useState(0)
  const [bodyFat, setBodyFat] = useState(0)
  const [bmi, setBmi] = useState(0)

  const [weightHistory, setWeightHistory] = useState([])
  const [exerciseData, setExerciseData] = useState({ 'Bench Press': [], 'Squat': [], 'Deadlift': [] })

  const [measurements, setMeasurements] = useState([
    { label: 'Chest',    value: 0, unit: 'cm', prev: null, down: null },
    { label: 'Waist',    value: 0, unit: 'cm', prev: null, down: null },
    { label: 'Hips',     value: 0, unit: 'cm', prev: null, down: null },
    { label: 'Thigh',    value: 0, unit: 'cm', prev: null, down: null },
    { label: 'Arm',      value: 0, unit: 'cm', prev: null, down: null },
    { label: 'Neck',     value: 0, unit: 'cm', prev: null, down: null },
  ])

  const [activeTab, setActiveTab] = useState('workouts')

  // ─── Daily Progress Photos State ───
  const [photos, setPhotos] = useState([])
  const [compA, setCompA] = useState(1)
  const [compB, setCompB] = useState(3)

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const url = URL.createObjectURL(file)
    const newPhoto = {
      id: Date.now(),
      date: new Date().toLocaleDateString([], { month: 'short', day: '2-digit', year: 'numeric' }),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      url,
      tag: 'Front'
    }

    setPhotos(prev => [newPhoto, ...prev])
    setCompA(newPhoto.id)
    setToastMessage("Progress photo uploaded successfully!")
  }

  const handleDeletePhoto = (id) => {
    setPhotos(prev => prev.filter(p => p.id !== id))
    setToastMessage("Photo removed successfully.")
  }

  // ─── Form Inputs State ───
  const [formDate, setFormDate] = useState(new Date().toISOString().split('T')[0])
  const [formWeight, setFormWeight] = useState('')
  const [formBodyFat, setFormBodyFat] = useState('')
  const [formMeasurements, setFormMeasurements] = useState({
    Chest: '',
    Waist: '',
    Hips: '',
    Thigh: '',
    Arm: '',
    Neck: ''
  })

  // Dynamic strength logs
  const [formExWeight, setFormExWeight] = useState('')
  const [formExReps, setFormExReps] = useState('')
  const [formExSets, setFormExSets] = useState('')

  const handleSave = async (e) => {
    e.preventDefault()

    const weightVal = formWeight !== '' ? Number(formWeight) : undefined
    const bodyFatVal = formBodyFat !== '' ? Number(formBodyFat) : undefined

    const exW = Number(formExWeight)
    const exR = Number(formExReps)
    const exS = Number(formExSets)
    const hasStrength = exW > 0 && exR > 0 && exS > 0
    const est1RM = hasStrength 
      ? (exR === 1 ? exW : exR <= 10 ? Math.round(exW * (1 + exR / 30)) : Math.round((100 * exW) / (48.8 + 53.8 * Math.exp(-0.075 * exR))))
      : undefined
    const totalVolume = hasStrength ? Math.round(exW * exR * exS) : undefined

    try {
      const payload = {
        date: formDate,
        ...(weightVal !== undefined && { weight: weightVal }),
        ...(bodyFatVal !== undefined && { bodyFat: bodyFatVal }),
        measurements: {
          chest: Number(formMeasurements.Chest) || undefined,
          waist: Number(formMeasurements.Waist) || undefined,
          hips: Number(formMeasurements.Hips) || undefined,
          thigh: Number(formMeasurements.Thigh) || undefined,
          arm: Number(formMeasurements.Arm) || undefined,
          neck: Number(formMeasurements.Neck) || undefined
        },
        ...(hasStrength && {
          strengthLog: {
            exercise: strengthExercise,
            weight: exW,
            reps: exR,
            sets: exS,
            estimated1RM: est1RM,
            volume: totalVolume
          }
        })
      }
      
      const res = await fetch(`${API}/progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'include'
      })
      const data = await res.json()
      
      if(data.success) {
        setModalOpen(false)
        setToastMessage("Daily check-in logs saved successfully!")
        await fetchProgress()
      } else {
        setToastMessage(data.message || "Failed to save progress")
      }
    } catch (err) {
      console.error(err)
      setToastMessage("Failed to save progress")
    }
  }

  // ─── Fetch Progress History from Backend (Pure DB Data) ───
  const fetchProgress = useCallback(async () => {
    try {
      const res = await fetch(`${API}/progress`, { credentials: 'include' })
      const data = await res.json()
      if (data.success) {
        const history = Array.isArray(data.history) ? data.history : []
        const userMetrics = data.userMetrics || {}
        const userMeasurements = data.userMeasurements || {}
        const workouts = Array.isArray(data.workouts) ? data.workouts : []
        
        // 1. Weight History
        const parsedWeight = history
          .filter(h => h.weight && Number(h.weight) > 0)
          .map(h => {
            const dateObj = new Date(h.date)
            return {
              label: dateObj.toLocaleDateString([], { month: 'short', day: 'numeric' }),
              date: h.date,
              value: Number(h.weight)
            }
          })

        if (parsedWeight.length === 0 && Array.isArray(data.userWeightHistory)) {
          data.userWeightHistory.forEach(w => {
            if (w.weight && Number(w.weight) > 0) {
              const dateObj = new Date(w.date || Date.now())
              parsedWeight.push({
                label: dateObj.toLocaleDateString([], { month: 'short', day: 'numeric' }),
                date: w.date ? new Date(w.date).toISOString().split('T')[0] : '',
                value: Number(w.weight)
              })
            }
          })
        }

        setWeightHistory(parsedWeight)

        // Current Weight: from latest log, or user profile registered weight, or 0
        let latestWeight = 0
        if (parsedWeight.length > 0) {
          latestWeight = parsedWeight[parsedWeight.length - 1].value
        } else if (userMetrics.weight && Number(userMetrics.weight) > 0) {
          latestWeight = Number(userMetrics.weight)
        }
        setCurrentWeight(latestWeight)

        // Goal Weight
        if (userMetrics.goalWeight && Number(userMetrics.goalWeight) > 0) {
          setGoalWeight(Number(userMetrics.goalWeight))
        } else {
          setGoalWeight(0)
        }

        // Height & BMI
        if (latestWeight > 0 && userMetrics.height && Number(userMetrics.height) > 0) {
          const hM = Number(userMetrics.height) / 100
          setBmi(Number((latestWeight / (hM * hM)).toFixed(1)))
        } else {
          setBmi(0)
        }

        // Body Fat %
        const latestWithBf = [...history].reverse().find(h => h.bodyFat && Number(h.bodyFat) > 0)
        if (latestWithBf) {
          setBodyFat(Number(latestWithBf.bodyFat))
        } else {
          setBodyFat(0)
        }

        // 2. Strength Logs from history + workouts
        const parsedExercise = { 'Bench Press': [], 'Squat': [], 'Deadlift': [] }
        
        history.forEach(h => {
          if (h.strengthLogs) {
            h.strengthLogs.forEach(log => {
              const dateObj = new Date(h.date)
              const exName = log.exercise
              if (!parsedExercise[exName]) parsedExercise[exName] = []
              parsedExercise[exName].push({
                label: dateObj.toLocaleDateString([], { month: 'short', day: 'numeric' }),
                date: h.date,
                weight: log.weight,
                reps: log.reps,
                sets: log.sets,
                value: log.estimated1RM || log.weight,
                max1RM: `${log.estimated1RM || log.weight} kg`,
                vol: `${(log.volume || 0).toLocaleString()} kg`
              })
            })
          }
        })

        // Also merge from WorkoutLog
        workouts.forEach(w => {
          const dateObj = new Date(w.date || w.createdAt)
          const dateStr = dateObj.toLocaleDateString([], { month: 'short', day: 'numeric' })
          const dateIso = w.date || new Date(w.createdAt).toISOString().split('T')[0]
          
          ;(w.exercises || []).forEach(ex => {
            const exName = ex.name
            let matchedCategory = null
            if (/bench press/i.test(exName)) matchedCategory = 'Bench Press'
            else if (/squat/i.test(exName)) matchedCategory = 'Squat'
            else if (/deadlift/i.test(exName)) matchedCategory = 'Deadlift'

            if (matchedCategory) {
              const completedSets = (ex.sets || []).filter(s => s.isCompleted || Number(s.weight) > 0)
              if (completedSets.length > 0) {
                const maxSet = completedSets.reduce((prev, curr) => (Number(curr.weight) > Number(prev.weight) ? curr : prev), completedSets[0])
                const maxWeight = Number(maxSet.weight) || 0
                const reps = Number(maxSet.reps) || 0
                const est1RM = reps === 1 
                  ? maxWeight 
                  : (reps > 1 && reps <= 10) 
                    ? Math.round(maxWeight * (1 + reps / 30)) 
                    : reps > 10 
                      ? Math.round((100 * maxWeight) / (48.8 + 53.8 * Math.exp(-0.075 * reps))) 
                      : maxWeight
                const vol = completedSets.reduce((acc, s) => acc + ((Number(s.weight) || 0) * (Number(s.reps) || 0)), 0)

                const already = parsedExercise[matchedCategory].find(p => p.date === dateIso)
                if (!already && maxWeight > 0) {
                  parsedExercise[matchedCategory].push({
                    label: dateStr,
                    date: dateIso,
                    weight: maxWeight,
                    reps,
                    sets: completedSets.length,
                    value: est1RM,
                    max1RM: `${est1RM} kg`,
                    vol: `${vol.toLocaleString()} kg`
                  })
                }
              }
            }
          })
        })

        // Sort parsed exercises by date
        Object.keys(parsedExercise).forEach(k => {
          parsedExercise[k].sort((a, b) => new Date(a.date) - new Date(b.date))
        })
        setExerciseData(parsedExercise)

        // 3. Body Measurements
        const latestWithMeasurements = [...history].reverse().find(h => h.measurements && Object.values(h.measurements).some(v => Number(v) > 0))
        if (latestWithMeasurements && latestWithMeasurements.measurements) {
          const m = latestWithMeasurements.measurements
          setMeasurements([
            { label: 'Chest', value: Number(m.chest) || 0, unit: 'cm', prev: null, down: null },
            { label: 'Waist', value: Number(m.waist) || 0, unit: 'cm', prev: null, down: null },
            { label: 'Hips',  value: Number(m.hips) || 0, unit: 'cm', prev: null, down: null },
            { label: 'Thigh', value: Number(m.thigh) || 0, unit: 'cm', prev: null, down: null },
            { label: 'Arm',   value: Number(m.arm) || 0, unit: 'cm', prev: null, down: null },
            { label: 'Neck',  value: Number(m.neck) || 0, unit: 'cm', prev: null, down: null },
          ])
        } else if (userMeasurements && Object.keys(userMeasurements).length > 0) {
          setMeasurements([
            { label: 'Chest', value: Number(userMeasurements.chest) || 0, unit: 'cm', prev: null, down: null },
            { label: 'Waist', value: Number(userMeasurements.waist) || 0, unit: 'cm', prev: null, down: null },
            { label: 'Hips',  value: Number(userMeasurements.hip) || 0, unit: 'cm', prev: null, down: null },
            { label: 'Thigh', value: Number(userMeasurements.thigh) || 0, unit: 'cm', prev: null, down: null },
            { label: 'Arm',   value: Number(userMeasurements.arm) || 0, unit: 'cm', prev: null, down: null },
            { label: 'Neck',  value: Number(userMeasurements.neck) || 0, unit: 'cm', prev: null, down: null },
          ])
        } else {
          setMeasurements([
            { label: 'Chest', value: 0, unit: 'cm', prev: null, down: null },
            { label: 'Waist', value: 0, unit: 'cm', prev: null, down: null },
            { label: 'Hips',  value: 0, unit: 'cm', prev: null, down: null },
            { label: 'Thigh', value: 0, unit: 'cm', prev: null, down: null },
            { label: 'Arm',   value: 0, unit: 'cm', prev: null, down: null },
            { label: 'Neck',  value: 0, unit: 'cm', prev: null, down: null },
          ])
        }

        setHasLoggedData(history.length > 0 || parsedWeight.length > 0)
      }
    } catch (err) {
      console.error("Progress fetch error:", err)
    }
  }, [])

  useEffect(() => {
    fetchProgress()
  }, [fetchProgress])

  const getProgressiveOverloadAlert = (exercise) => {
    const list = exerciseData[exercise] || []
    if (list.length < 2) return null

    const last = list[list.length - 1]
    const prev = list[list.length - 2]

    if (last.weight === prev.weight) {
      const nextWeight = last.weight + 2.5
      return {
        type: 'warning',
        text: `💡 Progressive Overload Target: You used ${last.weight} kg for ${exercise} in consecutive sessions. Try increasing by 2.5 kg next session to force adaptation!`
      }
    }

    if (last.weight > prev.weight) {
      const diff = (last.weight - prev.weight).toFixed(1)
      return {
        type: 'success',
        text: `💪 Strength Increase Detected! You successfully increased your ${exercise} weight from ${prev.weight} kg to ${last.weight} kg (+${diff} kg)! Keep up the overload.`
      }
    }

    return null
  }

  const strengthData = exerciseData[strengthExercise] || []

  return (
    <div className="font-editorial text-ink-950 max-w-7xl mx-auto space-y-8 relative z-10 pt-4 md:pt-6 pb-20" aria-live="polite">
      
      {/* Spotlight Animations */}
      <style>{`
        @keyframes spotlightPulseWarning {
          0% { box-shadow: 0 0 0 rgba(196,241,53,0); background: rgba(196,241,53,0.02); border-color: rgba(11,11,12,0.04); }
          50% { box-shadow: 0 0 30px rgba(11,11,12,0.1); background: rgba(196,241,53,0.12); border-color: rgba(11,11,12,0.1); }
          100% { box-shadow: 0 4px 16px rgba(11,11,12,0.04); background: rgba(11,11,12,0.04); border-color: rgba(196,241,53,0.2); }
        }
        @keyframes spotlightPulseSuccess {
          0% { box-shadow: 0 0 0 rgba(34,197,94,0); background: rgba(34,197,94,0.02); border-color: rgba(34,197,94,0.05); }
          50% { box-shadow: 0 0 30px rgba(34,197,94,0.3); background: rgba(34,197,94,0.12); border-color: rgba(34,197,94,0.3); }
          100% { box-shadow: 0 4px 16px rgba(34,197,94,0.05); background: rgba(34,197,94,0.05); border-color: rgba(34,197,94,0.2); }
        }
        .spotlight-warning {
          animation: spotlightPulseWarning 1.5s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .spotlight-success {
          animation: spotlightPulseSuccess 1.5s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      {/* Clean Monochrome Ambient Backdrop */}
      <motion.div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" style={{ y: yParallax }}>
        <div className="absolute top-[-10%] left-1/2 -translate-x-1/2 w-[800px] h-[500px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(0,0,0,0.02) 0%, transparent 70%)' }} />
      </motion.div>

      {/* Header */}
      <ScrollReveal>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 relative z-10">
          <div>
            <h1 className="text-3xl md:text-[34px] font-black text-ink-950 font-['Syne'] tracking-tight">Progress Tracker</h1>
            <p className="text-ink-500 mt-1 font-medium text-[15px]">Visualize your transformation.</p>
          </div>
          {activeTab === 'metrics' && (
            <Button
              onClick={() => {
                setFormWeight(currentWeight)
                setFormBodyFat(bodyFat)
                setFormDate(new Date().toISOString().split('T')[0])
                setFormMeasurements(measurements.reduce((acc, m) => ({ ...acc, [m.label]: m.value }), {}))
                setModalOpen(true)
              }}
              variant="primary"
              size="md"
              className="shadow-[0_4px_16px_rgba(11,11,12,0.18)] hover:shadow-[0_8px_24px_rgba(11,11,12,0.28)]"
            >
              <Plus size={16} className="mr-1.5" strokeWidth={2.5} /> Log Today's Metrics
            </Button>
          )}
          {activeTab === 'gallery' && (
            <div>
              <input 
                type="file" 
                id="header-photo-upload" 
                accept="image/*"
                className="hidden" 
                onChange={handlePhotoUpload} 
              />
              <label 
                htmlFor="header-photo-upload"
                className="inline-flex items-center justify-center font-['Inter_Tight'] font-bold uppercase tracking-[0.12em] transition-all duration-200 cursor-pointer rounded-full select-none bg-[#0B0B0C] text-white hover:bg-[#2A2D31] active:scale-[0.98] text-[12px] px-6 py-3 min-h-[48px] shadow-[0_4px_16px_rgba(11,11,12,0.18)] hover:shadow-[0_8px_24px_rgba(11,11,12,0.28)]"
              >
                <Plus size={16} className="mr-1.5" strokeWidth={2.5} /> Upload Check-in Photo
              </label>
            </div>
          )}
        </div>
      </ScrollReveal>

      {/* Demo data notice */}
      {false && (
        <ScrollReveal delay={0.1}>
          <div className="flex items-start gap-3 px-5 py-4 bg-[rgba(255,255,255,0.7)] border border-[rgba(11,11,12,0.1)] rounded-[16px] text-[13px] shadow-[0_4px_16px_rgba(11,11,12,0.04)] relative z-10">
            <Info size={18} className="text-[#0B0B0C] shrink-0 mt-0.5" />
            <p className="text-[#0B0B0C]/90 font-medium">
              <span className="font-bold text-[#0B0B0C]">Sample data shown.</span> These are demo values — tap{' '}
              <button
                onClick={() => { setFormWeight(currentWeight); setFormBodyFat(bodyFat); setFormDate(new Date().toISOString().split('T')[0]); setFormMeasurements(measurements.reduce((acc, m) => ({ ...acc, [m.label]: m.value }), {})); setModalOpen(true) }}
                className="underline font-bold text-[#0B0B0C] hover:text-[#1E2024] transition-colors"
              >
                Log Today's Metrics
              </button>{' '}
              to replace them with your real data.
            </p>
          </div>
        </ScrollReveal>
      )}

      {/* Tab Bar */}
      <ScrollReveal delay={0.2}>
        <div className="border-b border-gray-200 flex relative mb-6 z-10 gap-3 sm:gap-6 overflow-x-auto">
          {[
            { id: 'workouts', label: 'Workout Logger' },
            { id: 'metrics', label: 'Body Metrics' },
            { id: 'gallery', label: 'Transformation Gallery' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`pb-4 text-[13px] sm:text-[14px] tracking-wide font-black capitalize transition-all duration-300 focus:outline-none relative cursor-pointer shrink-0 ${
                activeTab === tab.id ? 'text-ink-950' : 'text-ink-500 hover:text-gray-900'
              }`}
            >
              {tab.label}
              {activeTab === tab.id && (
                <motion.div
                  layoutId="activeTabIndicator"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0B0B0C] shadow-[0_0_12px_rgba(11,11,12,0.2)]"
                />
              )}
            </button>
          ))}
        </div>
      </ScrollReveal>

      {/* Content Area (Crossfade logic) */}
      <div className="relative z-10">
        <AnimatePresence mode="wait">
          
          {/* ─── WORKOUTS TAB (HEVY LOGGER) ─── */}
          {activeTab === 'workouts' && (
            <motion.div
              key="workouts"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
            >
              <HevyWorkoutSection onWorkoutSaved={fetchProgress} />
            </motion.div>
          )}

          {/* ─── METRICS TAB ─── */}
          {activeTab === 'metrics' && (
            <motion.div
              key="metrics"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.4, ease: "easeInOut" }}
            >
              <div className="space-y-8">
                
                {/* Stats Summary cards */}
                <ScrollReveal>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                    {[
                      { 
                        label: 'Current Weight', 
                        value: currentWeight, 
                        decimals: 1, 
                        unit: 'kg', 
                        delta: weightHistory.length > 1 
                          ? `${(currentWeight - weightHistory[0].value).toFixed(1)}kg this month` 
                          : currentWeight > 0 ? 'Starting weight recorded' : 'No logs yet', 
                        icon: Scale, 
                        up: weightHistory.length > 1 ? (currentWeight < weightHistory[0].value ? false : currentWeight > weightHistory[0].value ? true : null) : null
                      },
                      { 
                        label: 'Goal Weight',    
                        value: goalWeight, 
                        decimals: 1, 
                        unit: 'kg', 
                        delta: goalWeight > 0 ? `${Math.abs(currentWeight - goalWeight).toFixed(1)}kg remaining` : 'Set target in profile',   
                        icon: TrendingUp, 
                        up: null 
                      },
                      { 
                        label: 'Body Fat %',     
                        value: bodyFat, 
                        decimals: 1, 
                        unit: '%',  
                        delta: bodyFat > 0 ? `${bodyFat.toFixed(1)}% recorded` : 'No measurement yet',  
                        icon: Percent, 
                        up: null 
                      },
                      { 
                        label: 'BMI',            
                        value: Number(bmi), 
                        decimals: 1, 
                        unit: '',   
                        delta: bmi > 0 
                          ? (bmi < 18.5 ? 'Underweight' : bmi <= 24.9 ? 'Normal Range' : bmi <= 29.9 ? 'Overweight' : 'Obese')
                          : 'Awaiting height/weight',       
                        icon: Scale, 
                        up: null 
                      },
                    ].map((s, i) => {
                      const Icon = s.icon
                      return (
                        <div key={i} className={`${GLASS} p-5 sm:p-6 relative overflow-hidden group`}>
                          <div className="absolute -top-10 -right-10 w-32 h-32 bg-[#0B0B0C]/10 rounded-full blur-2xl pointer-events-none" />
                          
                          <div className="flex items-center justify-between mb-4 relative z-10">
                            <p className="text-[11px] font-bold text-ink-500 uppercase tracking-widest">{s.label}</p>
                            <div className="w-8 h-8 rounded-full bg-[rgba(11,11,12,0.06)] border border-[rgba(11,11,12,0.12)] flex items-center justify-center">
                              <Icon size={14} className="text-[#0B0B0C]" />
                            </div>
                          </div>
                          
                          <p className="text-3xl sm:text-[34px] font-black text-ink-950 mb-1.5 font-['Syne'] leading-none relative z-10">
                            <AnimatedStat target={s.value} decimals={s.decimals} duration={1200} delay={i * 80} /> <span className="text-sm font-bold text-ink-500">{s.unit}</span>
                          </p>
                          
                          {/* Trend indicator fades in after numbers count up */}
                          <motion.p 
                            initial={{ opacity: 0 }}
                            whileInView={{ opacity: 1 }}
                            viewport={{ once: true, amount: 0.5 }}
                            transition={{ delay: 0.8 + (i * 0.08), duration: 0.5 }}
                            className={`text-[11px] font-bold flex items-center gap-1 relative z-10 ${s.up === false ? 'text-[#0B0B0C]' : s.up === true ? 'text-red-500' : 'text-ink-500'}`}
                          >
                            {s.up === false && <ArrowDownRight size={14} strokeWidth={3} className="rotate-90" />}
                            {s.delta}
                          </motion.p>
                        </div>
                      )
                    })}
                  </div>
                </ScrollReveal>

                {/* Charts Row */}
                <div className="grid lg:grid-cols-2 gap-8">
                  
                  {/* Weight Progress */}
                  <ScrollReveal delay={0.1}>
                    <div className={`${GLASS} p-6 sm:p-8 h-full flex flex-col`}>
                      <div className="flex items-center justify-between mb-6">
                        <h2 className="text-xl font-bold text-ink-950 font-['Syne']">Weight Progress</h2>
                        <button
                          type="button"
                          onClick={() => setModalOpen(true)}
                          className="px-3 py-1.5 bg-[#0B0B0C] hover:bg-black text-white rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1 cursor-pointer shadow-2xs"
                        >
                          <Plus size={12} /> Log Weight
                        </button>
                      </div>

                      {weightHistory.length === 0 ? (
                        <div className="py-14 text-center space-y-3 bg-white/40 rounded-2xl border border-dashed border-gray-200 p-6 my-auto">
                          <div className="w-10 h-10 rounded-full bg-black/5 flex items-center justify-center mx-auto text-ink-400">
                            <Scale size={18} />
                          </div>
                          <h4 className="text-sm font-bold text-ink-950 font-['Syne']">No Weight Logs Yet</h4>
                          <p className="text-xs text-ink-500 max-w-xs mx-auto">
                            Track your real weight progression over time by adding your first weigh-in.
                          </p>
                          <button
                            type="button"
                            onClick={() => setModalOpen(true)}
                            className="px-4 py-2 bg-[#0B0B0C] text-white rounded-xl text-xs font-bold hover:bg-black/80 transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                          >
                            <Plus size={13} /> Add First Weigh-in
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="mb-6 px-1 flex-1">
                            <div className="flex gap-3 items-end h-40">
                              <div className="flex flex-col justify-between h-full pb-1 text-[10px] font-bold text-ink-500 text-right w-10 shrink-0">
                                <span>{(Math.max(...weightHistory.map(d => d.value)) + 0.5).toFixed(1)}</span>
                                <span>{((Math.max(...weightHistory.map(d => d.value)) + Math.min(...weightHistory.map(d => d.value))) / 2).toFixed(1)}</span>
                                <span>{(Math.min(...weightHistory.map(d => d.value)) - 0.5).toFixed(1)}</span>
                              </div>
                              <div className="flex-1 relative h-full">
                                {[0, 50, 100].map(p => (
                                  <div key={p} className="absolute w-full border-t border-gray-200/50" style={{ top: `${p}%` }} />
                                ))}
                                <LineChartSVG data={weightHistory} color="#0B0B0C" height={140} />
                              </div>
                            </div>
                            <div className="flex justify-between pl-[52px] mt-2">
                              {weightHistory.map((d, index) => (
                                <span key={index} className="text-[10px] font-bold text-ink-500">{d.label}</span>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-2 border-t border-gray-200 pt-4 mt-auto">
                            <div className="flex justify-between text-[10px] font-bold text-ink-500 uppercase tracking-widest pb-2 px-2">
                              <span>Date</span><span>Weight</span><span>Change</span>
                            </div>
                            <div className="max-h-48 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent space-y-2">
                              {[...weightHistory].reverse().map((row, i) => {
                                const prevVal = weightHistory[weightHistory.length - 1 - i - 1]?.value
                                const diff = prevVal ? row.value - prevVal : 0
                                return (
                                  <div key={row.date || i} 
                                    className="flex justify-between text-xs font-bold py-3 border-t border-gray-100 px-2 items-center hover:bg-black/5 transition-colors rounded-lg">
                                    <span className="text-ink-500">{row.label}</span>
                                    <span className="text-ink-950">{row.value.toFixed(1)} kg</span>
                                    <span className={diff < 0 ? 'text-[#0B0B0C]' : diff > 0 ? 'text-red-500' : 'text-ink-500'}>
                                      {diff < 0 ? `−${Math.abs(diff).toFixed(1)} kg` : diff > 0 ? `+${diff.toFixed(1)} kg` : '—'}
                                    </span>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </ScrollReveal>

                  {/* Strength Progress */}
                  <ScrollReveal delay={0.2}>
                    <div className={`${GLASS} p-6 sm:p-8 h-full flex flex-col`}>
                      <div className="flex justify-between items-center mb-6">
                        <h2 className="text-xl font-bold text-ink-950 font-['Syne']">Strength Progress</h2>
                        <div className="relative">
                          <select
                            value={strengthExercise}
                            onChange={e => setStrengthExercise(e.target.value)}
                            className="text-sm font-bold bg-black/5 border border-black/10 rounded-full px-4 py-2 pr-8 text-ink-950 focus:outline-none focus:border-[#0B0B0C] transition-all cursor-pointer appearance-none hover:bg-black/10"
                          >
                            <option value="Bench Press">Bench Press</option>
                            <option value="Squat">Squat</option>
                            <option value="Deadlift">Deadlift</option>
                          </select>
                          <ArrowDownRight size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-500 pointer-events-none" />
                        </div>
                      </div>

                      {strengthData.length === 0 ? (
                        <div className="py-14 text-center space-y-3 bg-white/40 rounded-2xl border border-dashed border-gray-200 p-6 my-auto">
                          <div className="w-10 h-10 rounded-full bg-black/5 flex items-center justify-center mx-auto text-ink-400">
                            <Dumbbell size={18} />
                          </div>
                          <h4 className="text-sm font-bold text-ink-950 font-['Syne']">No Strength Logs for {strengthExercise}</h4>
                          <p className="text-xs text-ink-500 max-w-xs mx-auto">
                            Record this exercise in the Workout Logger or Quick Check-in to see your 1RM progression and volume charted here.
                          </p>
                          <button
                            type="button"
                            onClick={() => setActiveTab('workouts')}
                            className="px-4 py-2 bg-[#0B0B0C] text-white rounded-xl text-xs font-bold hover:bg-black/80 transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                          >
                            <Dumbbell size={13} /> Go to Workout Logger
                          </button>
                        </div>
                      ) : (
                        <>
                          <AnimatePresence mode="wait">
                            {(() => {
                              const alertObj = getProgressiveOverloadAlert(strengthExercise)
                              if (!alertObj) return null
                              return (
                                <motion.div 
                                  key={strengthExercise}
                                  initial={{ opacity: 0, y: -10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, height: 0 }}
                                  className={`p-4 rounded-[14px] text-[13px] font-bold mb-6 border leading-relaxed ${
                                    alertObj.type === 'warning' 
                                      ? 'spotlight-warning text-[#0B0B0C]' 
                                      : 'spotlight-success text-[#22C55E]'
                                  }`}
                                >
                                  {alertObj.text}
                                </motion.div>
                              )
                            })()}
                          </AnimatePresence>

                          <div className="mb-6 px-1 flex-1">
                            <div className="flex gap-3 items-end h-40">
                              <div className="flex flex-col justify-between h-full pb-1 text-[10px] font-bold text-ink-500 text-right w-10 shrink-0">
                                <span>{(Math.max(...strengthData.map(d => d.value)) * 1.05).toFixed(0)}</span>
                                <span>{(Math.max(...strengthData.map(d => d.value)) * 0.5).toFixed(0)}</span>
                                <span>0</span>
                              </div>
                              <div className="flex-1 relative h-full">
                                {[0, 50, 100].map(p => (
                                  <div key={p} className="absolute w-full border-t border-gray-200/50" style={{ top: `${p}%` }} />
                                ))}
                                <BarChartSVG data={strengthData} color="#0B0B0C" height={140} />
                              </div>
                            </div>
                            <div className="flex justify-between pl-[52px] mt-2">
                              {strengthData.map((d, index) => (
                                <span key={index} className="text-[10px] font-bold text-ink-500">{d.label}</span>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-2 border-t border-gray-200 pt-4 mt-auto">
                            <div className="flex justify-between text-[10px] font-bold text-ink-500 uppercase tracking-widest pb-2 px-2">
                              <span className="w-14">Date</span>
                              <span className="w-16 text-center">Weight</span>
                              <span className="w-16 text-center">Change</span>
                              <span className="w-16 text-center">1RM</span>
                              <span className="w-16 text-right">Volume</span>
                            </div>
                            <div className="max-h-48 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent space-y-2">
                              {[...strengthData].reverse().map((row, i) => {
                                const chronologicalList = strengthData
                                const currentIndex = chronologicalList.findIndex(item => item.date === row.date)
                                const prevRow = currentIndex > 0 ? chronologicalList[currentIndex - 1] : null
                                
                                let diffText = '—'
                                let diffClass = 'text-ink-500'
                                if (prevRow) {
                                  const diff = row.weight - prevRow.weight
                                  if (diff > 0) {
                                    diffText = `+${diff} kg`
                                    diffClass = 'text-green-500'
                                  } else if (diff < 0) {
                                    diffText = `${diff} kg`
                                    diffClass = 'text-red-500'
                                  } else {
                                    diffText = 'Same'
                                    diffClass = 'text-ink-500'
                                  }
                                }

                                return (
                                  <motion.div 
                                    key={`${strengthExercise}-${row.date}`} 
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ duration: 0.3, delay: i * 0.05 }}
                                    className="flex justify-between text-[11px] sm:text-xs font-bold py-3 border-t border-gray-100 items-center px-2 hover:bg-black/5 transition-colors rounded-lg"
                                  >
                                    <span className="text-ink-500 w-14">{row.label}</span>
                                    <span className="text-ink-950 w-16 text-center">{row.weight} kg</span>
                                    <span className={`w-16 text-center ${diffClass}`}>{diffText}</span>
                                    <span className="text-ink-950 w-16 text-center">{row.max1RM}</span>
                                    <span className="text-[#0B0B0C] w-16 text-right">{row.vol}</span>
                                  </motion.div>
                                )
                              })}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </ScrollReveal>
                </div>

                {/* Body Measurements */}
                <ScrollReveal>
                  <div className={`${GLASS} p-6 sm:p-8`}>
                    <h2 className="text-xl font-bold text-ink-950 mb-6 font-['Syne']">Body Measurements</h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                      {measurements.map((m, i) => (
                        <div key={i} className="bg-white border border-gray-200 rounded-xl p-4 text-center hover:border-gray-300 transition-all hover:-translate-y-1 shadow-sm">
                          <p className="text-[10px] font-bold text-ink-500 uppercase tracking-wider mb-2">{m.label}</p>
                          <p className="text-xl font-black text-ink-950 font-['Syne'] mb-1.5 leading-none">
                            <AnimatedStat target={m.value} duration={1200} delay={i * 80} /> <span className="text-[11px] text-ink-500">{m.unit}</span>
                          </p>
                          <motion.p 
                            initial={{ opacity: 0 }}
                            whileInView={{ opacity: 1 }}
                            viewport={{ once: true, amount: 0.5 }}
                            transition={{ delay: 0.8 + (i * 0.08), duration: 0.5 }}
                            className={`text-[10px] font-bold ${m.down === true ? 'text-[#0B0B0C]' : m.down === false ? 'text-red-500' : 'text-ink-500'}`}
                          >
                            {m.prev ? `prev ${m.prev} ${m.unit}` : m.value > 0 ? 'Current' : 'No logs yet'}
                          </motion.p>
                        </div>
                      ))}
                    </div>
                  </div>
                </ScrollReveal>
                
              </div>
            </motion.div>
          )}

          {/* ─── GALLERY TAB ─── */}
          {activeTab === 'gallery' && (
            <motion.div
              key="gallery"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.4, ease: "easeInOut" }}
            >
              <div className="space-y-8">
                
                <ScrollReveal>
                  <div className={`${GLASS} p-6 sm:p-8`}>
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                      <div>
                        <h2 className="text-xl font-bold text-ink-950 font-['Syne']">Daily Progress Photos</h2>
                        <p className="text-sm text-ink-500 mt-1 font-medium">Upload daily photos to visually track your body transformation.</p>
                      </div>
                      <div>
                        <input 
                          type="file" 
                          id="photo-upload" 
                          accept="image/*"
                          className="hidden" 
                          onChange={handlePhotoUpload} 
                        />
                        <label 
                          htmlFor="photo-upload"
                          className="inline-flex items-center justify-center font-['Inter_Tight'] font-bold uppercase tracking-[0.12em] transition-all duration-200 cursor-pointer rounded-full select-none bg-white/70 hover:bg-white text-[#0B0B0C] border border-black/10 hover:border-black/20 text-[12px] px-6 py-3 shadow-sm hover:shadow-md active:scale-[0.98]"
                        >
                          <Plus size={15} className="mr-1.5" strokeWidth={2.5} /> Upload Check-in Photo
                        </label>
                      </div>
                    </div>

                    {/* Comparison Slider / Side-by-side viewer */}
                    {photos.length >= 2 && (
                      <div className="bg-gray-100 border border-gray-200 rounded-[24px] p-5 sm:p-6 mb-8">
                        <h3 className="text-xs font-bold text-ink-500 uppercase tracking-wider mb-5">Transformation Comparison</h3>
                        <div className="grid grid-cols-2 gap-4 mb-6">
                          <div>
                            <label className="block text-[10px] font-bold text-ink-500 uppercase mb-2">Compare From (Before)</label>
                            <select 
                              value={compA} 
                              onChange={e => setCompA(Number(e.target.value))}
                              className="w-full bg-white border border-gray-300 text-ink-950 font-bold rounded-xl p-3 text-xs focus:outline-none focus:border-[#0B0B0C] transition-colors cursor-pointer"
                            >
                              {photos.map(p => (
                                <option key={p.id} value={p.id}>{p.date} ({p.tag})</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-ink-500 uppercase mb-2">Compare To (After)</label>
                            <select 
                              value={compB} 
                              onChange={e => setCompB(Number(e.target.value))}
                              className="w-full bg-white border border-gray-300 text-ink-950 font-bold rounded-xl p-3 text-xs focus:outline-none focus:border-[#0B0B0C] transition-colors cursor-pointer"
                            >
                              {photos.map(p => (
                                <option key={p.id} value={p.id}>{p.date} ({p.tag})</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-gray-200">
                          <div className="relative rounded-2xl overflow-hidden aspect-[4/5] bg-gray-200 flex items-center justify-center border border-gray-300">
                            <img 
                              src={photos.find(p => p.id === compA)?.url || 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&q=80'} 
                              alt="Before" 
                              className="w-full h-full object-cover" 
                            />
                            <span className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-md border border-gray-300 text-ink-950 text-[11px] font-bold px-3 py-1.5 rounded-lg shadow-sm">
                              Before: {photos.find(p => p.id === compA)?.date}
                            </span>
                          </div>
                          <div className="relative rounded-2xl overflow-hidden aspect-[4/5] bg-gray-200 flex items-center justify-center border border-gray-300">
                            <img 
                              src={photos.find(p => p.id === compB)?.url || 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=600&q=80'} 
                              alt="After" 
                              className="w-full h-full object-cover" 
                            />
                            <span className="absolute bottom-4 left-4 bg-[#0B0B0C] text-white text-[11px] font-black px-3 py-1.5 rounded-lg shadow-sm">
                              After: {photos.find(p => p.id === compB)?.date}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Gallery Timeline */}
                    <div>
                      <h3 className="text-xs font-bold text-ink-500 uppercase tracking-wider mb-5">Photo Check-in Timeline</h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                        <AnimatePresence>
                          {photos.map((photo, i) => (
                            <motion.div 
                              key={photo.id}
                              initial={{ opacity: 0, scale: 0.9 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.9 }}
                              transition={{ delay: i * 0.05 }}
                              className="relative group rounded-[16px] overflow-hidden aspect-[3/4] bg-white border border-gray-200 hover:border-[#0B0B0C]/50 transition-colors flex flex-col shadow-sm"
                            >
                              <div className="flex-1 overflow-hidden relative">
                                <img src={photo.url} alt={photo.tag} className="w-full h-full object-cover group-hover:scale-105 transition-all duration-500 ease-out" />
                                <span className="absolute top-2 right-2 bg-white/90 backdrop-blur-md text-[9px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-md text-[#0B0B0C] border border-[#0B0B0C]/30 shadow-sm">
                                  {photo.tag}
                                </span>
                              </div>
                              <div className="p-3 bg-gray-50 text-center border-t border-gray-200 flex flex-col items-center justify-center min-h-[64px]">
                                <p className="text-[11px] font-bold text-ink-950 leading-none">{photo.date}</p>
                                <p className="text-[9px] text-ink-500 font-bold mt-1.5 leading-none">{photo.time}</p>
                                <button 
                                  onClick={() => handleDeletePhoto(photo.id)}
                                  className="text-[10px] text-red-500 hover:text-red-700 font-bold mt-2 cursor-pointer transition-colors block leading-none"
                                >
                                  Delete
                                </button>
                              </div>
                            </motion.div>
                          ))}
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>
                </ScrollReveal>
                
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>

      {/* ─── LOG METRICS MODAL ─── */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Log Today's Check-in">
        <form onSubmit={handleSave} className="space-y-6">
          <div>
            <label className="block text-[12px] font-bold text-ink-500 uppercase tracking-wider mb-2">Check-in Date</label>
            <input
              type="date"
              required
              value={formDate}
              onChange={e => setFormDate(e.target.value)}
              className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl text-ink-950 text-sm focus:outline-none focus:border-[#0B0B0C] transition-colors cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-bold text-ink-500 uppercase tracking-wider mb-2">Weight (kg)</label>
              <input
                type="number"
                step="0.1"
                placeholder="e.g. 72.5"
                value={formWeight}
                onChange={e => setFormWeight(e.target.value)}
                className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl text-ink-950 text-sm focus:outline-none focus:border-[#0B0B0C] transition-colors"
              />
            </div>
            <div>
              <label className="block text-[12px] font-bold text-ink-500 uppercase tracking-wider mb-2">Body Fat (%)</label>
              <input
                type="number"
                step="0.1"
                placeholder="e.g. 15.0"
                value={formBodyFat}
                onChange={e => setFormBodyFat(e.target.value)}
                className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl text-ink-950 text-sm focus:outline-none focus:border-[#0B0B0C] transition-colors"
              />
            </div>
          </div>

          <div className="border-t border-gray-200 pt-5 mt-2">
            <h4 className="text-[13px] font-bold uppercase tracking-widest text-[#0B0B0C] mb-4">Today's Strength Performance (Optional)</h4>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-[11px] font-bold text-ink-500 uppercase tracking-wider mb-2">Exercise</label>
                <select
                  value={strengthExercise}
                  onChange={e => setStrengthExercise(e.target.value)}
                  className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl text-ink-950 text-sm focus:outline-none focus:border-[#0B0B0C] transition-colors cursor-pointer"
                >
                  <option value="Bench Press">Bench Press</option>
                  <option value="Squat">Squat</option>
                  <option value="Deadlift">Deadlift</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-ink-500 uppercase tracking-wider mb-2">Weight Lifted (kg)</label>
                <input
                  type="number"
                  step="0.5"
                  placeholder="0"
                  value={formExWeight}
                  onChange={e => setFormExWeight(e.target.value)}
                  className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl text-ink-950 text-sm focus:outline-none focus:border-[#0B0B0C] transition-colors"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-ink-500 uppercase tracking-wider mb-2">Reps Completed</label>
                <input
                  type="number"
                  placeholder="0"
                  value={formExReps}
                  onChange={e => setFormExReps(e.target.value)}
                  className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl text-ink-950 text-sm focus:outline-none focus:border-[#0B0B0C] transition-colors"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-ink-500 uppercase tracking-wider mb-2">Sets Completed</label>
                <input
                  type="number"
                  placeholder="0"
                  value={formExSets}
                  onChange={e => setFormExSets(e.target.value)}
                  className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl text-ink-950 text-sm focus:outline-none focus:border-[#0B0B0C] transition-colors"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-gray-200 pt-5 mt-2">
            <h4 className="text-[13px] font-bold uppercase tracking-widest text-[#0B0B0C] mb-4">Measurements (cm) (Optional)</h4>
            <div className="grid grid-cols-3 gap-3">
              {Object.keys(formMeasurements).map((field) => (
                <div key={field}>
                  <label className="block text-[10px] font-bold text-ink-500 uppercase tracking-wider mb-1.5">{field}</label>
                  <input
                    type="number"
                    placeholder="0"
                    value={formMeasurements[field]}
                    onChange={e => setFormMeasurements(prev => ({ ...prev, [field]: e.target.value === '' ? '' : Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-ink-950 text-sm focus:outline-none focus:border-[#0B0B0C] transition-colors"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="pt-6 border-t border-gray-200 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-6 py-3 border border-gray-300 text-ink-950 hover:bg-gray-100 rounded-full text-[13px] font-bold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-3 bg-[#0B0B0C] hover:bg-[#1E2024] text-white rounded-full text-[13px] font-black transition-all shadow-md cursor-pointer"
            >
              Save Check-in
            </button>
          </div>
        </form>
      </Modal>

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 50 }}>
            <Toast message={toastMessage} onClose={() => setToastMessage(null)} />
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  )
}

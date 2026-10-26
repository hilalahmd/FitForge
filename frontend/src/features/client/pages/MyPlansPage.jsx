import { useState, useEffect } from 'react'
import { ChevronDown, Info, Plus, Check, Lock, Zap } from 'lucide-react'
import Modal from '../../../shared/components/Modal'
import Button from '../../../shared/components/Button'
import Card from '../../../shared/components/Card'
import { Input } from '../../../shared/components/Input'
import { LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'
import { useAuth } from '../../../shared/context/AuthContext'
import API from '../../../shared/utils/api'

export default function MyPlansPage() {
  const { user, subscriptionTier } = useAuth()
  const [activeTab, setActiveTab] = useState('workout')
  const [activeWeek, setActiveWeek] = useState(1)
  const [expandedDay, setExpandedDay] = useState(1)

  // ─── Workouts State ───
  const [workouts, setWorkouts] = useState([])
  const [loading, setLoading] = useState(true)

  // ─── Diet State ───
  const [assignedDiets, setAssignedDiets] = useState([])
  const [activeDietDayNumber, setActiveDietDayNumber] = useState(1)

  // ─── Modal & Manual Entry States ───
  const [modalOpen, setModalOpen] = useState(false)
  const [newDayNum, setNewDayNum] = useState(4)
  const [newDayTitle, setNewDayTitle] = useState('')
  const [newDayRest, setNewDayRest] = useState('60s')
  const [newExercises, setNewExercises] = useState([])
  
  // Single exercise input fields
  const [exName, setExName] = useState('')
  const [exFocus, setExFocus] = useState('')
  const [exSets, setExSets] = useState(3)
  const [exReps, setExReps] = useState('10-12')
  const [exRest, setExRest] = useState('60s')

  const isFree = subscriptionTier === 'free'

  useEffect(() => {
    const fetchMyPlan = async () => {
      try {
        const res = await fetch(`${API}/workouts/my-plan`, { credentials: 'include' })
        const data = await res.json()
        
        if (data.success && data.workouts) {
          setWorkouts(data.workouts)
        }
        if (data.success && data.diets) {
          setAssignedDiets(data.diets)
          if (data.diets.length > 0) {
            setActiveDietDayNumber(data.diets[0].dayNumber)
          }
        }
      } catch (error) {
        console.error('Plan fetch failed:', error)
      } finally {
        setLoading(false)
      }
    }
    
    fetchMyPlan()
  }, [])

  useEffect(() => {
    if (modalOpen) {
      setNewDayNum(workouts.length + 1)
      setNewDayTitle('')
      setNewDayRest('60s')
      setNewExercises([])
      clearExFields()
    }
  }, [modalOpen, workouts])

  const clearExFields = () => {
    setExName('')
    setExFocus('')
    setExSets(3)
    setExReps('10-12')
    setExRest('60s')
  }

  const handleAddExerciseToTempList = () => {
    if (!exName.trim()) return
    const tempEx = {
      id: Date.now() + Math.random(),
      name: exName.trim(),
      focus: exFocus.trim() || 'Focus on form.',
      sets: exSets,
      reps: exReps,
      rest: exRest,
      completed: false
    }
    setNewExercises(prev => [...prev, tempEx])
    clearExFields()
  }

  const handleSaveDay = (e) => {
    e.preventDefault()
    if (!newDayTitle.trim()) return
    const newDay = {
      _id: `custom-day-${Date.now()}`,
      dayNumber: newDayNum,
      title: newDayTitle.trim(),
      restInterval: newDayRest,
      exercises: newExercises.map(ex => ({
        _id: `ex-${Date.now()}-${Math.random()}`,
        name: ex.name,
        sets: `${ex.sets} sets x ${ex.reps}`,
        focus: ex.focus,
        isCompleted: false
      }))
    }
    setWorkouts(prev => [...prev, newDay])
    setModalOpen(false)
  }

  const toggleExerciseCompletion = async (wDayId, exerciseId) => {
    try {
      const res = await fetch(`${API}/workouts/toggle-exercise`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ exerciseId, workoutId: wDayId })
      })
      const data = await res.json()
      if (data.success) {
        setWorkouts(prev => prev.map(w => {
          if (w._id === wDayId) {
            return {
              ...w,
              exercises: w.exercises.map(ex => 
                ex._id === exerciseId ? { ...ex, isCompleted: !ex.isCompleted } : ex
              )
            }
          }
          return w
        }))
      }
    } catch (err) {
      console.error('Failed to toggle exercise:', err)
    }
  }

  const toggleMealCompletion = async (dietId, mealId) => {
    try {
      const res = await fetch(`${API}/workouts/toggle-meal`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ dietId, mealId })
      })
      const data = await res.json()
      if (data.success) {
        setAssignedDiets(prev => prev.map(d => {
          if (d._id === dietId) {
            return {
              ...d,
              meals: d.meals.map(m => m._id === mealId ? { ...m, isCompleted: !m.isCompleted } : m)
            }
          }
          return d
        }))
      }
    } catch (err) {
      console.error('Failed to toggle meal:', err)
    }
  }

  const getDayProgress = (wDay) => {
    if (!wDay.exercises || wDay.exercises.length === 0) return null
    const totalCount = wDay.exercises.length
    const completedCount = wDay.exercises.filter(ex => ex.isCompleted).length
    const percent = Math.round((completedCount / totalCount) * 100)
    return { completedCount, totalCount, percent }
  }

  const currentDietDay = assignedDiets.find(d => d.dayNumber === activeDietDayNumber)

  const coachName = user?.assignedTrainer?.userId?.name || user?.assignedTrainer?.name || 'Awaiting Assignment'
  const coachLabel = (subscriptionTier === 'personal_training' || subscriptionTier === 'wellness') && user?.assignedTrainer
    ? `Assigned by Coach ${coachName}`
    : 'Self-Assigned Program'

  return (
    <div className="max-w-7xl mx-auto space-y-6 relative z-10 pb-20 pt-4 md:pt-6 font-editorial text-ink-950">

      {/* ── Page Header ── */}
      <Card variant="glass-l2" className="p-6 md:p-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-widest text-ink-500 font-mono">My Training</span>
            <LabelBox text="ACTIVE CYCLE" />
          </div>
          <h1 className="text-3xl md:text-4xl font-black font-syne uppercase tracking-tight text-ink-950">
            Training & Nutrition Architecture
          </h1>
          <p className="text-sm text-ink-500 font-medium mt-1">
            Periodized routine and macronutrient protocol for this cycle.
          </p>
        </div>
        
        {isFree && (
          <Button 
            variant="primary"
            onClick={() => setModalOpen(true)}
          >
            <Plus size={15} />
            <span>Add Workout Day</span>
          </Button>
        )}
      </Card>

      {/* Advisory Banner */}
      <div className="p-4 rounded-2xl bg-white/70 border border-line flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold shadow-sm">
        <div className="flex items-center gap-3 text-ink-700">
          <Info size={18} className="shrink-0 text-ink-950" />
          <p>
            {isFree 
              ? 'Free Plan Mode — You are configuring a custom schedule. Upgrade to Wellness or 1-on-1 PT to receive direct daily programming.'
              : `${coachLabel} — Custom training and nutrition programs are active and synchronized with your coach.`
            }
          </p>
        </div>
      </div>

      {/* Tabs Switcher with Sliding Black Underline */}
      <div className="border-b border-line flex relative z-10">
        <button 
          type="button"
          onClick={() => setActiveTab('workout')} 
          role="tab"
          aria-selected={activeTab === 'workout'}
          className={`w-36 pb-3.5 text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
            activeTab === 'workout' ? 'text-ink-950' : 'text-ink-500 hover:text-ink-950'
          }`}
        >
          Workouts
        </button>
        <button 
          type="button"
          onClick={() => setActiveTab('diet')} 
          role="tab"
          aria-selected={activeTab === 'diet'}
          className={`w-36 pb-3.5 text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
            activeTab === 'diet' ? 'text-ink-950' : 'text-ink-500 hover:text-ink-950'
          }`}
        >
          Diet Plan
        </button>
        
        {/* Animated Sliding Black Underline */}
        <div 
          className="absolute bottom-0 h-0.5 bg-ink-950 transition-all duration-300 ease-out"
          style={{
            width: '9rem',
            transform: activeTab === 'workout' ? 'translateX(0)' : 'translateX(9rem)'
          }}
        />
      </div>

      {/* Content Container */}
      <div className="relative z-10">
        
        {/* ─── WORKOUT PLAN TAB ─── */}
        {activeTab === 'workout' && (
          <div className="space-y-6">
            
            {/* Week Selector */}
            <div className="flex gap-2">
              {[1, 2, 3, 4].map(w => (
                <button 
                  key={w}
                  type="button"
                  onClick={() => setActiveWeek(w)}
                  className={`px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    activeWeek === w 
                      ? 'bg-ink-950 text-white shadow-sm' 
                      : 'bg-white/60 text-ink-700 border border-line hover:bg-white hover:text-ink-950'
                  }`}
                >
                  Week {w}
                </button>
              ))}
            </div>

            {/* Progressive Overload Suggestion */}
            {activeWeek === 1 && (
              <div className="p-4 rounded-2xl bg-white/70 border border-line flex items-center gap-3 text-xs font-semibold text-ink-950 shadow-sm">
                <Zap size={16} className="text-ink-950 shrink-0" />
                <p>Periodization Directive: Maintain tempo consistency and target a 1–2 rep progression or +2.5kg overload on primary compound movements.</p>
              </div>
            )}

            {/* Workout Days List */}
            {activeWeek === 1 ? (
              <div className="space-y-4">
                {workouts.map((wDay) => {
                  const progress = getDayProgress(wDay)
                  const hasExs = wDay.exercises && wDay.exercises.length > 0
                  const isExpanded = expandedDay === wDay.dayNumber

                  return (
                    <Card 
                      key={wDay.dayNumber} 
                      variant="glass-l2"
                      className="p-0 overflow-hidden"
                    >
                      {/* Day Header */}
                      <button 
                        type="button"
                        onClick={() => setExpandedDay(isExpanded ? null : wDay.dayNumber)}
                        className="w-full flex flex-col sm:flex-row items-stretch justify-between p-6 sm:p-7 hover:bg-black/[0.02] transition-colors cursor-pointer text-left"
                        aria-expanded={isExpanded}
                      >
                        <div className="flex-1 flex items-center gap-5 sm:gap-6">
                          <div className="w-12 text-center shrink-0">
                            <span className="text-[10px] text-ink-500 uppercase font-mono tracking-widest block">Day</span>
                            <span className="text-3xl font-black font-syne text-ink-950 leading-none mt-0.5 block">{wDay.dayNumber}</span>
                          </div>
                          <div className="flex-1">
                            <p className="font-bold text-lg text-ink-950 uppercase">{wDay.title}</p>
                            <div className="flex items-center gap-4 mt-1 text-xs text-ink-500 font-medium">
                              <span>Exercises: {wDay.exercises ? wDay.exercises.length : 0}</span>
                              {progress && (
                                <span className="text-ink-700 flex items-center gap-1.5 font-mono">
                                  <span className="w-1.5 h-1.5 rounded-full bg-ink-950 inline-block" />
                                  {progress.completedCount}/{progress.totalCount} COMPLETED
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Progress Bar & Actions (Cleaned stray attribute) */}
                        <div className="flex items-center gap-4 justify-between sm:justify-end mt-4 sm:mt-0 shrink-0 w-full sm:w-auto">
                          {progress && (
                            <div className="flex items-center gap-3 w-full sm:w-36">
                              <div className="flex-1 bg-black/10 h-2 rounded-full overflow-hidden relative">
                                <div 
                                  className="h-full bg-ink-950 rounded-full transition-all duration-500" 
                                  style={{ width: `${progress.percent}%` }} 
                                />
                              </div>
                              <span className="text-xs font-bold text-ink-950 font-mono w-10 text-right">
                                {progress.percent}%
                              </span>
                            </div>
                          )}
                          
                          <div className="p-1.5 text-ink-500 hover:text-ink-950 transition-colors shrink-0">
                            <ChevronDown size={18} className={`transform transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} />
                          </div>
                        </div>
                      </button>

                      {/* Accordion Content */}
                      {isExpanded && (
                        <div className="border-t border-line px-6 pb-6 pt-4 sm:px-8 sm:pb-8 space-y-3">
                          {hasExs ? (
                            wDay.exercises.map((ex) => (
                              <div 
                                key={ex._id} 
                                onClick={() => toggleExerciseCompletion(wDay._id, ex._id)}
                                role="checkbox"
                                aria-checked={ex.isCompleted}
                                className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:-translate-y-0.5 ${
                                  ex.isCompleted 
                                    ? 'bg-black/5 border-line opacity-80' 
                                    : 'bg-white/70 border-line hover:bg-white'
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <div className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all shrink-0 ${
                                    ex.isCompleted ? 'bg-ink-950 text-white' : 'bg-white border border-line'
                                  }`}>
                                    {ex.isCompleted && <Check size={13} strokeWidth={3} />}
                                  </div>
                                  <p className={`text-sm font-bold transition-colors ${ex.isCompleted ? 'text-ink-300 line-through' : 'text-ink-950'}`}>
                                    {ex.name}
                                  </p>
                                </div>

                                <div className="flex flex-wrap gap-2 text-xs font-semibold shrink-0 ml-9 sm:ml-0">
                                  <span className="bg-black/5 text-ink-700 px-3 py-1 rounded-full font-mono">{ex.sets}</span>
                                  {ex.weight && <span className="bg-ink-950 text-white px-3 py-1 rounded-full font-mono">{ex.weight}</span>}
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="p-4 bg-white/40 border border-line rounded-2xl text-xs text-ink-500 font-medium">
                              Rest day. Full neurological and muscular recovery. Hydration and light walking encouraged.
                            </div>
                          )}
                        </div>
                      )}
                    </Card>
                  )
                })}
              </div>
            ) : (
              <Card variant="glass-l2" className="py-16 text-center">
                <div className="w-14 h-14 rounded-full bg-ink-950 text-white flex items-center justify-center mx-auto mb-4">
                  <Lock size={24} />
                </div>
                <h3 className="text-xl font-black font-syne text-ink-950 uppercase mb-1">Week {activeWeek} Locked</h3>
                <p className="text-xs text-ink-500 max-w-sm mx-auto">
                  Complete Week {activeWeek - 1} volume targets to unlock the subsequent periodized loading block.
                </p>
              </Card>
            )}
          </div>
        )}

        {/* ─── DIET PLAN TAB ─── */}
        {activeTab === 'diet' && (
          <div className="space-y-6">
            {/* Day Selector */}
            <div className="flex flex-wrap gap-2">
              {assignedDiets.length > 0 ? (
                assignedDiets.map(day => (
                  <button 
                    key={day.dayNumber}
                    type="button"
                    onClick={() => setActiveDietDayNumber(day.dayNumber)}
                    className={`px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                      activeDietDayNumber === day.dayNumber 
                        ? 'bg-ink-950 text-white shadow-sm' 
                        : 'bg-white/60 text-ink-700 border border-line hover:bg-white hover:text-ink-950'
                    }`}
                  >
                    Day {day.dayNumber} - {day.title}
                  </button>
                ))
              ) : (
                <div className="text-ink-500 text-xs font-medium">No customized nutrition protocol assigned yet.</div>
              )}
            </div>

            {/* Meals List */}
            <div className="space-y-4">
              {currentDietDay && currentDietDay.meals && currentDietDay.meals.length > 0 ? (
                currentDietDay.meals.map((meal, i) => (
                  <Card key={i} variant="glass-l2" className="p-6">
                    <div className="flex flex-col md:flex-row justify-between md:items-center gap-3 mb-4">
                      <div className="flex items-center gap-3">
                        <div 
                          onClick={() => toggleMealCompletion(currentDietDay._id, meal._id)}
                          className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all shrink-0 cursor-pointer ${
                            meal.isCompleted ? 'bg-ink-950 text-white' : 'bg-white border border-line'
                          }`}
                        >
                          {meal.isCompleted && <Check size={13} strokeWidth={3} />}
                        </div>
                        <h3 className={`text-base font-bold font-syne uppercase ${meal.isCompleted ? 'text-ink-300 line-through' : 'text-ink-950'}`}>
                          {meal.name}
                        </h3>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <span className="px-3 py-1 rounded-full text-xs font-bold font-mono bg-ink-950 text-white">
                          {meal.calories} kcal
                        </span>
                        {meal.protein > 0 && <span className="px-3 py-1 rounded-full text-xs font-semibold font-mono bg-black/5 text-ink-700">{meal.protein}g P</span>}
                        {meal.carbs > 0 && <span className="px-3 py-1 rounded-full text-xs font-semibold font-mono bg-black/5 text-ink-700">{meal.carbs}g C</span>}
                        {meal.fat > 0 && <span className="px-3 py-1 rounded-full text-xs font-semibold font-mono bg-black/5 text-ink-700">{meal.fat}g F</span>}
                      </div>
                    </div>
                    <div className="p-4 bg-white/70 rounded-2xl border border-line">
                      <p className="text-xs font-medium text-ink-700 leading-relaxed">
                        {meal.foods}
                      </p>
                    </div>
                  </Card>
                ))
              ) : (
                currentDietDay && (
                  <Card variant="glass-l2" className="p-8 text-center text-xs text-ink-500">
                    No meals scheduled for this day.
                  </Card>
                )
              )}
            </div>
          </div>
        )}

      </div>

      {/* ─── ADD WORKOUT DAY MODAL (Free Users Only) ─── */}
      {isFree && (
        <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={`Create Workout Day ${newDayNum}`}>
          <form onSubmit={handleSaveDay} className="space-y-4">
            <div className="bg-white/80 border border-line text-ink-700 p-3 rounded-xl text-xs font-medium flex gap-2">
              <Info size={16} className="shrink-0 text-ink-950 mt-0.5" />
              <p>Preview Mode: Custom workout days created here are stored locally for trial preview.</p>
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <Input 
                label="Workout Title"
                placeholder="e.g. Upper Body Push"
                value={newDayTitle}
                onChange={e => setNewDayTitle(e.target.value)}
                required
              />
              <Input 
                label="Rest Interval"
                placeholder="e.g. 60-90s"
                value={newDayRest}
                onChange={e => setNewDayRest(e.target.value)}
                required
              />
            </div>

            {/* Added Exercises List */}
            {newExercises.length > 0 && (
              <div className="space-y-2 max-h-36 overflow-y-auto bg-black/5 p-3 rounded-xl border border-line">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-ink-500 block mb-1">Added Exercises</span>
                {newExercises.map((e, idx) => (
                  <div key={e.id} className="flex justify-between items-center bg-white p-2.5 rounded-lg border border-line text-xs">
                    <div>
                      <span className="font-bold text-ink-950">{idx+1}. {e.name}</span>
                      <span className="text-ink-500 ml-2 font-mono">({e.sets}x{e.reps})</span>
                    </div>
                    <button 
                      type="button" 
                      onClick={() => setNewExercises(prev => prev.filter(item => item.id !== e.id))}
                      className="text-status-danger font-bold px-2 py-0.5 text-xs hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Add Exercise Subsection */}
            <div className="bg-white/50 p-4 rounded-2xl border border-line space-y-3">
              <span className="text-[11px] font-bold text-ink-950 uppercase tracking-wider block">Add Exercise Movement</span>
              
              <Input 
                placeholder="Movement Name (e.g. Incline DB Press)"
                value={exName}
                onChange={e => setExName(e.target.value)}
              />

              <div className="grid grid-cols-3 gap-2">
                <Input 
                  type="number"
                  placeholder="Sets"
                  value={exSets}
                  onChange={e => setExSets(Number(e.target.value))}
                />
                <Input 
                  placeholder="Reps (e.g. 10-12)"
                  value={exReps}
                  onChange={e => setExReps(e.target.value)}
                />
                <Input 
                  placeholder="Rest (e.g. 60s)"
                  value={exRest}
                  onChange={e => setExRest(e.target.value)}
                />
              </div>

              <Input 
                placeholder="Biomechanics Note (e.g. Pause 1s at bottom)"
                value={exFocus}
                onChange={e => setExFocus(e.target.value)}
              />

              <Button
                type="button"
                variant="secondary"
                fullWidth
                onClick={handleAddExerciseToTempList}
              >
                + Add Movement to Day
              </Button>
            </div>

            {/* Actions */}
            <div className="pt-2 flex justify-end gap-3">
              <Button 
                type="button" 
                variant="secondary"
                onClick={() => setModalOpen(false)} 
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                variant="primary"
                disabled={!newDayTitle.trim()}
              >
                Save Workout Day
              </Button>
            </div>
          </form>
        </Modal>
      )}

    </div>
  )
}

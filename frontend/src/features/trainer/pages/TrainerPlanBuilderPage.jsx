import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Save, Plus, Trash2, Dumbbell, Salad, Target, Check, AlertCircle } from 'lucide-react'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'

export default function TrainerPlanBuilderPage() {
  const { id } = useParams() 
  const navigate = useNavigate()
  
  const [activeTab, setActiveTab] = useState('workout')
  const [isLoading, setIsLoading] = useState(true)
  const [saveNotice, setSaveNotice] = useState(null)
  
  const clientName = id === '1' ? 'David Kim' : 'Client'

  // Multi-day state
  const [workoutDays, setWorkoutDays] = useState([
    { dayNumber: 1, title: 'Day 1 Workout', exercises: [{ name: 'Bench Press', sets: 4, reps: 8, rest: 90 }] }
  ])
  const [activeWorkoutDayIndex, setActiveWorkoutDayIndex] = useState(0)

  const [dietDays, setDietDays] = useState([
    { dayNumber: 1, title: 'Day 1 Diet', meals: [{ name: 'Breakfast', foods: 'Oats, 2 Eggs', calories: 450, protein: 25, carbs: 40, fat: 12 }] }
  ])
  const [activeDietDayIndex, setActiveDietDayIndex] = useState(0)

  // Nutrition Goal State
  const [nutritionTargets, setNutritionTargets] = useState({
    calories: '',
    protein: '',
    carbs: '',
    fat: ''
  })

  useEffect(() => {
    const fetchExistingPlan = async () => {
      try {
        const res = await fetch(`${API}/workouts/plan/${id}`, { credentials: 'include' })
        const data = await res.json()
        
        if (data.success && data.data) {
          const { plan, workouts, diets } = data.data
          
          if (plan && plan.nutritionTargets) {
            setNutritionTargets({
              calories: plan.nutritionTargets.calories || '',
              protein: plan.nutritionTargets.protein || '',
              carbs: plan.nutritionTargets.carbs || '',
              fat: plan.nutritionTargets.fat || ''
            })
          }

          if (workouts && workouts.length > 0) {
            const formattedWorkouts = workouts.map(wDay => {
              const parsedExs = wDay.exercises.map(ex => {
                const match = ex.sets?.match(/(\d+)\s*Sets?\s*x\s*(\d+)\s*Reps?(?:\s*\(Rest:\s*(\d+)s\))?/i)
                return {
                  name: ex.name,
                  sets: match ? parseInt(match[1]) : 3,
                  reps: match ? parseInt(match[2]) : 10,
                  rest: match && match[3] ? parseInt(match[3]) : 60
                }
              })
              return { dayNumber: wDay.dayNumber, title: wDay.title, isCompleted: wDay.isCompleted, exercises: parsedExs }
            })
            setWorkoutDays(formattedWorkouts)
          }

          if (diets && diets.length > 0) {
            setDietDays(diets.map(dDay => ({
              dayNumber: dDay.dayNumber,
              title: dDay.title,
              meals: dDay.meals
            })))
          }
        }
      } catch (error) {
        console.error("Failed to load existing plan", error)
      } finally {
        setIsLoading(false)
      }
    }
    fetchExistingPlan()
  }, [id])

  // --- Handlers for Workouts ---
  const handleAddWorkoutDay = () => {
    const newDayNum = workoutDays.length + 1
    setWorkoutDays([...workoutDays, { dayNumber: newDayNum, title: `Day ${newDayNum} Workout`, isCompleted: false, exercises: [] }])
    setActiveWorkoutDayIndex(workoutDays.length)
  }

  const handleUpdateWorkoutDayTitle = (val) => {
    const newDays = [...workoutDays]
    newDays[activeWorkoutDayIndex].title = val
    setWorkoutDays(newDays)
  }

  const handleAddExercise = () => {
    const newDays = [...workoutDays]
    newDays[activeWorkoutDayIndex].exercises.push({ name: '', sets: 3, reps: 10, rest: 60 })
    setWorkoutDays(newDays)
  }

  const handleRemoveExercise = (idx) => {
    const newDays = [...workoutDays]
    newDays[activeWorkoutDayIndex].exercises.splice(idx, 1)
    setWorkoutDays(newDays)
  }

  const handleExerciseChange = (idx, field, value) => {
    const newDays = [...workoutDays]
    newDays[activeWorkoutDayIndex].exercises[idx][field] = value
    setWorkoutDays(newDays)
  }

  // --- Handlers for Diets ---
  const handleAddDietDay = () => {
    const newDayNum = dietDays.length + 1
    setDietDays([...dietDays, { dayNumber: newDayNum, title: `Day ${newDayNum} Diet`, meals: [] }])
    setActiveDietDayIndex(dietDays.length)
  }

  const handleUpdateDietDayTitle = (val) => {
    const newDays = [...dietDays]
    newDays[activeDietDayIndex].title = val
    setDietDays(newDays)
  }

  const handleAddMeal = () => {
    const newDays = [...dietDays]
    newDays[activeDietDayIndex].meals.push({ name: '', foods: '', calories: 0, protein: 0, carbs: 0, fat: 0 })
    setDietDays(newDays)
  }

  const handleRemoveMeal = (idx) => {
    const newDays = [...dietDays]
    newDays[activeDietDayIndex].meals.splice(idx, 1)
    setDietDays(newDays)
  }

  const handleMealChange = (idx, field, value) => {
    const newDays = [...dietDays]
    newDays[activeDietDayIndex].meals[idx][field] = value
    setDietDays(newDays)
  }

  // --- Save Handler ---
  const handleSavePlan = async () => {
    try {
      const formattedWorkouts = workoutDays.map(wDay => ({
        title: wDay.title,
        dayNumber: wDay.dayNumber,
        exercises: wDay.exercises.map(ex => ({
          name: ex.name,
          sets: `${ex.sets} Sets x ${ex.reps} Reps (Rest: ${ex.rest}s)`
        }))
      }))

      const formattedDiets = dietDays.map(dDay => ({
        title: dDay.title,
        dayNumber: dDay.dayNumber,
        meals: dDay.meals.map(m => ({
          name: m.name,
          foods: m.foods,
          calories: Number(m.calories) || 0,
          protein: Number(m.protein) || 0,
          carbs: Number(m.carbs) || 0,
          fat: Number(m.fat) || 0
        }))
      }))

      const formattedTargets = {
        calories: Number(nutritionTargets.calories) || 0,
        protein: Number(nutritionTargets.protein) || 0,
        carbs: Number(nutritionTargets.carbs) || 0,
        fat: Number(nutritionTargets.fat) || 0
      }

      const payload = {
        clientId: id,
        title: "Custom Assigned Plan",
        description: "Assigned by Trainer",
        type: "hybrid",
        startDate: new Date(),
        workouts: formattedWorkouts,
        diets: formattedDiets,
        nutritionTargets: formattedTargets
      }

      const res = await fetch(`${API}/workouts/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      })
      
      const data = await res.json()
      if (data.success) {
        setSaveNotice({ type: 'success', msg: 'Plan saved successfully!' })
        setTimeout(() => navigate('/trainer/clients'), 1000)
      } else {
        setSaveNotice({ type: 'error', msg: 'Error saving plan: ' + data.message })
      }
    } catch (error) {
      console.error("Save failed:", error)
      setSaveNotice({ type: 'error', msg: 'Something went wrong while saving!' })
    }
  }

  if (isLoading) {
    return (
      <div className="py-24 text-center text-xs text-ink-500 font-semibold">
        Loading client plan specifications...
      </div>
    )
  }

  const tabs = [
    { id: 'workout', label: 'Workout Program', icon: Dumbbell },
    { id: 'diet', label: 'Diet Protocols', icon: Salad },
    { id: 'nutrition', label: 'Macro Targets', icon: Target },
  ]

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20 pt-2">
      {saveNotice && (
        <div className={`p-4 rounded-tile flex items-center gap-3 text-xs font-semibold ${
          saveNotice.type === 'error' ? 'bg-red-50 text-[#B42318] border border-danger/20' : 'bg-emerald-50 text-[#067647] border border-success/20'
        }`}>
          {saveNotice.type === 'error' ? <AlertCircle size={15} /> : <Check size={15} />}
          <span>{saveNotice.msg}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => navigate('/trainer/clients')}
            className="btn-secondary p-2 rounded-full"
            aria-label="Back to Clients"
          >
            <ArrowLeft size={16} />
          </button>
          <PageHeader
            eyebrow="ATHLETIC CURRICULUM BUILDER"
            title="Plan Builder"
            callout={`Assigning custom programming for ${clientName}`}
          />
        </div>
        
        <button 
          onClick={handleSavePlan}
          className="btn-primary text-xs py-2.5 px-4 flex items-center gap-2 self-start sm:self-auto"
        >
          <Save size={15} /> Save & Deploy Plan
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-line gap-6 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`pb-3 text-xs font-bold uppercase tracking-wider transition-colors relative whitespace-nowrap flex items-center gap-2 ${
                isActive ? 'text-ink-950' : 'text-ink-500 hover:text-ink-950'
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
              {isActive && (
                <span className="absolute bottom-0 left-0 w-full h-0.5 bg-ink-950 rounded-full" />
              )}
            </button>
          )
        })}
      </div>

      {/* Builder Content Panel */}
      <div className="glass-l2 rounded-panel p-6 sm:p-8 space-y-6">
        {/* TAB 1: WORKOUT */}
        {activeTab === 'workout' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2 border-b border-line pb-4">
              {workoutDays.map((wDay, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveWorkoutDayIndex(idx)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                    activeWorkoutDayIndex === idx
                      ? 'bg-ink-950 text-white'
                      : 'bg-black/5 text-ink-700 hover:bg-black/10'
                  }`}
                >
                  Day {wDay.dayNumber}
                </button>
              ))}
              <button
                onClick={handleAddWorkoutDay}
                className="btn-secondary text-xs py-1 px-3 flex items-center gap-1"
              >
                <Plus size={12} /> Add Day
              </button>
            </div>

            {workoutDays[activeWorkoutDayIndex] && (
              <div className="space-y-5">
                <div>
                  <label className="eyebrow block mb-1 text-ink-700">Day Focus / Title</label>
                  <input
                    type="text"
                    value={workoutDays[activeWorkoutDayIndex].title}
                    onChange={(e) => handleUpdateWorkoutDayTitle(e.target.value)}
                    className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">
                      Exercise Breakdown
                    </h3>
                    <button
                      onClick={handleAddExercise}
                      className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1"
                    >
                      <Plus size={13} /> Add Exercise
                    </button>
                  </div>

                  {workoutDays[activeWorkoutDayIndex].exercises.map((ex, exIdx) => (
                    <div key={exIdx} className="glass-tile p-4 rounded-tile grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <div className="sm:col-span-5">
                        <label className="eyebrow block mb-1 text-ink-500">Exercise Name</label>
                        <input
                          type="text"
                          placeholder="e.g. Incline Dumbbell Press"
                          value={ex.name}
                          onChange={(e) => handleExerciseChange(exIdx, 'name', e.target.value)}
                          className="w-full h-10 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="eyebrow block mb-1 text-ink-500">Sets</label>
                        <input
                          type="number"
                          value={ex.sets}
                          onChange={(e) => handleExerciseChange(exIdx, 'sets', e.target.value)}
                          className="w-full h-10 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="eyebrow block mb-1 text-ink-500">Reps</label>
                        <input
                          type="number"
                          value={ex.reps}
                          onChange={(e) => handleExerciseChange(exIdx, 'reps', e.target.value)}
                          className="w-full h-10 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="eyebrow block mb-1 text-ink-500">Rest (s)</label>
                        <input
                          type="number"
                          value={ex.rest}
                          onChange={(e) => handleExerciseChange(exIdx, 'rest', e.target.value)}
                          className="w-full h-10 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-1 flex justify-end sm:pt-4">
                        <button
                          onClick={() => handleRemoveExercise(exIdx)}
                          className="text-ink-300 hover:text-[#B42318] p-2"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: DIET */}
        {activeTab === 'diet' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2 border-b border-line pb-4">
              {dietDays.map((dDay, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveDietDayIndex(idx)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                    activeDietDayIndex === idx
                      ? 'bg-ink-950 text-white'
                      : 'bg-black/5 text-ink-700 hover:bg-black/10'
                  }`}
                >
                  Day {dDay.dayNumber}
                </button>
              ))}
              <button
                onClick={handleAddDietDay}
                className="btn-secondary text-xs py-1 px-3 flex items-center gap-1"
              >
                <Plus size={12} /> Add Day
              </button>
            </div>

            {dietDays[activeDietDayIndex] && (
              <div className="space-y-5">
                <div>
                  <label className="eyebrow block mb-1 text-ink-700">Day Title</label>
                  <input
                    type="text"
                    value={dietDays[activeDietDayIndex].title}
                    onChange={(e) => handleUpdateDietDayTitle(e.target.value)}
                    className="w-full h-11 px-3 rounded-control text-xs font-semibold bg-white border border-black/15 text-ink-950 focus:outline-none focus:ring-2 focus:ring-ink-950/20"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">
                      Prescribed Meals
                    </h3>
                    <button
                      onClick={handleAddMeal}
                      className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1"
                    >
                      <Plus size={13} /> Add Meal
                    </button>
                  </div>

                  {dietDays[activeDietDayIndex].meals.map((meal, mIdx) => (
                    <div key={mIdx} className="glass-tile p-4 rounded-tile space-y-3">
                      <div className="flex items-center justify-between">
                        <input
                          type="text"
                          placeholder="Meal name (e.g. Post-Workout Lunch)"
                          value={meal.name}
                          onChange={(e) => handleMealChange(mIdx, 'name', e.target.value)}
                          className="h-10 px-3 rounded-control text-xs font-bold bg-white border border-black/15 text-ink-950 w-64"
                        />
                        <button
                          onClick={() => handleRemoveMeal(mIdx)}
                          className="text-ink-300 hover:text-[#B42318] p-1.5"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <div>
                        <input
                          type="text"
                          placeholder="Recommended foods (e.g. 200g Grilled Chicken, 150g Rice, Salad)"
                          value={meal.foods}
                          onChange={(e) => handleMealChange(mIdx, 'foods', e.target.value)}
                          className="w-full h-10 px-3 rounded-control text-xs font-medium bg-white border border-black/15 text-ink-950"
                        />
                      </div>

                      <div className="grid grid-cols-4 gap-3 text-xs">
                        <div>
                          <label className="eyebrow block mb-0.5 text-ink-500">Calories</label>
                          <input
                            type="number"
                            value={meal.calories}
                            onChange={(e) => handleMealChange(mIdx, 'calories', e.target.value)}
                            className="w-full h-9 px-2.5 rounded-control text-xs font-bold bg-white border border-black/15 text-ink-950"
                          />
                        </div>
                        <div>
                          <label className="eyebrow block mb-0.5 text-ink-500">Protein (g)</label>
                          <input
                            type="number"
                            value={meal.protein}
                            onChange={(e) => handleMealChange(mIdx, 'protein', e.target.value)}
                            className="w-full h-9 px-2.5 rounded-control text-xs font-bold bg-white border border-black/15 text-ink-950"
                          />
                        </div>
                        <div>
                          <label className="eyebrow block mb-0.5 text-ink-500">Carbs (g)</label>
                          <input
                            type="number"
                            value={meal.carbs}
                            onChange={(e) => handleMealChange(mIdx, 'carbs', e.target.value)}
                            className="w-full h-9 px-2.5 rounded-control text-xs font-bold bg-white border border-black/15 text-ink-950"
                          />
                        </div>
                        <div>
                          <label className="eyebrow block mb-0.5 text-ink-500">Fat (g)</label>
                          <input
                            type="number"
                            value={meal.fat}
                            onChange={(e) => handleMealChange(mIdx, 'fat', e.target.value)}
                            className="w-full h-9 px-2.5 rounded-control text-xs font-bold bg-white border border-black/15 text-ink-950"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: NUTRITION TARGETS */}
        {activeTab === 'nutrition' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-sm font-bold text-ink-950 uppercase tracking-wider mb-1">
                Daily Macro Targets
              </h2>
              <p className="text-xs text-ink-500 leading-relaxed">
                Set explicit daily caloric and macronutrient bounds for the client. The client's nutrition tracker will compute adherence against these numbers.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <div className="glass-tile p-4 rounded-tile">
                <label className="eyebrow block mb-1 text-ink-500">Target Calories</label>
                <div className="relative">
                  <input
                    type="number"
                    value={nutritionTargets.calories}
                    onChange={(e) => setNutritionTargets({...nutritionTargets, calories: e.target.value})}
                    placeholder="e.g. 2400"
                    className="w-full h-11 px-3 rounded-control text-sm font-bold bg-white border border-black/15 text-ink-950 focus:outline-none"
                  />
                  <span className="absolute right-3 top-3 text-[10px] font-bold text-ink-300">KCAL</span>
                </div>
              </div>

              <div className="glass-tile p-4 rounded-tile">
                <label className="eyebrow block mb-1 text-ink-500">Target Protein</label>
                <div className="relative">
                  <input
                    type="number"
                    value={nutritionTargets.protein}
                    onChange={(e) => setNutritionTargets({...nutritionTargets, protein: e.target.value})}
                    placeholder="e.g. 180"
                    className="w-full h-11 px-3 rounded-control text-sm font-bold bg-white border border-black/15 text-ink-950 focus:outline-none"
                  />
                  <span className="absolute right-3 top-3 text-[10px] font-bold text-ink-300">G</span>
                </div>
              </div>

              <div className="glass-tile p-4 rounded-tile">
                <label className="eyebrow block mb-1 text-ink-500">Target Carbs</label>
                <div className="relative">
                  <input
                    type="number"
                    value={nutritionTargets.carbs}
                    onChange={(e) => setNutritionTargets({...nutritionTargets, carbs: e.target.value})}
                    placeholder="e.g. 220"
                    className="w-full h-11 px-3 rounded-control text-sm font-bold bg-white border border-black/15 text-ink-950 focus:outline-none"
                  />
                  <span className="absolute right-3 top-3 text-[10px] font-bold text-ink-300">G</span>
                </div>
              </div>

              <div className="glass-tile p-4 rounded-tile">
                <label className="eyebrow block mb-1 text-ink-500">Target Fat</label>
                <div className="relative">
                  <input
                    type="number"
                    value={nutritionTargets.fat}
                    onChange={(e) => setNutritionTargets({...nutritionTargets, fat: e.target.value})}
                    placeholder="e.g. 65"
                    className="w-full h-11 px-3 rounded-control text-sm font-bold bg-white border border-black/15 text-ink-950 focus:outline-none"
                  />
                  <span className="absolute right-3 top-3 text-[10px] font-bold text-ink-300">G</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

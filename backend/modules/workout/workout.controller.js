import Plan from '../plans/plan.model.js'
import Workout from './workout.model.js'
import Diet from '../plans/diet.model.js'
import Trainer from '../trainers/trainer.model.js'
import User from '../users/user.model.js'

/**
 * createPlan — trainer creates a training plan for a client.
 * Validates required fields before writing to the DB.
 */
export const createPlan = async (req, res) => {
  try {
    const { clientId, title, description, type, startDate, workouts, nutritionTargets } = req.body
    const trainerId = req.user._id

    // Validate required fields
    if (!clientId || !title || !type || !startDate) {
      return res.status(400).json({ success: false, message: 'clientId, title, type, and startDate are required.' })
    }

    // Deactivate any existing active plans for this client
    await Plan.updateMany({ clientId, isActive: true }, { $set: { isActive: false } })

    const newPlan = await Plan.create({
      trainerId,
      clientId,
      title,
      description,
      type,
      startDate,
      nutritionTargets
    })

    if (workouts && workouts.length > 0) {
      const workoutDocs = workouts.map(w => ({
        planId: newPlan._id,
        clientId,
        title: w.title,
        dayNumber: w.dayNumber,
        exercises: w.exercises
      }))
      await Workout.insertMany(workoutDocs)
    }

    if (req.body.diets && req.body.diets.length > 0) {
      const dietDocs = req.body.diets.map(d => ({
        planId: newPlan._id,
        clientId,
        title: d.title,
        dayNumber: d.dayNumber,
        meals: d.meals
      }))
      await Diet.insertMany(dietDocs)
    }

    res.status(201).json({ success: true, message: 'Plan created successfully', planId: newPlan._id })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' })
  }
}

// 2. Get today's workout for a client (Client Dashboard)
export const getTodaysWorkout = async (req, res) => {
  try {
    const clientId = req.user._id
    
    const plan = await Plan.findOne({ clientId, isActive: true })
    if (!plan) return res.status(404).json({ success: false, message: 'No active plan found' })

    const workout = await Workout.findOne({ planId: plan._id, isCompleted: false }).sort({ dayNumber: 1 })
    
    let diet = null
    if (workout) {
      diet = await Diet.findOne({ planId: plan._id, dayNumber: workout.dayNumber })
    }
    
    res.status(200).json({ success: true, data: workout, diet: diet, plan: plan })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' })
  }
}

// 3. Toggle exercise done status (Client tick mark)
export const toggleExerciseStatus = async (req, res) => {
  try {
    const { workoutId, exerciseId } = req.body
    
    const workout = await Workout.findById(workoutId)
    if (!workout) return res.status(404).json({ success: false, message: 'Workout not found' })

    // SECURITY: Only the client this workout belongs to can toggle exercises
    if (workout.clientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied: this workout does not belong to you.' })
    }

    const exercise = workout.exercises.id(exerciseId)
    if (exercise) {
      exercise.isCompleted = !exercise.isCompleted
      workout.isCompleted = workout.exercises.every(ex => ex.isCompleted)
      await workout.save()
    }

    res.status(200).json({ success: true, data: workout })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' })
  }
}

// 4. Toggle meal done status (Client diet checkmark)
export const toggleMealStatus = async (req, res) => {
  try {
    const { dietId, mealId } = req.body
    
    const diet = await Diet.findById(dietId)
    if (!diet) return res.status(404).json({ success: false, message: 'Diet not found' })

    // SECURITY: Only the client this diet belongs to can toggle meals
    if (diet.clientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied: this diet does not belong to you.' })
    }

    const meal = diet.meals.id(mealId)
    if (!meal) return res.status(404).json({ success: false, message: 'Meal item not found' })
    
    meal.isCompleted = !meal.isCompleted
    diet.isCompleted = diet.meals.every(m => m.isCompleted)
    await diet.save()

    res.status(200).json({ success: true, data: diet })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' })
  }
}

// Client full plan (Client dashboard)
export const getFullPlan = async (req, res) => {
  try {
    const clientId = req.user._id;
    const plan = await Plan.findOne({ clientId, isActive: true }).sort({ createdAt: -1 });
    
    if (!plan) return res.status(200).json({ success: true, plan: null, workouts: [], diets: [] });

    const workouts = await Workout.find({ planId: plan._id }).sort({ dayNumber: 1 });
    const diets = await Diet.find({ planId: plan._id }).sort({ dayNumber: 1 });

    res.status(200).json({ success: true, plan, workouts, diets });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
}

/**
 * getClientPlan — trainer views a specific client's active plan.
 * SECURITY: verifies the trainer actually has this client assigned.
 */
export const getClientPlan = async (req, res) => {
  try {
    const { clientId } = req.params;
    const trainerId = req.user._id

    const trainerProfile = await Trainer.findOne({ userId: trainerId }).select('_id').lean()
    if (!trainerProfile) {
      return res.status(403).json({ success: false, message: 'Trainer profile not found.' })
    }
    const client = await User.findById(clientId).select('assignedTrainer').lean()
    if (!client || client.assignedTrainer?.toString() !== trainerProfile._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied: this client is not assigned to you.' })
    }

    const plan = await Plan.findOne({ clientId, isActive: true }).sort({ createdAt: -1 }).lean();
    if (!plan) return res.status(200).json({ success: true, data: null });

    const [workouts, diets] = await Promise.all([
      Workout.find({ planId: plan._id }).sort({ dayNumber: 1 }).lean(),
      Diet.find({ planId: plan._id }).sort({ dayNumber: 1 }).lean()
    ])
    
    res.status(200).json({ success: true, data: { plan, workouts, diets } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
}

/**
 * addClientCustomWorkoutDay — lets a client add and persist a custom workout day
 */
export const addClientCustomWorkoutDay = async (req, res) => {
  try {
    const clientId = req.user._id;
    const { title, dayNumber, exercises } = req.body;

    if (!title || !exercises || !Array.isArray(exercises) || exercises.length === 0) {
      return res.status(400).json({ success: false, message: 'Day title and at least one exercise are required.' });
    }

    let plan = await Plan.findOne({ clientId, isActive: true });
    if (!plan) {
      plan = await Plan.create({
        clientId,
        title: 'Personal Training Split',
        description: 'Self-directed training plan',
        type: 'custom',
        startDate: new Date(),
        isActive: true
      });
    }

    const newWorkout = await Workout.create({
      planId: plan._id,
      clientId,
      title: title.trim(),
      dayNumber: Number(dayNumber) || 1,
      exercises: exercises.map(ex => ({
        name: ex.name,
        sets: typeof ex.sets === 'string' ? ex.sets : `${ex.sets || 3} sets x ${ex.reps || '10-12'}`,
        weight: ex.weight || '',
        isCompleted: false
      }))
    });

    res.status(201).json({ success: true, workout: newWorkout });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
}

/**
 * getTrainerAssignedPlans — fetches all workout/hybrid plans assigned by the logged-in trainer
 */
export const getTrainerAssignedPlans = async (req, res) => {
  try {
    const trainerId = req.user._id

    const plans = await Plan.find({ trainerId, type: { $in: ['workout', 'hybrid'] } })
      .populate('clientId', 'name email avatar')
      .sort({ createdAt: -1 })

    res.json({ success: true, plans })
  } catch (error) {
    console.error('Error fetching trainer assigned plans:', error)
    res.status(500).json({ success: false, message: 'Server Error' })
  }
}

/**
 * getTrainerAssignedDietPlans — fetches all diet/hybrid plans assigned by the logged-in trainer
 */
export const getTrainerAssignedDietPlans = async (req, res) => {
  try {
    const trainerId = req.user._id

    const plans = await Plan.find({ trainerId, type: { $in: ['diet', 'hybrid'] } })
      .populate('clientId', 'name email avatar')
      .sort({ createdAt: -1 })

    res.json({ success: true, plans })
  } catch (error) {
    console.error('Error fetching trainer assigned diet plans:', error)
    res.status(500).json({ success: false, message: 'Server Error' })
  }
}

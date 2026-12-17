import ProgressLog from './progress.model.js';
import WorkoutLog from './workoutLog.model.js';
import CustomExercise from './customExercise.model.js';
import { PREDEFINED_EXERCISES } from './exerciseData.js';
import User from '../users/user.model.js';
import Trainer from '../trainers/trainer.model.js';
import escapeRegex from '../../utils/escapeRegex.js';

/**
 * logProgress — saves or updates a user's progress entry for a given date.
 */
export const logProgress = async (req, res) => {
  try {
    const userId = req.user._id;
    const { date, weight, bodyFat, measurements, strengthLog } = req.body;

    // Validate date format
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: 'A valid date in YYYY-MM-DD format is required.' });
    }

    // Validate weight if provided
    if (weight !== undefined) {
      const w = Number(weight);
      if (isNaN(w) || w <= 0 || w > 500) {
        return res.status(400).json({ success: false, message: 'weight must be a positive number (in kg).' });
      }
    }

    // Validate body fat if provided
    if (bodyFat !== undefined) {
      const bf = Number(bodyFat);
      if (isNaN(bf) || bf < 0 || bf > 100) {
        return res.status(400).json({ success: false, message: 'bodyFat must be between 0 and 100.' });
      }
    }

    // Validate strength log if provided
    if (strengthLog) {
      if (!strengthLog.exercise || String(strengthLog.exercise).trim() === '') {
        return res.status(400).json({ success: false, message: 'strengthLog.exercise name is required.' });
      }
      for (const field of ['weight', 'reps', 'sets']) {
        const val = Number(strengthLog[field]);
        if (isNaN(val) || val <= 0) {
          return res.status(400).json({ success: false, message: `strengthLog.${field} must be a positive number.` });
        }
      }
    }

    // Find existing log for this date, or create new
    let log = await ProgressLog.findOne({ user: userId, date });
    if (!log) {
      log = new ProgressLog({ user: userId, date });
    }

    if (weight !== undefined) log.weight = Number(weight);
    if (bodyFat !== undefined) log.bodyFat = Number(bodyFat);
    if (measurements) log.measurements = { ...log.measurements.toObject?.() || log.measurements, ...measurements };

    if (strengthLog) {
      const existingIndex = log.strengthLogs.findIndex(s => s.exercise === strengthLog.exercise);
      if (existingIndex > -1) {
        log.strengthLogs[existingIndex] = strengthLog;
      } else {
        log.strengthLogs.push(strengthLog);
      }
    }

    await log.save();
    res.status(200).json({ success: true, message: 'Progress logged successfully', log });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};

/**
 * getProgressHistory — returns all progress logs for the authenticated user.
 */
export const getProgressHistory = async (req, res) => {
  try {
    const userId = req.user._id;

    const [history, user, workouts] = await Promise.all([
      ProgressLog.find({ user: userId }).sort({ date: 1 }).limit(365).lean(),
      User.findById(userId).select('bodyMetrics measurements weightHistory').lean(),
      WorkoutLog.find({ user: userId }).sort({ date: 1 }).lean()
    ]);

    res.status(200).json({ 
      success: true, 
      history: history || [],
      userMetrics: user?.bodyMetrics || null,
      userMeasurements: user?.measurements || null,
      userWeightHistory: user?.weightHistory || [],
      workouts: workouts || []
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};

/**
 * getClientProgress — returns progress logs for a specific client.
 * SECURITY: Restricted to the trainer assigned to that specific client, or admin/manager.
 */
export const getClientProgress = async (req, res) => {
  try {
    const { clientId } = req.params;
    const reqUser = req.user;

    // Admin and manager have platform oversight
    if (reqUser.role === 'admin' || reqUser.role === 'manager') {
      const history = await ProgressLog.find({ user: clientId })
        .sort({ date: 1 })
        .limit(365)
        .lean();
      return res.status(200).json({ success: true, history });
    }

    // Trainers can only view clients assigned directly to them
    const trainerProfile = await Trainer.findOne({ userId: reqUser._id }).select('_id').lean();
    if (!trainerProfile) {
      return res.status(403).json({ success: false, message: 'Trainer profile not found.' });
    }

    const client = await User.findOne({ _id: clientId, assignedTrainer: trainerProfile._id }).select('_id').lean();
    if (!client) {
      return res.status(403).json({ success: false, message: 'Access denied: this client is not assigned to you.' });
    }

    const history = await ProgressLog.find({ user: clientId })
      .sort({ date: 1 })
      .limit(365)
      .lean();

    res.status(200).json({ success: true, history });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// HEVY-STYLE WORKOUT LOGGING & EXERCISE ANALYTICS CONTROLLER
// ─────────────────────────────────────────────────────────────────────────────

/**
 * saveWorkoutSession — logs a full session workout with set-by-set detail
 */
export const saveWorkoutSession = async (req, res) => {
  try {
    const userId = req.user._id;
    const { title, date, startTime, endTime, durationMinutes, exercises, notes } = req.body;

    if (!exercises || !Array.isArray(exercises) || exercises.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one exercise is required to log a workout.' });
    }

    const sessionDate = date || new Date().toISOString().split('T')[0];

    let totalVolume = 0;
    let totalSets = 0;
    const prBadges = [];

    // Query past workouts for PR comparison (lean projection for memory efficiency)
    const pastLogs = await WorkoutLog.find({ user: userId })
      .select('exercises.name exercises.best1RM')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const processedExercises = exercises.map(ex => {
      let exVol = 0;
      let exBest1RM = 0;
      let exMaxWeight = 0;

      const processedSets = (ex.sets || []).map((s, idx) => {
        const weight = Number(s.weight) || 0;
        const reps = Number(s.reps) || 0;
        const isCompleted = Boolean(s.isCompleted);

        if (isCompleted) {
          totalSets++;
          const setVol = weight * reps;
          exVol += setVol;
          totalVolume += setVol;

          const est1RM = reps === 1 
            ? weight 
            : (reps > 1 && reps <= 10) 
              ? Math.round(weight * (1 + reps / 30)) 
              : reps > 10 
                ? Math.round((100 * weight) / (48.8 + 53.8 * Math.exp(-0.075 * reps))) 
                : weight;
          if (est1RM > exBest1RM) exBest1RM = est1RM;
          if (weight > exMaxWeight) exMaxWeight = weight;
        }

        return {
          setNumber: s.setNumber || idx + 1,
          weight,
          reps,
          rpe: s.rpe ? Number(s.rpe) : undefined,
          isCompleted,
          previous: s.previous || '-'
        };
      });

      // PR detection logic
      if (exBest1RM > 0) {
        let prevMax1RM = 0;
        for (const past of pastLogs) {
          const pastEx = past.exercises?.find(e => e.name?.toLowerCase() === ex.name?.toLowerCase());
          if (pastEx && pastEx.best1RM > prevMax1RM) {
            prevMax1RM = pastEx.best1RM;
          }
        }

        if (prevMax1RM > 0 && exBest1RM > prevMax1RM) {
          prBadges.push(`${ex.name}: New 1RM PR of ${exBest1RM} kg (+${exBest1RM - prevMax1RM} kg)!`);
        } else if (prevMax1RM === 0 && exBest1RM > 0 && pastLogs.length > 0) {
          prBadges.push(`${ex.name}: Record 1RM set at ${exBest1RM} kg!`);
        }
      }

      return {
        exerciseId: ex.exerciseId || ex.id,
        name: ex.name,
        muscle: ex.muscle || 'General',
        equipment: ex.equipment || 'Barbell',
        sets: processedSets,
        best1RM: exBest1RM,
        totalExerciseVolume: exVol
      };
    });

    const newWorkout = new WorkoutLog({
      user: userId,
      title: title || 'Workout',
      date: sessionDate,
      startTime: startTime || new Date(),
      endTime: endTime || new Date(),
      durationMinutes: Number(durationMinutes) || 0,
      totalVolume,
      totalSets,
      exercises: processedExercises,
      notes: notes || '',
      prBadges
    });

    await newWorkout.save();

    // BACKWARD COMPATIBILITY: Sync with ProgressLog strengthLogs
    try {
      let progressLog = await ProgressLog.findOne({ user: userId, date: sessionDate });
      if (!progressLog) {
        progressLog = new ProgressLog({ user: userId, date: sessionDate });
      }

      for (const ex of processedExercises) {
        const completedSets = ex.sets.filter(s => s.isCompleted);
        if (completedSets.length > 0) {
          const maxSet = completedSets.reduce((prev, curr) => (curr.weight > prev.weight ? curr : prev), completedSets[0]);
          const existingIdx = progressLog.strengthLogs.findIndex(s => s.exercise?.toLowerCase() === ex.name?.toLowerCase());
          const strengthEntry = {
            exercise: ex.name,
            weight: maxSet.weight,
            reps: maxSet.reps,
            sets: completedSets.length,
            estimated1RM: ex.best1RM,
            volume: ex.totalExerciseVolume
          };

          if (existingIdx > -1) {
            progressLog.strengthLogs[existingIdx] = strengthEntry;
          } else {
            progressLog.strengthLogs.push(strengthEntry);
          }
        }
      }
      await progressLog.save();
    } catch (compatErr) {
      console.warn('ProgressLog sync note:', compatErr.message);
    }

    res.status(201).json({ success: true, message: 'Workout logged successfully!', workout: newWorkout, prBadges });
  } catch (error) {
    console.error('Error logging workout session:', error);
    res.status(500).json({ success: false, message: 'Server error logging workout' });
  }
};

/**
 * getWorkoutSessions — returns recent workout logs for the authenticated client
 */
export const getWorkoutSessions = async (req, res) => {
  try {
    const userId = req.user._id;
    const workouts = await WorkoutLog.find({ user: userId })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.status(200).json({ success: true, workouts });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error retrieving workouts' });
  }
};

/**
 * deleteWorkoutSession — deletes a specific workout session
 */
export const deleteWorkoutSession = async (req, res) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;
    const deleted = await WorkoutLog.findOneAndDelete({ _id: id, user: userId });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Workout log not found or unauthorized' });
    }
    res.status(200).json({ success: true, message: 'Workout log deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error deleting workout' });
  }
};

/**
 * getExercises — returns predefined exercises combined with user custom exercises
 */
export const getExercises = async (req, res) => {
  try {
    const userId = req.user._id;
    const custom = await CustomExercise.find({ user: userId }).lean();

    const customMapped = custom.map(c => ({
      id: c._id.toString(),
      name: c.name,
      muscle: c.muscle,
      primaryMuscle: c.muscle,
      secondaryMuscles: 'Custom movement',
      equipment: c.equipment,
      instructions: ['Perform repetitions with steady tempo and full range of motion.'],
      isCustom: true
    }));

    res.status(200).json({
      success: true,
      exercises: [...PREDEFINED_EXERCISES, ...customMapped]
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error retrieving exercises' });
  }
};

/**
 * createCustomExercise — allows user to add a new custom movement
 */
export const createCustomExercise = async (req, res) => {
  try {
    const userId = req.user._id;
    const { name, muscle, equipment } = req.body;

    if (!name || !muscle || !equipment) {
      return res.status(400).json({ success: false, message: 'Name, muscle, and equipment are required.' });
    }

    const trimmedName = name.trim();
    const existsPredefined = PREDEFINED_EXERCISES.some(e => e.name.toLowerCase() === trimmedName.toLowerCase());
    if (existsPredefined) {
      return res.status(400).json({ success: false, message: 'An exercise with this name already exists in the library.' });
    }

    const existingCustom = await CustomExercise.findOne({ user: userId, name: new RegExp(`^${trimmedName}$`, 'i') });
    if (existingCustom) {
      return res.status(400).json({ success: false, message: 'You already added a custom exercise with this name.' });
    }

    const created = await CustomExercise.create({
      user: userId,
      name: trimmedName,
      muscle,
      equipment
    });

    res.status(201).json({
      success: true,
      message: 'Custom exercise created!',
      exercise: {
        id: created._id.toString(),
        name: created.name,
        muscle: created.muscle,
        equipment: created.equipment,
        isCustom: true
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error creating custom exercise' });
  }
};

/**
 * getExerciseAnalytics — returns all-time PRs, stats, and historical sets for a selected exercise
 */
export const getExerciseAnalytics = async (req, res) => {
  try {
    const userId = req.user._id;
    const exerciseName = decodeURIComponent(req.params.name);

    const safeRegex = new RegExp(`^${escapeRegex(exerciseName)}$`, 'i');

    const workouts = await WorkoutLog.find({
      user: userId,
      'exercises.name': { $regex: safeRegex }
    }).sort({ date: -1, createdAt: -1 }).lean();

    let maxWeight = 0;
    let best1RM = 0;
    let bestVolume = 0;
    const history = [];

    workouts.forEach(w => {
      const ex = w.exercises?.find(e => e.name?.toLowerCase() === exerciseName.toLowerCase());
      if (ex && Array.isArray(ex.sets)) {
        let sessionMax = 0;
        let sessionVol = 0;

        ex.sets.forEach(s => {
          const wNum = Number(s.weight) || 0;
          const rNum = Number(s.reps) || 0;
          if (wNum > maxWeight) maxWeight = wNum;
          if (wNum > sessionMax) sessionMax = wNum;
          if (s.isCompleted || (wNum > 0 && rNum > 0)) {
            sessionVol += wNum * rNum;
          }
        });

        if (ex.best1RM > best1RM) best1RM = ex.best1RM;
        if (sessionVol > bestVolume) bestVolume = sessionVol;

        history.push({
          workoutId: w._id,
          workoutTitle: w.title || 'Workout Session',
          date: w.date,
          sessionMaxWeight: sessionMax,
          sets: ex.sets,
          best1RM: ex.best1RM || 0,
          totalExerciseVolume: sessionVol
        });
      }
    });

    res.status(200).json({
      success: true,
      stats: {
        exerciseName,
        maxWeight,
        best1RM,
        bestVolume,
        timesPerformed: history.length,
        history
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error retrieving exercise analytics' });
  }
};

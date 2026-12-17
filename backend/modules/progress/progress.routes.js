import express from 'express';
import { protect, restrictTo, requireApprovedTrainer } from '../../middleware/authenticate.js';
import { validate, z, objectId, idParam, text, isoDate } from '../../middleware/validate.js';
import { writeLimiter } from '../../middleware/rateLimits.js';
import {
  logProgress,
  getProgressHistory,
  getClientProgress,
  saveWorkoutSession,
  getWorkoutSessions,
  deleteWorkoutSession,
  getExercises,
  createCustomExercise,
  getExerciseAnalytics
} from './progress.controller.js';

const router = express.Router();
router.use(protect);

const n = (min, max) => z.coerce.number().min(min).max(max);
const self = restrictTo('user', 'trainer', 'wellness_coach');

const setSchema = z.object({
  setNumber: n(1, 50).optional(),
  weight: n(0, 1000).default(0),
  reps: n(0, 1000).default(0),
  rpe: n(1, 10).optional().nullable(),
  isCompleted: z.boolean().default(false),
  previous: z.string().max(40).optional()
});
const workoutSchema = z.object({
  title: text(80, 1).optional(),
  date: isoDate.optional(),
  startTime: z.coerce.date().optional(),
  endTime: z.coerce.date().optional(),
  notes: z.string().max(2000).optional(),
  exercises: z.array(z.object({
    exerciseId: z.string().max(80).optional(),
    id: z.string().max(80).optional(),
    name: text(100, 1),
    muscle: text(40).optional(),
    equipment: text(40).optional(),
    sets: z.array(setSchema).max(50).default([])
  })).min(1, 'Add at least one exercise before saving').max(40)
});

const measurementKeys = ['chest', 'waist', 'hips', 'thigh', 'arm', 'neck'];
const progressSchema = z.object({
  date: isoDate,
  weight: n(20, 400).optional(),
  bodyFat: n(1, 75).optional(),
  measurements: z.object(Object.fromEntries(measurementKeys.map(k => [k, n(5, 300).optional()]))).optional(),
  strengthLog: z.object({ exercise: text(100, 1), weight: n(0.5, 1000), reps: n(1, 100), sets: n(1, 50) }).optional()
});

// Own workout log
router.post('/workouts', self, writeLimiter, validate({ body: workoutSchema }), saveWorkoutSession);
router.get('/workouts', self, getWorkoutSessions);
router.delete('/workouts/:id', self, validate({ params: idParam }), deleteWorkoutSession);

// Exercise catalogue and analytics
router.get('/exercises', self, getExercises);
router.post('/exercises/custom', self, writeLimiter, validate({
  body: z.object({
    name: text(60, 2),
    muscle: z.enum(['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Full Body', 'Cardio', 'Other']),
    equipment: z.enum(['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight', 'Kettlebell', 'Other'])
  })
}), createCustomExercise);
router.get('/exercise-stats/:name', self, validate({ params: z.object({ name: text(100, 1) }) }), getExerciseAnalytics);

// Own body check-ins
router.post('/', self, writeLimiter, validate({ body: progressSchema }), logProgress);
router.get('/', self, getProgressHistory);

// A coach reading their own client's progress (must stay below the explicit paths)
router.get('/:clientId', restrictTo('trainer', 'wellness_coach'), requireApprovedTrainer, validate({ params: z.object({ clientId: objectId }) }), getClientProgress);

export default router;

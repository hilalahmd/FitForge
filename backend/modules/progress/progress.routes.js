import express from 'express';
import { protect } from '../../middleware/authenticate.js';
import { restrictTo } from '../../middleware/authorize.js';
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

// ── WORKOUT SESSIONS (HEVY LOGGING) ──
router.post('/workouts', protect, saveWorkoutSession);
router.get('/workouts', protect, getWorkoutSessions);
router.delete('/workouts/:id', protect, deleteWorkoutSession);

// ── EXERCISE CATALOG & ANALYTICS ──
router.get('/exercises', protect, getExercises);
router.post('/exercises/custom', protect, createCustomExercise);
router.get('/exercise-stats/:name', protect, getExerciseAnalytics);

// ── BODY METRICS & MEASUREMENTS (LEGACY PROGRESS) ──
router.post('/', protect, logProgress);
router.get('/', protect, getProgressHistory);

// ── TRAINER ACCESS (Must be below explicit paths) ──
router.get('/:clientId', protect, restrictTo('trainer', 'wellness_coach', 'admin'), getClientProgress);

export default router;

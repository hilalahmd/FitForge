import mongoose from 'mongoose';

const workoutSetSchema = new mongoose.Schema({
  setNumber: { type: Number, required: true },
  weight: { type: Number, default: 0 },
  reps: { type: Number, default: 0 },
  rpe: { type: Number },
  isCompleted: { type: Boolean, default: false },
  previous: { type: String, default: '-' }
}, { _id: false });

const loggedExerciseSchema = new mongoose.Schema({
  exerciseId: { type: String },
  name: { type: String, required: true },
  muscle: { type: String, default: 'General' },
  equipment: { type: String, default: 'Barbell' },
  sets: [workoutSetSchema],
  best1RM: { type: Number, default: 0 },
  totalExerciseVolume: { type: Number, default: 0 }
}, { _id: false });

const workoutLogSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, default: 'Workout' },
  date: { type: String, required: true }, // Format: YYYY-MM-DD
  startTime: { type: Date },
  endTime: { type: Date },
  durationMinutes: { type: Number, default: 0 },
  totalVolume: { type: Number, default: 0 },
  totalSets: { type: Number, default: 0 },
  exercises: [loggedExerciseSchema],
  notes: { type: String, default: '' },
  prBadges: [{ type: String }]
}, { timestamps: true });

workoutLogSchema.index({ user: 1, createdAt: -1 });
workoutLogSchema.index({ user: 1, date: -1 });
workoutLogSchema.index({ user: 1, 'exercises.name': 1 });

export default mongoose.model('WorkoutLog', workoutLogSchema);

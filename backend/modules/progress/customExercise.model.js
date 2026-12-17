import mongoose from 'mongoose';

const customExerciseSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true },
  muscle: { 
    type: String, 
    required: true,
    enum: ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Full Body', 'Cardio', 'Other']
  },
  equipment: { 
    type: String, 
    required: true,
    enum: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight', 'Kettlebell', 'Other']
  }
}, { timestamps: true });

customExerciseSchema.index({ user: 1, name: 1 }, { unique: true });

export default mongoose.model('CustomExercise', customExerciseSchema);

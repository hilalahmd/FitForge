import mongoose from 'mongoose';

export const MEAL_SLOTS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];

const MealItemSchema = new mongoose.Schema({
  name: { type: String, required: true, maxlength: 100 },
  calories: { type: Number, required: true },
  protein: { type: Number, required: true },
  carbs: { type: Number, required: true },
  fat: { type: Number, required: true }
});

const MealSchema = new mongoose.Schema({
  name: { type: String, required: true }, // e.g., 'Breakfast', 'Lunch', 'Dinner', 'Snacks'
  items: [MealItemSchema]
});

const NutritionLogSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true }, // format: 'YYYY-MM-DD'
  meals: [MealSchema],
  waterIntake: { type: Number, default: 0 }, // in ml
  waterGoal: { type: Number, default: 3000 }
  // Calorie/macro targets live on the coach's plan (nutritionTargets) or the user's
  // bodyMetrics.calorieTarget; a per-day default here only looked like a real target.
}, { timestamps: true });

// Ensure one log per user per date
NutritionLogSchema.index({ user: 1, date: 1 }, { unique: true });

const NutritionLog = mongoose.models.NutritionLog || mongoose.model('NutritionLog', NutritionLogSchema);

export default NutritionLog;

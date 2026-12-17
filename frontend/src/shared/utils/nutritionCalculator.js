/**
 * Calculates Total Daily Energy Expenditure (TDEE) and dynamic macro targets
 * based on user body metrics and goals.
 *
 * @param {Object} user - The user object from AuthContext
 * @returns {Object} - { targetCalories, targetProtein, targetCarbs, targetFat }
 */
export const calculateDynamicTargets = (user) => {
  // Safe defaults if metrics are missing
  const defaultTargets = {
    targetCalories: 0,
    targetProtein: 0,
    targetCarbs: 0,
    targetFat: 0
  }

  if (!user || !user.bodyMetrics) return defaultTargets

  const { weight, height, age, gender, activityLevel, goal } = user.bodyMetrics

  // Need at least weight and height to do a proper calculation
  if (!weight || !height) return defaultTargets

  const userAge = age || 25
  const userGender = (gender || 'male').toLowerCase()

  // 1. Calculate BMR (Mifflin-St Jeor)
  let bmr
  if (userGender === 'female') {
    bmr = (10 * weight) + (6.25 * height) - (5 * userAge) - 161
  } else {
    bmr = (10 * weight) + (6.25 * height) - (5 * userAge) + 5
  }

  // 2. Activity Multiplier
  let activityMultiplier = 1.2 // sedentary default
  const act = (activityLevel || '').toLowerCase()
  if (act.includes('light')) activityMultiplier = 1.375
  else if (act.includes('moderate')) activityMultiplier = 1.55
  else if (act.includes('very') || act.includes('high')) activityMultiplier = 1.725
  
  const tdee = bmr * activityMultiplier

  // 3. Goal Adjustments
  const userGoal = (goal || 'maintain').toLowerCase()
  let targetCalories = tdee
  let proteinPerKg = 1.8
  let fatPerKg = 1.0

  // Profile and diet generator store 'gain' | 'loss' | 'maintain'; older data uses free text.
  if (userGoal === 'gain' || userGoal.includes('muscle') || userGoal.includes('build') || userGoal.includes('bulk')) {
    targetCalories = tdee + Math.min(400, tdee * 0.15)
    proteinPerKg = 2.0 // High protein for building
    fatPerKg = 1.0
  } else if (userGoal.includes('loss') || userGoal.includes('lose') || userGoal.includes('cut')) {
    // Moderate deficit: at most 20% of TDEE (and never more than 500 kcal)
    targetCalories = tdee - Math.min(500, tdee * 0.2)
    proteinPerKg = 2.0 // Higher protein to preserve muscle in deficit
    fatPerKg = 0.8 // Lower fat in deficit
  }

  // Never suggest an intake below common unsupervised minimums.
  const floor = userGender === 'female' ? 1200 : 1500
  targetCalories = Math.max(targetCalories, Math.min(floor, tdee))

  // Calculate Macros in Grams; keep at least ~40% of calories for carbohydrate by trimming
  // protein/fat proportionally on small calorie budgets.
  let targetProtein = weight * proteinPerKg
  let targetFat = weight * fatPerKg
  const pfBudget = targetCalories * 0.6
  const pfCals = targetProtein * 4 + targetFat * 9
  if (pfCals > pfBudget) {
    const scale = pfBudget / pfCals
    targetProtein *= scale
    targetFat *= scale
  }
  
  // Carbs fill the remaining calories
  // Protein = 4 kcal/g, Fat = 9 kcal/g, Carb = 4 kcal/g
  const proteinCals = targetProtein * 4
  const fatCals = targetFat * 9
  const remainingCals = targetCalories - proteinCals - fatCals
  
  const targetCarbs = Math.max(0, remainingCals / 4) // Prevent negative carbs

  return {
    targetCalories: Math.round(targetCalories),
    targetProtein: Math.round(targetProtein),
    targetFat: Math.round(targetFat),
    targetCarbs: Math.round(targetCarbs)
  }
}

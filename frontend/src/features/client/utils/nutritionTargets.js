import { calculateDynamicTargets } from '../../../shared/utils/nutritionCalculator'

/**
 * Daily targets shown next to the nutrition log, from the most authoritative real source:
 *   1. `coach`    — the active plan's nutritionTargets (set by the coach)
 *   2. `profile`  — bodyMetrics.calorieTarget (saved by the diet generator or the profile)
 *   3. `estimate` — computed from the user's own height/weight/age/goal
 *   4. `none`     — nothing to go on; the UI shows "no target" instead of a made-up number
 */
export function resolveTargets(user, plan) {
  const pt = plan?.nutritionTargets || {}
  if (pt.calories || pt.protein || pt.carbs || pt.fat) {
    return { source: 'coach', calories: pt.calories || 0, protein: pt.protein || 0, carbs: pt.carbs || 0, fat: pt.fat || 0 }
  }
  const est = calculateDynamicTargets(user)
  const saved = Number(user?.bodyMetrics?.calorieTarget) || 0
  if (saved) {
    return { source: 'profile', calories: saved, protein: est.targetProtein, carbs: est.targetCarbs, fat: est.targetFat }
  }
  if (est.targetCalories > 0) {
    return { source: 'estimate', calories: est.targetCalories, protein: est.targetProtein, carbs: est.targetCarbs, fat: est.targetFat }
  }
  return { source: 'none', calories: 0, protein: 0, carbs: 0, fat: 0 }
}

export const TARGET_SOURCE_LABEL = {
  coach: 'Set by your coach',
  profile: 'From your saved calorie target',
  estimate: 'Estimated from your body metrics',
  none: 'No target set'
}

import { apiClient } from '../../../shared/utils/api'

/**
 * Daily nutrition log (`/api/nutrition`). `date` is a YYYY-MM-DD day in the user's own
 * time zone. Every function resolves to the day's log and throws `ApiError` on failure.
 *
 * Meal slots by index: 0 Breakfast, 1 Lunch, 2 Dinner, 3 Snacks.
 */

/** Reading never creates a log: a missing day comes back empty with `persisted: false`. */
export const getDailyLog = async (date) => {
  const { data } = await apiClient.get(`/nutrition/${date}`)
  return data.log
}

/** item = { name, calories, protein, carbs, fat } (all required). */
export const addMealItem = async (date, mealIndex, item) => {
  const { data } = await apiClient.post(`/nutrition/${date}/meal/${mealIndex}`, item)
  return data.log
}

export const removeMealItem = async (date, mealIndex, itemId) => {
  const { data } = await apiClient.delete(`/nutrition/${date}/meal/${mealIndex}/${itemId}`)
  return data.log
}

/** `amount` is the day's total in ml, not an increment. */
export const updateWaterIntake = async (date, amount) => {
  const { data } = await apiClient.put(`/nutrition/${date}/water`, { amount })
  return data.log
}

/** `goal` in ml, 500 to 10000. */
export const updateWaterGoal = async (date, goal) => {
  const { data } = await apiClient.put(`/nutrition/${date}/water-goal`, { goal })
  return data.log
}

/** Sums calories and macros over every item of a log. */
export const logTotals = (log) => {
  const totals = { calories: 0, protein: 0, carbs: 0, fat: 0 }
  for (const meal of log?.meals || []) {
    for (const item of meal.items || []) {
      totals.calories += Number(item.calories) || 0
      totals.protein += Number(item.protein) || 0
      totals.carbs += Number(item.carbs) || 0
      totals.fat += Number(item.fat) || 0
    }
  }
  return {
    calories: Math.round(totals.calories),
    protein: Math.round(totals.protein),
    carbs: Math.round(totals.carbs),
    fat: Math.round(totals.fat)
  }
}

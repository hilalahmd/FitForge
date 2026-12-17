import API from '../../../shared/utils/api'

const API_URL = `${API}/nutrition`

export const getDailyLog = async (date) => {
  const res = await fetch(`${API_URL}/${date}`, {
    credentials: 'include'
  })
  return res.json()
}

export const addMealItem = async (date, mealIndex, itemData) => {
  const res = await fetch(`${API_URL}/${date}/meal/${mealIndex}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(itemData),
    credentials: 'include'
  })
  return res.json()
}

export const updateWaterIntake = async (date, amount) => {
  const res = await fetch(`${API_URL}/${date}/water`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount }),
    credentials: 'include'
  })
  return res.json()
}

export const updateWaterGoal = async (date, goal) => {
  const res = await fetch(`${API_URL}/${date}/water-goal`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ goal }),
    credentials: 'include'
  })
  return res.json()
}

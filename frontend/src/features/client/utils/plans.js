/**
 * Client plans as the API defines them (docs/api-reference.md, sections 1.7, 1.8, 2.15).
 * A paid plan is a one-time payment for 30 days with the coach you choose; it does not
 * renew automatically. Prices are set by each coach, above the platform minimums.
 */

export const PERIOD_DAYS = 30
export const MIN_PRICE = { wellness: 999, personal_training: 2499 }

const row = (text, included) => ({ text, included })

export const PLANS = {
  free: {
    id: 'free',
    name: 'Free',
    tagline: 'Self-guided tools, no coach',
    summary: 'Log your workouts, meals and progress, and generate AI diet plans on your own.',
    fromPrice: 0,
    features: [
      row('AI diet plan generator (3 per month)', true),
      row('Workout logger, progress and nutrition log', true),
      row('AI physique preview (5 per day)', true),
      row('A dedicated coach and coach chat', false),
      row('AI food photo scanner and AI assistant', false),
      row('Live video sessions', false)
    ]
  },
  wellness: {
    id: 'wellness',
    name: 'Wellness',
    tagline: 'Your own coach, plans and chat',
    summary: 'A coach of your choice builds your workout and diet plans and answers you in chat.',
    fromPrice: MIN_PRICE.wellness,
    features: [
      row('Everything in Free', true),
      row('A dedicated coach you choose', true),
      row('Chat with your coach', true),
      row('Workout and diet plans built by your coach', true),
      row('AI food photo scanner (25 per day)', true),
      row('AI fitness assistant (60 messages per day)', true),
      row('AI diet plan generator (30 per month)', true),
      row('Live video sessions', false)
    ]
  },
  personal_training: {
    id: 'personal_training',
    name: 'Personal Training',
    tagline: 'Everything in Wellness, plus live sessions',
    summary: 'Train live over video with a personal trainer in the time slots they open.',
    fromPrice: MIN_PRICE.personal_training,
    features: [
      row('Everything in Wellness', true),
      row('Live video sessions with your trainer', true),
      row('Book from your trainer’s open time slots', true),
      row('Up to 3 upcoming bookings at a time', true)
    ]
  }
}

export const PLAN_ORDER = ['free', 'wellness', 'personal_training']

/** Accepts 'free' | 'wellness' | 'personal_training' (and the old 'pt'); anything else is null. */
export const normalizePlan = (value) => {
  if (value === 'pt') return 'personal_training'
  return Object.prototype.hasOwnProperty.call(PLANS, value) ? value : null
}

export const isObjectId = (value) => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value)

export const formatINR = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`

/** A coach's listed monthly price for a plan, or null when the coach does not sell it. */
export const coachPrice = (coach, plan) => {
  if (!coach || !(coach.plans || []).includes(plan)) return null
  return plan === 'personal_training' ? coach.pricing?.personalTrainingMonthly ?? null : coach.pricing?.wellnessMonthly ?? null
}

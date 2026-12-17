import { Dumbbell } from 'lucide-react'
import PlanList from '../components/PlanList'

const COPY = {
  eyebrow: 'PROGRAMMING',
  title: 'Workout Plans',
  callout: 'Workout and combined plans you have built for your clients',
  newLabel: 'New Workout Plan',
  emptyTitle: 'No workout plans yet',
  emptyText: 'Build a day-by-day training plan and assign it to one of your clients.'
}

export default function WorkoutPlansPage() {
  return <PlanList kind="workout" endpoint="/workouts/my-assigned-plans" icon={Dumbbell} copy={COPY} />
}

import { Salad } from 'lucide-react'
import PlanList from '../components/PlanList'

const COPY = {
  eyebrow: 'NUTRITION',
  title: 'Diet Plans',
  callout: 'Diet and combined plans you have built for your clients',
  newLabel: 'New Diet Plan',
  emptyTitle: 'No diet plans yet',
  emptyText: 'Design daily meals with calorie and macro targets and assign them to one of your clients.'
}

export default function DietPlansPage() {
  return <PlanList kind="diet" endpoint="/workouts/my-assigned-diet-plans" icon={Salad} copy={COPY} />
}

import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Video, Zap, Award, CheckCircle2, CalendarClock, UserCheck } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../../../shared/context/AuthContext'
import { apiClient } from '../../../shared/utils/api'
import { homePathFor, loginPathWithReturn } from '../../../shared/utils/navigation'
import { LabelBox, PlusChip } from '../../../shared/components/EditorialPrimitives'
import { PLANS, PLAN_ORDER, PERIOD_DAYS, isObjectId, formatINR, coachPrice } from '../utils/plans'

const ICONS = { free: Zap, wellness: Award, personal_training: Video }
const BROWSE_ROUTE = { wellness: '/trainers', personal_training: '/trainers?type=trainer' }

export default function PricingSection() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const rawTrainerId = searchParams.get('trainerId')
  const trainerId = isObjectId(rawTrainerId) ? rawTrainerId : null
  const [selectedPlanId, setSelectedPlanId] = useState('wellness')
  const [coach, setCoach] = useState(null)

  // Arriving from a coach profile (?trainerId=…): show that coach's real prices and plans.
  useEffect(() => {
    if (!trainerId) return undefined
    const controller = new AbortController()
    apiClient.get(`/trainers/${trainerId}`, { signal: controller.signal })
      .then(({ data }) => setCoach(data.data || null))
      .catch(() => setCoach(null))
    return () => controller.abort()
  }, [trainerId])

  const plans = PLAN_ORDER.map(id => PLANS[id])
  const activePlan = PLANS[selectedPlanId] || PLANS.wellness
  const isClient = user?.role === 'user'

  const priceFor = (plan) => {
    if (plan.id === 'free') return { amount: 0, prefix: null, offered: true }
    if (coach) {
      const price = coachPrice(coach, plan.id)
      return price == null ? { amount: null, prefix: null, offered: false } : { amount: price, prefix: coach.name, offered: true }
    }
    return { amount: plan.fromPrice, prefix: 'From', offered: true }
  }

  const activePrice = priceFor(activePlan)

  const cta = (() => {
    if (activePlan.id === 'free') {
      return user ? { text: 'Go to dashboard', to: homePathFor(user) } : { text: 'Create a free account', to: '/auth/register' }
    }
    if (user && !isClient) {
      return { text: 'Go to dashboard', to: homePathFor(user), note: 'Coaching plans are bought from a client account.' }
    }
    if (coach && activePrice.offered) {
      const checkout = `/dashboard/subscription?trainerId=${coach._id}&plan=${activePlan.id}`
      return { text: `Choose ${activePlan.name} with ${coach.name.split(' ')[0]}`, to: user ? checkout : loginPathWithReturn(checkout) }
    }
    if (coach && !activePrice.offered) {
      return { text: 'Browse personal trainers', to: BROWSE_ROUTE.personal_training, note: `${coach.name} offers the Wellness plan only.` }
    }
    return { text: activePlan.id === 'personal_training' ? 'Browse personal trainers' : 'Browse coaches', to: BROWSE_ROUTE[activePlan.id] }
  })()

  return (
    <section className="w-full h-full flex flex-col justify-center items-center bg-transparent text-[#0B0B0C] px-4 sm:px-6 lg:px-8 py-3 overflow-hidden relative z-20 font-sans">
      <div className="max-w-6xl w-full mx-auto flex flex-col justify-between h-full max-h-[94vh] relative z-10 py-1">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0 pb-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#55595F] block mb-1">
              {coach ? `PLANS WITH ${coach.name.toUpperCase()}` : 'MEMBERSHIP PLANS'}
            </span>
            <h2 className="text-xl sm:text-3xl font-black font-syne uppercase tracking-tight text-[#0B0B0C]">
              CHOOSE YOUR <span className="text-[#55595F]">PLAN</span>
            </h2>
          </div>
          <p className="text-xs text-[#55595F] font-medium max-w-xs text-center sm:text-right">
            Paid plans cover {PERIOD_DAYS} days with the coach you choose. Prices are set by each coach.
          </p>
        </div>

        {/* Split Layout Body */}
        <div className="grid lg:grid-cols-12 gap-6 items-stretch flex-1 min-h-0 py-2">
          {/* Left Column: Plan Selector */}
          <div className="lg:col-span-5 flex flex-col justify-center gap-2.5" role="radiogroup" aria-label="Plans">
            {plans.map((plan) => {
              const isSelected = plan.id === selectedPlanId
              const price = priceFor(plan)
              const PlanIcon = ICONS[plan.id]

              return (
                <button
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  key={plan.id}
                  onClick={() => setSelectedPlanId(plan.id)}
                  className={`group relative text-left py-3.5 px-5 rounded-[20px] transition-all duration-200 flex items-center justify-between cursor-pointer border ${
                    isSelected
                      ? 'glass-l3 border-black/20 shadow-[0_8px_24px_rgba(11,11,12,0.08)]'
                      : 'bg-white/40 hover:bg-white/70 border-white/60 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                        isSelected ? 'bg-[#0B0B0C] text-white' : 'bg-black/5 text-[#55595F]'
                      }`}
                    >
                      <PlanIcon size={18} aria-hidden="true" />
                    </div>

                    <div>
                      <span className="text-base sm:text-lg font-bold uppercase font-sans tracking-tight text-[#0B0B0C] block">
                        {plan.name}
                      </span>
                      <span className="text-xs text-[#55595F] font-medium font-sans block">
                        {plan.tagline}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    {price.offered ? (
                      <>
                        <span className="text-xl sm:text-2xl font-black block font-syne text-[#0B0B0C] tabular-nums">
                          {formatINR(price.amount)}
                        </span>
                        <span className="text-xs font-semibold text-[#55595F] font-sans">
                          {plan.id === 'free' ? 'always' : `${price.prefix === 'From' ? 'from, ' : ''}${PERIOD_DAYS} days`}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs font-semibold text-[#55595F]">Not offered</span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>

          {/* Right Column: plan detail */}
          <div className="lg:col-span-7 flex flex-col">
            <AnimatePresence mode="wait">
              <motion.div
                key={activePlan.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.15 }}
                className="flex-1 flex flex-col justify-between p-6 sm:p-8 rounded-[28px] glass-l3 border border-white/80 shadow-[0_16px_48px_rgba(11,11,12,0.08)] relative"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-black/10">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#55595F] block mb-1">
                        SELECTED PLAN
                      </span>
                      <h3 className="text-2xl sm:text-3xl font-black text-[#0B0B0C] uppercase font-sans tracking-tight">
                        {activePlan.name}
                      </h3>
                      <p className="text-xs text-[#55595F] mt-1 max-w-md font-medium leading-relaxed">
                        {activePlan.summary}
                      </p>
                    </div>

                    <div className="text-right">
                      {activePrice.offered ? (
                        <>
                          {activePrice.prefix && (
                            <span className="text-xs font-bold text-[#55595F] uppercase tracking-wider block mb-0.5">
                              {activePrice.prefix}
                            </span>
                          )}
                          <div className="flex items-baseline gap-1 justify-end">
                            <span className="text-4xl sm:text-5xl font-black text-[#0B0B0C] tracking-tight font-syne tabular-nums">
                              {formatINR(activePrice.amount)}
                            </span>
                            {activePlan.id !== 'free' && (
                              <span className="text-[#55595F] text-xs font-semibold">/ {PERIOD_DAYS} days</span>
                            )}
                          </div>
                        </>
                      ) : (
                        <LabelBox>NOT OFFERED BY THIS COACH</LabelBox>
                      )}
                    </div>
                  </div>

                  <div className="py-4">
                    <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#55595F] block mb-3">
                      WHAT YOU GET
                    </span>
                    <ul className="grid sm:grid-cols-2 gap-2.5">
                      {activePlan.features.map((feat) => (
                        <li
                          key={feat.text}
                          className={`flex items-center gap-2.5 text-xs py-1.5 font-sans ${
                            feat.included ? 'text-[#2A2D31]' : 'text-[#9EA3A9] line-through'
                          }`}
                        >
                          <span className="shrink-0" aria-hidden="true">
                            {feat.included ? (
                              <PlusChip />
                            ) : (
                              <span className="w-3.5 h-3.5 rounded-full bg-black/10 inline-flex items-center justify-center text-xs text-[#9EA3A9]">–</span>
                            )}
                          </span>
                          <span>
                            <span className="sr-only">{feat.included ? 'Included: ' : 'Not included: '}</span>
                            {feat.text}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-black/10">
                  <div className="text-xs text-[#55595F] font-medium">
                    {cta.note || (activePlan.id === 'free'
                      ? 'No card needed.'
                      : 'One-time payment through Razorpay. No auto-renewal.')}
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(cta.to)}
                    className="w-full sm:w-auto py-3 px-8 rounded-full bg-[#0B0B0C] text-white font-bold text-xs uppercase tracking-[0.14em] font-sans hover:bg-[#2A2D31] active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                  >
                    <span>{cta.text}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Footer facts bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs text-[#55595F] font-medium pt-2 border-t border-black/5">
          <div className="flex items-center gap-1.5">
            <CalendarClock size={13} className="text-[#0B0B0C]" aria-hidden="true" />
            <span>{PERIOD_DAYS}-day plans, no auto-renewal</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 size={13} className="text-[#0B0B0C]" aria-hidden="true" />
            <span>Price shown before you pay</span>
          </div>
          <div className="flex items-center gap-1.5">
            <UserCheck size={13} className="text-[#0B0B0C]" aria-hidden="true" />
            <span>Coaches are reviewed before they can sell plans</span>
          </div>
        </div>
      </div>
    </section>
  )
}

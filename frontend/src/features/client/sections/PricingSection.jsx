import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Check, Shield, ArrowRight, Star, Video, Zap, Award, CheckCircle2 } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../../../shared/context/AuthContext'
import { LabelBox, PlusChip } from '../../../shared/components/EditorialPrimitives'

export default function PricingSection() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const trainerId = searchParams.get('trainerId')
  const [selectedPlanId, setSelectedPlanId] = useState('wellness')
  const [billingCycle, setBillingCycle] = useState('monthly') // 'monthly' | 'annual'

  const plans = [
    {
      id: 'free',
      name: 'Free Starter',
      tagline: 'Essential AI diet & tracking tools',
      monthlyPrice: 0,
      annualPrice: 0,
      badge: null,
      icon: Zap,
      cta: 'Get Started Free',
      route: '/auth/register',
      summary: 'Essential fitness calculators, basic progress logging, and 3 AI diet plans generated every month.',
      features: [
        { text: 'BMI & BMR Health Calculators', status: 'Included' },
        { text: 'AI Diet Plan Generator (3/month)', status: 'Included' },
        { text: 'Browse Full Trainer Directory', status: 'Included' },
        { text: 'Basic Workout & Weight Logger', status: 'Included' },
        { text: 'Dedicated 1-on-1 Coach', status: 'Not Included' },
        { text: 'Live Video Coaching Sessions', status: 'Not Included' },
      ],
    },
    {
      id: 'wellness',
      name: 'Wellness Coaching',
      tagline: 'Personalized coach & custom macros',
      monthlyPrice: 999,
      annualPrice: 799,
      prefix: 'Starts from',
      badge: 'MOST POPULAR',
      icon: Award,
      cta: 'Browse Wellness Coaches',
      route: '/trainers?type=wellness',
      summary: 'Everything you need for sustainable long-term transformation with a dedicated wellness coach.',
      features: [
        { text: 'Dedicated Certified Wellness Coach', status: 'Included', highlight: true },
        { text: 'Custom Macro & Workout Blueprint', status: 'Included', highlight: true },
        { text: 'AI Food Photo & Calorie Scanner', status: 'Included' },
        { text: 'Weekly Progress & Body Metrics', status: 'Included' },
        { text: 'Direct 1-on-1 In-App Chat Support', status: 'Included' },
        { text: 'Live Video Coaching Sessions', status: 'Not Included' },
      ],
    },
    {
      id: 'pt',
      name: 'Personal Training',
      tagline: 'Live 1-on-1 video sessions & form check',
      monthlyPrice: 2499,
      annualPrice: 1999,
      prefix: 'Starts from',
      badge: 'ULTIMATE PRO',
      icon: Video,
      cta: 'Browse PT Coaches',
      route: '/trainers?type=personal_training',
      summary: 'High-touch live virtual coaching for maximum accountability, posture alignment, and peak results.',
      features: [
        { text: 'Everything included in Wellness', status: 'Included' },
        { text: 'Live 1-on-1 Video Coaching Sessions', status: 'Included', highlight: true },
        { text: 'Real-Time Form & Technique Correction', status: 'Included', highlight: true },
        { text: 'Custom Routine Adjustments Anytime', status: 'Included' },
        { text: 'VIP Priority Coach Response', status: 'Included', highlight: true },
        { text: 'Unlimited Form Check Video Submissions', status: 'Included' },
      ],
    },
  ]

  const activePlan = plans.find((p) => p.id === selectedPlanId) || plans[1]
  const currentPrice = billingCycle === 'annual' ? activePlan.annualPrice : activePlan.monthlyPrice

  return (
    <section className="w-full h-full flex flex-col justify-center items-center bg-transparent text-[#0B0B0C] px-4 sm:px-6 lg:px-8 py-3 overflow-hidden select-none relative z-20 font-['Inter_Tight']">
      <div className="max-w-6xl w-full mx-auto flex flex-col justify-between h-full max-h-[94vh] relative z-10 py-1">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0 pb-2">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#55595F] block mb-1">
              SUBSCRIPTION ARCHITECTURE
            </span>
            <h2 className="text-xl sm:text-3xl font-black font-['Syne'] uppercase tracking-tight text-[#0B0B0C]">
              CHOOSE YOUR <span className="text-[#55595F]">TIER</span>
            </h2>
          </div>

          {/* Billing Switcher */}
          <div className="inline-flex p-1 rounded-full bg-black/[0.06] border border-black/[0.08] backdrop-blur-md">
            <button
              onClick={() => setBillingCycle('monthly')}
              className={`text-xs font-bold uppercase tracking-wider py-1.5 px-4 rounded-full transition-all duration-200 cursor-pointer ${
                billingCycle === 'monthly'
                  ? 'bg-[#0B0B0C] text-white shadow-xs'
                  : 'text-[#55595F] hover:text-[#0B0B0C]'
              }`}
            >
              Monthly
            </button>

            <button
              onClick={() => setBillingCycle('annual')}
              className={`text-xs font-bold uppercase tracking-wider py-1.5 px-4 rounded-full transition-all duration-200 flex items-center gap-1.5 cursor-pointer ${
                billingCycle === 'annual'
                  ? 'bg-[#0B0B0C] text-white shadow-xs'
                  : 'text-[#55595F] hover:text-[#0B0B0C]'
              }`}
            >
              <span>Annual</span>
              <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-normal bg-white text-[#0B0B0C]">
                -20%
              </span>
            </button>
          </div>
        </div>

        {/* Split Layout Body */}
        <div className="grid lg:grid-cols-12 gap-6 items-stretch flex-1 min-h-0 py-2">
          {/* Left Column: Plan Selector */}
          <div className="lg:col-span-5 flex flex-col justify-center gap-2.5">
            {plans.map((plan) => {
              const isSelected = plan.id === selectedPlanId
              const planPrice = billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice
              const PlanIcon = plan.icon

              return (
                <div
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
                      <PlanIcon size={18} />
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base sm:text-lg font-bold uppercase font-['Inter_Tight'] tracking-tight text-[#0B0B0C]">
                          {plan.name}
                        </span>
                        {plan.badge && isSelected && (
                          <LabelBox className="text-[9px] py-0.5 px-2">
                            {plan.badge}
                          </LabelBox>
                        )}
                      </div>
                      <p className="text-xs text-[#55595F] font-medium font-['Inter_Tight']">
                        {plan.tagline}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-xl sm:text-2xl font-black block font-['Syne'] text-[#0B0B0C] tabular-nums">
                      ₹{planPrice.toLocaleString()}
                    </span>
                    <span className="text-[10px] font-semibold text-[#55595F] font-['Inter_Tight']">
                      /mo
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Right Column: Live Showcase Matrix */}
          <div className="lg:col-span-7 flex flex-col">
            <AnimatePresence mode="wait">
              <motion.div
                key={activePlan.id + billingCycle}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.15 }}
                className="flex-1 flex flex-col justify-between p-6 sm:p-8 rounded-[28px] glass-l3 border border-white/80 shadow-[0_16px_48px_rgba(11,11,12,0.08)] relative"
              >
                <div>
                  {/* Top Details Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-black/10">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#55595F] block mb-1">
                        SELECTED PLAN
                      </span>
                      <h3 className="text-2xl sm:text-3xl font-black text-[#0B0B0C] uppercase font-['Inter_Tight'] tracking-tight">
                        {activePlan.name}
                      </h3>
                      <p className="text-xs text-[#55595F] mt-1 max-w-md font-medium leading-relaxed">
                        {activePlan.summary}
                      </p>
                    </div>

                    <div className="text-right">
                      {activePlan.prefix && (
                        <span className="text-[9px] font-bold text-[#55595F] uppercase tracking-wider block mb-0.5">
                          {activePlan.prefix}
                        </span>
                      )}
                      <div className="flex items-baseline gap-1">
                        <span className="text-4xl sm:text-5xl font-black text-[#0B0B0C] tracking-tight font-['Syne'] tabular-nums">
                          ₹{currentPrice.toLocaleString()}
                        </span>
                        <span className="text-[#55595F] text-xs font-semibold">/month</span>
                      </div>
                      {billingCycle === 'annual' && currentPrice > 0 && (
                        <span className="text-[10px] font-semibold text-[#55595F] mt-0.5 block">
                          Billed annually (₹{(currentPrice * 12).toLocaleString()}/yr)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Feature Checklist Grid */}
                  <div className="py-4">
                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#55595F] block mb-3">
                      INCLUDED FEATURES
                    </span>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {activePlan.features.map((feat, idx) => {
                        const isIncluded = feat.status === 'Included'
                        return (
                          <div
                            key={idx}
                            className={`flex items-center gap-2.5 text-xs py-1.5 font-['Inter_Tight'] ${
                              isIncluded
                                ? feat.highlight
                                  ? 'text-[#0B0B0C] font-bold'
                                  : 'text-[#2A2D31]'
                                : 'text-[#9EA3A9] line-through'
                            }`}
                          >
                            <div className="shrink-0">
                              {isIncluded ? (
                                <PlusChip />
                              ) : (
                                <span className="w-3.5 h-3.5 rounded-full bg-black/10 inline-flex items-center justify-center text-[9px] text-[#9EA3A9]">
                                  –
                                </span>
                              )}
                            </div>
                            <span className="truncate">{feat.text}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>

                {/* Bottom Action CTA */}
                <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-black/10">
                  <div className="text-xs text-[#55595F] font-medium">
                    <span className="text-[#0B0B0C] font-bold">7-Day Free Trial</span> · Instant 1-Click Cancellation
                  </div>

                  {(() => {
                    let ctaText = activePlan.cta
                    let targetRoute = activePlan.route

                    if (trainerId && activePlan.id !== 'free') {
                      ctaText = `Subscribe to ${activePlan.name}`
                      targetRoute = user
                        ? `/dashboard/subscription?trainerId=${trainerId}&plan=${activePlan.id}`
                        : `/auth/register?redirect=${encodeURIComponent(`/dashboard/subscription?trainerId=${trainerId}&plan=${activePlan.id}`)}`
                    } else if (user && activePlan.id === 'free') {
                      ctaText = 'Go to Dashboard'
                      targetRoute =
                        user.role === 'admin'
                          ? '/admin'
                          : user.role === 'manager'
                          ? '/manager/dashboard'
                          : user.role === 'user'
                          ? '/dashboard'
                          : '/trainer/dashboard'
                    }

                    return (
                      <button
                        onClick={() => navigate(targetRoute)}
                        className="w-full sm:w-auto py-3 px-8 rounded-full bg-[#0B0B0C] text-white font-bold text-xs uppercase tracking-[0.14em] font-['Inter_Tight'] hover:bg-[#2A2D31] active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                      >
                        <span>{ctaText}</span>
                        <ArrowRight size={14} />
                      </button>
                    )
                  })()}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Footer Guarantee Bar */}
        <div className="shrink-0 flex items-center justify-center gap-8 text-[11px] text-[#55595F] font-medium pt-2 border-t border-black/5">
          <div className="flex items-center gap-1.5">
            <Shield size={13} className="text-[#0B0B0C]" />
            <span>Risk-Free Guarantee</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 size={13} className="text-[#0B0B0C]" />
            <span>Transparent Pricing</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Star size={13} className="text-[#0B0B0C]" />
            <span>Certified Fitness Coaches</span>
          </div>
        </div>
      </div>
    </section>
  )
}

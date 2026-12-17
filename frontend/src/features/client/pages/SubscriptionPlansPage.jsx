import PricingSection from '../sections/PricingSection'
import { Accordion, LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'
import { PERIOD_DAYS, MIN_PRICE, formatINR } from '../utils/plans'

// Answers describe how the product works today (see docs/api-reference.md).
const FAQS = [
  {
    q: 'How long does a plan last, and does it renew automatically?',
    a: `A paid plan is a one-time payment that gives you ${PERIOD_DAYS} days of access. Nothing is charged again automatically. When the period ends your account returns to the Free plan, and you can buy another ${PERIOD_DAYS} days whenever you like. Paying again for the same plan with the same coach adds ${PERIOD_DAYS} days to the time you have left.`
  },
  {
    q: 'What is the difference between Wellness and Personal Training?',
    a: 'Both give you a coach you choose, chat with that coach, workout and diet plans your coach builds for you, the AI food photo scanner and the AI assistant. Personal Training adds live video sessions: you book one of the time slots your trainer opens, and join the video room from your schedule. Personal Training is sold only by personal trainers; wellness coaches offer the Wellness plan.'
  },
  {
    q: 'Why do prices differ between coaches?',
    a: `Each coach sets their own price for each plan, starting at ${formatINR(MIN_PRICE.wellness)} for Wellness and ${formatINR(MIN_PRICE.personal_training)} for Personal Training. You see the exact amount on the checkout page before you pay.`
  },
  {
    q: 'Can I change my coach?',
    a: `Yes. Choose another coach and buy a plan with them. Your new coach is assigned as soon as the payment is confirmed, and a fresh ${PERIOD_DAYS}-day period starts then. Your workout log, progress and nutrition history stay in your account.`
  },
  {
    q: 'How do live sessions and cancellations work?',
    a: 'On Personal Training you request one of your trainer’s open slots and your trainer accepts or declines it. You can have up to 3 upcoming bookings at a time. You can cancel a pending or accepted booking yourself until the session starts. The video room opens 10 minutes before the start time.'
  },
  {
    q: 'What can I do on the Free plan?',
    a: 'Generate up to 3 AI diet plans a month, log workouts, meals and water, track your weight and measurements, and try the AI physique preview. You can browse every coach profile before you decide to buy a plan.'
  }
]

export default function SubscriptionPlansPage() {
  return (
    <div className="min-h-screen text-ink-950 font-editorial relative overflow-x-hidden">
      {/* Background Video with Editorial Studio Scrim */}
      <div className="fixed inset-0 w-full h-full overflow-hidden z-0 pointer-events-none bg-canvas-mid" aria-hidden="true">
        <video
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full object-cover opacity-25 grayscale scale-105"
        >
          <source src="/videos/hero-bg.mp4" type="video/mp4" />
        </video>
        <div className="absolute inset-0 canvas-studio opacity-90 backdrop-blur-[2px] pointer-events-none" />
      </div>

      <div className="relative z-10 pt-24 pb-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 mb-8 text-center">
          <div className="flex justify-center mb-4">
            <MetaCorner leftText="FITFORGE MEMBERSHIP" rightText={`${PERIOD_DAYS}-DAY PLANS`} />
          </div>
        </div>

        {/* Pricing Matrix Section */}
        <div className="relative z-10 mb-16">
          <PricingSection />
        </div>

        {/* FAQ Accordion Section */}
        <div className="max-w-3xl mx-auto px-4 sm:px-6 relative z-20">
          <div className="text-center mb-8">
            <div className="flex justify-center mb-3">
              <LabelBox>QUESTIONS</LabelBox>
            </div>
            <h2 className="text-3xl font-black font-syne uppercase tracking-tight text-ink-950">
              Frequently Asked Questions
            </h2>
            <p className="text-xs text-[#3F4247] mt-2">
              How plans, payments, coaches and live sessions work.
            </p>
          </div>

          <Accordion
            items={FAQS.map(faq => ({
              title: faq.q,
              content: <p className="text-xs sm:text-sm text-ink-700 leading-relaxed font-medium">{faq.a}</p>
            }))}
          />
        </div>
      </div>
    </div>
  )
}

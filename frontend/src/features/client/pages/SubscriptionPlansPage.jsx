import { useState } from 'react'
import PricingSection from '../sections/PricingSection'
import Card from '../../../shared/components/Card'
import { Accordion, LabelBox, MetaCorner } from '../../../shared/components/EditorialPrimitives'

export default function SubscriptionPlansPage() {
  const [openFaq, setOpenFaq] = useState(null)

  const faqs = [
    { 
      q: 'Can I switch my dedicated coach at any point?', 
      a: 'Yes. If your training schedule or goals pivot, you can request a coach change anytime from your client portal without losing previous workout history or diet logs.' 
    },
    { 
      q: 'How does live 1-on-1 video training operate?', 
      a: 'You and your coach connect through our proprietary low-latency WebRTC studio interface directly in your browser. Coaches correct posture, tempo, and joint angles in real time.' 
    },
    { 
      q: 'Are nutrition protocols tailored to regional diets?', 
      a: 'Yes. Our nutrition engine and coaches support regional Indian, continental, vegetarian, high-protein vegan, and pescatarian meal architectures with macro breakdowns.' 
    },
    { 
      q: 'What occurs if I need to reschedule a scheduled session?', 
      a: 'Sessions can be rescheduled up to 24 hours prior directly in your schedule calendar without forfeiture of workout credits.' 
    },
  ]

  return (
    <div className="min-h-screen text-ink-950 font-editorial relative overflow-x-hidden">
      {/* Background Video with Editorial Studio Scrim */}
      <div className="fixed inset-0 w-full h-full overflow-hidden z-0 pointer-events-none bg-canvas-mid">
        <video
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full object-cover opacity-25 grayscale scale-105"
        >
          <source src="/videos/hero-bg.mp4" type="video/mp4" />
        </video>
        <div className="absolute inset-0 bg-canvas-gradient/90 backdrop-blur-[2px] pointer-events-none" />
      </div>

      <div className="relative z-10 pt-24 pb-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 mb-8 text-center">
          <div className="flex justify-center mb-4">
            <MetaCorner leftText="SUBSCRIPTION ARCHITECTURE" rightText="FITFORGE MEMBERSHIP" />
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
              <LabelBox text="KNOWLEDGE BASE" />
            </div>
            <h2 className="text-3xl font-black font-syne uppercase tracking-tight text-ink-950">
              Frequently Asked Questions
            </h2>
            <p className="text-xs text-ink-500 mt-2">
              Everything you need to know about billing, coach allocation, and session credits.
            </p>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, i) => (
              <Accordion
                key={i}
                title={faq.q}
                defaultOpen={i === 0}
              >
                <p className="text-xs sm:text-sm text-ink-700 leading-relaxed font-medium">
                  {faq.a}
                </p>
              </Accordion>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

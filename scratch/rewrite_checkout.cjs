const fs = require('fs');
const path = require('path');

const targetPath = path.resolve('frontend/src/features/client/pages/CheckoutPage.jsx');

const content = `import { useState, useEffect } from 'react'
import { Check, ShieldCheck, Lock, CreditCard, Star, ChevronRight, ChevronLeft, UserCheck, Loader2 } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../shared/context/AuthContext'
import Card from '../../../shared/components/Card'
import Button from '../../../shared/components/Button'
import API from '../../../shared/utils/api'
import { PageHeader, LabelBox, MetaCorner, PlusChip } from '../../../shared/components/EditorialPrimitives'

export default function CheckoutPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, updateSubscription, setUser } = useAuth()
  const [loading, setLoading] = useState(false)
  const [toastMessage, setToastMessage] = useState(null)

  // ── Step: 1 = Select Trainer, 2 = Payment ─────────────────────────────────
  const [step, setStep] = useState(1)

  // ── Trainer selection state ────────────────────────────────────────────────
  const [trainers, setTrainers] = useState([])
  const [trainersLoading, setTrainersLoading] = useState(true)
  const [selectedTrainer, setSelectedTrainer] = useState(null)

  // Determine selected plan from navigation state or default to wellness
  const selectedPlan = location.state?.plan || 'wellness'

  // Calculate price dynamically from selected trainer
  const getDynamicPrice = () => {
    if (!selectedTrainer) return selectedPlan === 'personal_training' ? 2499 : 999
    
    const trainerObj = trainers.find(t => t.id === selectedTrainer)
    if (!trainerObj) return selectedPlan === 'personal_training' ? 2499 : 999
    
    return selectedPlan === 'personal_training' 
      ? trainerObj.personalPrice 
      : trainerObj.wellnessPrice
  }

  const basePrice = getDynamicPrice()
  const subtotal = basePrice / 1.18
  const taxAmount = basePrice - subtotal

  const planDetails = {
    free: {
      name: 'Free Plan',
      price: 0,
      subtext: 'Free tier features. No billing.',
      features: ['BMI / BMR calculators', 'AI diet plan (3 per month)', 'Browse trainer profiles'],
      tax: 0,
      subtotal: 0
    },
    wellness: {
      name: 'Wellness Plan (Monthly)',
      price: basePrice,
      subtext: 'Billed every month. Cancel anytime.',
      features: ['Dedicated wellness coach', 'Custom Diet + Workout plan', 'Progress tracking dashboard', 'Unlimited AI food photo analysis', 'Chat support with coach'],
      tax: taxAmount,
      subtotal: subtotal
    },
    personal_training: {
      name: 'Personal Training Plan (Monthly)',
      price: basePrice,
      subtext: 'Billed every month. Cancel anytime.',
      features: ['Everything in Wellness', 'Live 1-on-1 video sessions', 'Real-time form correction', 'Priority coach support', 'Weekly check-in calls'],
      tax: taxAmount,
      subtotal: subtotal
    }
  }[selectedPlan] || {
    name: 'Wellness Plan (Monthly)',
    price: basePrice,
    subtext: 'Billed every month. Cancel anytime.',
    features: ['Dedicated wellness coach', 'Custom Diet + Workout plan', 'Progress tracking dashboard', 'Unlimited AI food photo analysis', 'Chat support with coach'],
    tax: taxAmount,
    subtotal: subtotal
  }

  // ── Fetch trainers on mount ────────────────────────────────────────────────
  useEffect(() => {
    const fetchTrainers = async () => {
      try {
        setTrainersLoading(true)
        const res = await fetch(\`\${API}/trainers\`, { credentials: 'include' })
        if (!res.ok) throw new Error('Failed to load trainers')
        const data = await res.json()

        // Filter by plan type: wellness → wellness_coach, PT → trainer
        const targetRole = selectedPlan === 'wellness' ? 'wellness_coach' : 'trainer'
        const filtered = data.filter(t => t.role === targetRole || data.length <= 3)

        const mapped = filtered.map(t => ({
          id: t._id,
          name: t.userId?.name || 'Unknown',
          role: t.role === 'wellness_coach' ? 'Wellness Coach' : 'Personal Trainer',
          languages: t.languagesSpoken || [],
          rating: t.rating || 0,
          reviews: t.reviewCount || 0,
          specialties: t.specialties || [],
          wellnessPrice: t.pricing?.wellnessMonthly || 999,
          personalPrice: t.pricing?.personalMonthly || 2499,
          image: t.profilePhoto || null,
          initial: (t.userId?.name || 'T').charAt(0).toUpperCase(),
        }))

        setTrainers(mapped)
        if (mapped.length > 0) setSelectedTrainer(mapped[0].id)
      } catch (err) {
        console.error('Failed to load trainers:', err)
      } finally {
        setTrainersLoading(false)
      }
    }

    fetchTrainers()
  }, [selectedPlan])

  // ── Load Razorpay Script dynamically ──────────────────────────────────────
  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true)
        return
      }
      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.onload = () => resolve(true)
      script.onerror = () => resolve(false)
      document.body.appendChild(script)
    })
  }

  // ── Handle Payment + Assign Trainer ────────────────────────────────────────
  const handlePayment = async (e) => {
    e.preventDefault()

    if (!selectedTrainer) {
      setToastMessage('Please select a coach first!')
      setStep(1)
      return
    }

    setLoading(true)

    try {
      // 1. Create Razorpay order on backend
      const orderRes = await fetch(\`\${API}/payment/create-order\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ 
          plan: selectedPlan,
          trainerId: selectedTrainer 
        })
      })
      const orderData = await orderRes.json()

      if (!orderRes.ok) {
        throw new Error(orderData.message || 'Failed to create order')
      }

      // If it's a free plan, it gets activated directly
      if (orderData.amount === 0 || (orderData.success && !orderData.orderId)) {
        updateSubscription(selectedPlan, orderData.user)
        setToastMessage(\`Free plan activated! Coach assigned.\`)
        setTimeout(() => navigate('/dashboard/coach'), 1000)
        return
      }

      // 2. Load Razorpay script
      const isScriptLoaded = await loadRazorpayScript()
      if (!isScriptLoaded) {
        throw new Error('Razorpay SDK failed to load. Are you online?')
      }

      // 3. Get Razorpay Key from backend
      const keyRes = await fetch(\`\${API}/payment/key\`, { credentials: 'include' })
      const { key } = await keyRes.json()

      // 4. Initialize Razorpay Checkout
      const options = {
        key: key,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'FitForge',
        description: planDetails.name,
        order_id: orderData.orderId,
        handler: async function (response) {
          try {
            setToastMessage('Verifying payment...')
            const verifyRes = await fetch(\`\${API}/payment/verify\`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature
              })
            })
            
            const verifyData = await verifyRes.json()
            if (verifyRes.ok) {
              updateSubscription(selectedPlan, verifyData.user)
              setToastMessage(\`Payment successful! Coach assigned.\`)
              setTimeout(() => navigate('/dashboard/coach'), 1500)
            } else {
              setToastMessage(verifyData.message || 'Payment verification failed.')
            }
          } catch (err) {
            setToastMessage('Error verifying payment.')
          }
        },
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
        },
        theme: {
          color: '#0B0B0C' // Strict FitForge monochrome brand color
        }
      }

      const paymentObject = new window.Razorpay(options)
      paymentObject.on('payment.failed', function (response) {
        setToastMessage(\`Payment failed: \${response.error.description || 'Transaction cancelled.'}\`)
        setLoading(false)
      })
      paymentObject.open()
    } catch (err) {
      console.error(err)
      setToastMessage(err.message || 'Payment initiation failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // STEP 1: SELECT TRAINER
  // ═══════════════════════════════════════════════════════════════════════════
  if (step === 1) {
    return (
      <div className="max-w-6xl mx-auto py-4 px-4 space-y-6 pb-20">
        <PageHeader
          eyebrow="MEMBERSHIP CHECKOUT"
          title="Choose Your Coach"
          callout={\`Select a dedicated coach for your \${planDetails.name}\`}
          action={
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-ink-950 text-white">
                STEP 1 / 2
              </span>
            </div>
          }
        />

        {/* Trainer Grid */}
        {trainersLoading ? (
          <div className="flex items-center justify-center py-20 text-xs text-ink-500">
            <Loader2 size={24} className="text-ink-950 animate-spin mr-3" />
            <span>Loading coaching roster...</span>
          </div>
        ) : trainers.length === 0 ? (
          <div className="text-center py-16 glass-l1 rounded-panel">
            <UserCheck size={36} className="text-ink-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-ink-950 mb-1">No Coaches Available</h3>
            <p className="text-xs text-ink-500">Please check back shortly or select another tier.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {trainers.map(trainer => {
              const isSelected = selectedTrainer === trainer.id
              return (
                <button
                  key={trainer.id}
                  onClick={() => setSelectedTrainer(trainer.id)}
                  className={\`relative text-left p-6 rounded-panel transition-all cursor-pointer border \${
                    isSelected
                      ? 'glass-l2 border-ink-950 ring-2 ring-ink-950/10 shadow-card'
                      : 'glass-l1 border-white/60 hover:border-black/20 hover:bg-white/80'
                  }\`}
                >
                  {/* Selection checkmark */}
                  {isSelected && (
                    <div className="absolute top-4 right-4 w-6 h-6 rounded-full bg-ink-950 text-white flex items-center justify-center shadow-sm">
                      <Check size={12} strokeWidth={3} />
                    </div>
                  )}

                  {/* Avatar */}
                  <div className="w-14 h-14 rounded-tile bg-ink-950 text-white flex items-center justify-center text-xl font-bold font-display mb-4 overflow-hidden border border-black/10">
                    {trainer.image ? (
                      <img src={trainer.image} alt={trainer.name} className="w-full h-full object-cover" />
                    ) : (
                      trainer.initial
                    )}
                  </div>

                  {/* Name & Role */}
                  <h3 className="text-ink-950 font-bold text-base mb-0.5">{trainer.name}</h3>
                  <p className="text-xs text-ink-500 font-medium mb-3">{trainer.role}</p>

                  {/* Rating */}
                  <div className="flex items-center gap-1.5 mb-3">
                    <Star size={13} className="text-ink-950 fill-ink-950" />
                    <span className="text-ink-950 font-bold text-xs tabular-nums">{trainer.rating.toFixed(1)}</span>
                    <span className="text-ink-500 text-xs">({trainer.reviews} reviews)</span>
                  </div>

                  {/* Specialties */}
                  {trainer.specialties.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {trainer.specialties.slice(0, 3).map((s, i) => (
                        <span key={i} className="text-[11px] font-medium text-ink-700 bg-black/5 px-2.5 py-0.5 rounded-full">
                          {s}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Languages */}
                  {trainer.languages.length > 0 && (
                    <p className="text-xs text-ink-500 mt-3">
                      Speaks: {trainer.languages.join(', ')}
                    </p>
                  )}
                </button>
              )
            })}
          </div>
        )}

        {/* Continue Button */}
        <div className="flex justify-end pt-4 border-t border-line">
          <button
            onClick={() => {
              if (!selectedTrainer) {
                setToastMessage('Please select a coach to continue!')
                return
              }
              setStep(2)
            }}
            disabled={!selectedTrainer}
            className="btn-primary"
          >
            Continue to Payment
            <ChevronRight size={16} className="ml-1" />
          </button>
        </div>

        {toastMessage && (
          <div className="fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-full bg-ink-950 text-white shadow-xl text-xs font-semibold">
            <span>{toastMessage}</span>
            <button onClick={() => setToastMessage(null)} className="ml-2 text-ink-300 hover:text-white">✕</button>
          </div>
        )}
      </div>
    )
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // STEP 2: PAYMENT
  // ═══════════════════════════════════════════════════════════════════════════
  const selectedTrainerObj = trainers.find(t => t.id === selectedTrainer)

  return (
    <div className="max-w-5xl mx-auto py-4 px-4 space-y-6 pb-20">
      <PageHeader
        eyebrow="PAYMENT CHECKOUT"
        title="Complete Your Order"
        callout="Secure payment via Razorpay 256-bit encryption"
        action={
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-ink-950 text-white">
              STEP 2 / 2
            </span>
          </div>
        }
      />

      <div className="grid md:grid-cols-12 gap-8 items-start">
        {/* Left: Summary */}
        <div className="md:col-span-7 space-y-5">
          {/* Selected Coach Card */}
          {selectedTrainerObj && (
            <div className="glass-tile p-4 rounded-tile flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-tile bg-ink-950 text-white flex items-center justify-center text-lg font-bold font-display overflow-hidden">
                  {selectedTrainerObj.image ? (
                    <img src={selectedTrainerObj.image} alt={selectedTrainerObj.name} className="w-full h-full object-cover" />
                  ) : (
                    selectedTrainerObj.initial
                  )}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-ink-950">{selectedTrainerObj.name}</h4>
                  <p className="text-xs text-ink-500">{selectedTrainerObj.role}</p>
                </div>
              </div>
              <button
                onClick={() => setStep(1)}
                className="btn-secondary text-xs py-1.5 px-3"
              >
                Change Coach
              </button>
            </div>
          )}

          {/* Plan Breakdown */}
          <div className="glass-l2 rounded-panel p-6 space-y-5">
            <div className="flex justify-between items-start border-b border-line pb-4">
              <div>
                <h3 className="font-bold text-ink-950 text-base">{planDetails.name}</h3>
                <p className="text-xs text-ink-500 mt-0.5">{planDetails.subtext}</p>
              </div>
              <p className="font-extrabold text-xl text-ink-950 font-display tabular-nums">
                ₹{planDetails.price}
              </p>
            </div>

            <ul className="space-y-2.5">
              {planDetails.features.map((f, i) => (
                <li key={i} className="flex items-center gap-2.5 text-xs text-ink-700">
                  <div className="w-4 h-4 rounded-full bg-ink-950 text-white flex items-center justify-center shrink-0">
                    <Check size={10} strokeWidth={3} />
                  </div>
                  <span>{f}</span>
                </li>
              ))}
            </ul>

            <div className="space-y-2 pt-4 border-t border-line text-xs">
              <div className="flex justify-between text-ink-500">
                <span>Subtotal</span>
                <span className="font-bold text-ink-950 tabular-nums">₹{planDetails.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-ink-500">
                <span>Taxes (GST 18%)</span>
                <span className="font-bold text-ink-950 tabular-nums">₹{planDetails.tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between pt-3 border-t border-line text-sm">
                <span className="font-bold text-ink-950">Total Amount</span>
                <span className="font-extrabold text-lg text-ink-950 font-display tabular-nums">
                  ₹{planDetails.price}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Payment Actions */}
        <div className="md:col-span-5 space-y-5">
          <div className="glass-l1 rounded-panel p-6 space-y-5">
            <div className="flex items-center gap-2 text-xs font-bold text-ink-500 uppercase tracking-wider">
              <ShieldCheck size={16} className="text-ink-950" />
              <span>Razorpay Verified</span>
            </div>

            <p className="text-xs text-ink-500 leading-relaxed">
              Accepting UPI, Credit/Debit cards, Net Banking, and Wallets. Cancel subscription anytime from settings.
            </p>

            <button
              onClick={handlePayment}
              disabled={loading}
              className="btn-primary w-full py-3.5 text-sm flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <Lock size={15} />
                  <span>Pay ₹{planDetails.price} & Activate</span>
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-2 text-[11px] text-ink-300">
              <Lock size={12} />
              <span>Encrypted 256-bit payment gateway</span>
            </div>
          </div>
        </div>
      </div>

      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-full bg-ink-950 text-white shadow-xl text-xs font-semibold">
          <span>{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="ml-2 text-ink-300 hover:text-white">✕</button>
        </div>
      )}
    </div>
  )
}
`;

fs.writeFileSync(targetPath, content, 'utf8');
console.log('CheckoutPage successfully rewritten!');

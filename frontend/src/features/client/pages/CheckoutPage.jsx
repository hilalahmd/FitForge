import { useState, useEffect } from 'react'
import { Check, ShieldCheck, Lock, Star, ChevronRight, ChevronLeft, UserCheck, Loader2, AlertCircle, Info } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../../shared/context/AuthContext'
import { useToast } from '../../../shared/context/ToastContext'
import { apiClient, errorMessage } from '../../../shared/utils/api'
import Avatar from '../../../shared/components/Avatar'
import Button from '../../../shared/components/Button'
import EmptyState from '../../../shared/components/EmptyState'
import { SkeletonCard } from '../../../shared/components/Skeleton'
import { PageHeader } from '../../../shared/components/EditorialPrimitives'
import { PLANS, PERIOD_DAYS, normalizePlan, isObjectId, formatINR, coachPrice } from '../utils/plans'
import { formatDate } from '../utils/sessionTime'

const RAZORPAY_SRC = 'https://checkout.razorpay.com/v1/checkout.js'

const loadRazorpayScript = () => new Promise((resolve) => {
  if (window.Razorpay) return resolve(true)
  const existing = document.querySelector(`script[src="${RAZORPAY_SRC}"]`)
  if (existing) {
    existing.addEventListener('load', () => resolve(true), { once: true })
    existing.addEventListener('error', () => resolve(false), { once: true })
    return undefined
  }
  const script = document.createElement('script')
  script.src = RAZORPAY_SRC
  script.onload = () => resolve(true)
  script.onerror = () => resolve(false)
  document.body.appendChild(script)
  return undefined
})

const roleLabel = (role) => (role === 'wellness_coach' ? 'Wellness Coach' : 'Personal Trainer')

export default function CheckoutPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user, setUser, refreshUser } = useAuth()
  const toast = useToast()

  // Plan and coach come from the link (/dashboard/subscription?trainerId=…&plan=…) or router state.
  const plan = normalizePlan(searchParams.get('plan') || location.state?.plan) || 'wellness'
  const linkedTrainerId = isObjectId(searchParams.get('trainerId')) ? searchParams.get('trainerId') : null
  const planInfo = PLANS[plan]

  const [step, setStep] = useState(linkedTrainerId ? 2 : 1)
  const [selectedId, setSelectedId] = useState(linkedTrainerId)

  const [trainers, setTrainers] = useState([])
  const [trainersState, setTrainersState] = useState({ loading: true, error: null })

  const [quote, setQuote] = useState(null)
  const [quoteState, setQuoteState] = useState({ loading: Boolean(linkedTrainerId), error: null })

  const [paying, setPaying] = useState(false)
  const [verifyFailed, setVerifyFailed] = useState(null)

  // ── Step 1: approved coaches who sell this plan ─────────────────────────────
  const [trainersKey, setTrainersKey] = useState(0)

  useEffect(() => {
    if (plan === 'free') return undefined
    let active = true
    apiClient.get('/trainers', { params: { type: plan === 'personal_training' ? 'trainer' : undefined, limit: 50 } })
      .then(({ data }) => {
        if (!active) return
        setTrainers((data.data || []).filter(t => (t.plans || []).includes(plan)))
        setTrainersState({ loading: false, error: null })
      })
      .catch((err) => { if (active) setTrainersState({ loading: false, error: errorMessage(err) }) })
    return () => { active = false }
  }, [plan, trainersKey])

  const retryTrainers = () => {
    setTrainersState({ loading: true, error: null })
    setTrainersKey(k => k + 1)
  }

  // ── Step 2: the price is quoted by the server ────────────────────────────────
  const [quoteKey, setQuoteKey] = useState(0)

  useEffect(() => {
    if (step !== 2 || !selectedId || plan === 'free') return undefined
    let active = true
    apiClient.get('/payment/quote', { params: { trainerId: selectedId, plan } })
      .then(({ data }) => {
        if (!active) return
        setQuote(data.quote)
        setQuoteState({ loading: false, error: null })
      })
      .catch((err) => { if (active) setQuoteState({ loading: false, error: errorMessage(err) }) })
    return () => { active = false }
  }, [step, selectedId, plan, quoteKey])

  const goToPayment = () => {
    setQuote(null)
    setQuoteState({ loading: true, error: null })
    setStep(2)
  }

  const retryQuote = () => {
    setQuoteState({ loading: true, error: null })
    setQuoteKey(k => k + 1)
  }

  // ── Payment ─────────────────────────────────────────────────────────────────
  const verifyPayment = async (response) => {
    try {
      const { data } = await apiClient.post('/payment/verify', {
        razorpay_order_id: response.razorpay_order_id,
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_signature: response.razorpay_signature
      })
      if (data.user) setUser(data.user)
      toast.success('Payment successful. Your plan is active.')
      navigate('/dashboard/coach', { replace: true })
    } catch (err) {
      setVerifyFailed(errorMessage(err))
    } finally {
      setPaying(false)
    }
  }

  const handlePayment = async () => {
    if (!selectedId || !quote) return
    setPaying(true)
    setVerifyFailed(null)
    try {
      const { data: order } = await apiClient.post('/payment/create-order', { trainerId: selectedId, plan })
      const loaded = await loadRazorpayScript()
      if (!loaded) throw new Error('The payment window could not be loaded. Check your connection and try again.')

      let key = order.key
      if (!key) {
        const { data } = await apiClient.get('/payment/key')
        key = data.key
      }

      const checkout = new window.Razorpay({
        key,
        amount: order.amount,
        currency: order.currency,
        name: 'FitForge',
        description: `${planInfo.name} plan, ${PERIOD_DAYS} days`,
        order_id: order.orderId,
        handler: verifyPayment,
        prefill: { name: user?.name || '', email: user?.email || '' },
        theme: { color: '#0B0B0C' },
        modal: {
          ondismiss: () => {
            setPaying(false)
            toast.info('Payment window closed. No payment was completed.')
          }
        }
      })
      checkout.on('payment.failed', (resp) => {
        toast.error(resp?.error?.description || 'The payment did not go through. You can try again.')
      })
      checkout.open()
    } catch (err) {
      setPaying(false)
      toast.error(errorMessage(err, 'The payment could not be started. Please try again.'))
    }
  }

  const checkStatus = async () => {
    const fresh = await refreshUser()
    if (fresh?.assignedTrainer?._id === selectedId && fresh?.subscriptionTier === plan) {
      toast.success('Your plan is active.')
      navigate('/dashboard/coach', { replace: true })
    } else {
      toast.info('The payment has not been confirmed yet. Please check again in a minute.')
    }
  }

  // ── Free plan: nothing to buy ───────────────────────────────────────────────
  if (plan === 'free') {
    return (
      <div className="max-w-3xl mx-auto py-4 px-4 pb-20">
        <PageHeader eyebrow="MEMBERSHIP" title="The Free plan needs no checkout" />
        <div className="glass-l2 rounded-panel">
          <EmptyState
            icon={Check}
            title="You already have the free tools"
            description="Diet plan generator, workout logger, progress and nutrition log are free for every account. To get a coach, pick a coach and a paid plan."
          >
            <div className="flex flex-wrap justify-center gap-3">
              <Button onClick={() => navigate('/dashboard')}>Go to dashboard</Button>
              <Button variant="secondary" onClick={() => navigate('/trainers')}>Browse coaches</Button>
            </div>
          </EmptyState>
        </div>
      </div>
    )
  }

  const selectedFromList = trainers.find(t => t._id === selectedId)
  const coach = quote?.trainer || selectedFromList || null
  const current = user?.subscriptionTier && user.subscriptionTier !== 'free' && user.assignedTrainer ? user.assignedTrainer : null
  const isRenewal = current && current._id === selectedId && user.subscriptionTier === plan

  // ═══════════════════════════════════════════════════════════════════════════
  // STEP 1: SELECT COACH
  // ═══════════════════════════════════════════════════════════════════════════
  if (step === 1) {
    return (
      <div className="max-w-6xl mx-auto py-4 px-4 space-y-6 pb-20">
        <PageHeader
          eyebrow="MEMBERSHIP CHECKOUT"
          title="Choose your coach"
          callout={plan === 'personal_training'
            ? 'Personal Training is sold by personal trainers only. Pick the trainer you want to work with.'
            : 'Pick the coach you want for your Wellness plan.'}
          action={<span className="text-xs font-bold px-3 py-1 rounded-pill bg-ink-950 text-white">STEP 1 / 2</span>}
        />

        {trainersState.loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[0, 1, 2].map(i => <SkeletonCard key={i} lines={3} />)}
          </div>
        ) : trainersState.error ? (
          <div className="glass-l1 rounded-panel">
            <EmptyState icon={AlertCircle} title="Coaches could not be loaded" description={trainersState.error} actionLabel="Retry" onAction={retryTrainers} />
          </div>
        ) : trainers.length === 0 ? (
          <div className="glass-l1 rounded-panel">
            <EmptyState
              icon={UserCheck}
              title="No coaches available for this plan"
              description="No approved coach is selling this plan right now. Please check back later or look at another plan."
              actionLabel="See plans"
              onAction={() => navigate('/plans')}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" role="radiogroup" aria-label="Coaches">
            {trainers.map(trainer => {
              const isSelected = selectedId === trainer._id
              const price = coachPrice(trainer, plan)
              return (
                <button
                  key={trainer._id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelectedId(trainer._id)}
                  className={`relative text-left p-6 rounded-panel transition-all cursor-pointer border ${
                    isSelected
                      ? 'glass-l2 border-ink-950 shadow-card'
                      : 'glass-l1 border-glass-border hover:border-black/20 hover:bg-white/80'
                  }`}
                >
                  {isSelected && (
                    <div className="absolute top-4 right-4 w-6 h-6 rounded-full bg-ink-950 text-white flex items-center justify-center shadow-sm">
                      <Check size={12} strokeWidth={3} />
                    </div>
                  )}

                  <Avatar src={trainer.profilePhoto || trainer.avatar} name={trainer.name} size="lg" className="mb-4" />

                  <h3 className="text-ink-950 font-bold text-base mb-0.5">{trainer.name}</h3>
                  <p className="text-xs text-ink-500 font-medium mb-3">{roleLabel(trainer.role)}</p>

                  <div className="flex items-center gap-1.5 mb-3 text-xs">
                    {trainer.rating != null ? (
                      <>
                        <Star size={13} className="text-ink-950 fill-ink-950" aria-hidden="true" />
                        <span className="text-ink-950 font-bold tabular-nums">{trainer.rating.toFixed(1)}</span>
                        <span className="text-ink-500">({trainer.reviewCount} {trainer.reviewCount === 1 ? 'review' : 'reviews'})</span>
                      </>
                    ) : (
                      <span className="text-ink-500">No reviews yet</span>
                    )}
                  </div>

                  {trainer.specialties?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {trainer.specialties.slice(0, 3).map((s) => (
                        <span key={s} className="text-xs font-medium text-ink-700 bg-black/5 px-2.5 py-0.5 rounded-pill">{s}</span>
                      ))}
                    </div>
                  )}

                  {trainer.languagesSpoken?.length > 0 && (
                    <p className="text-xs text-ink-500 mt-3">Speaks: {trainer.languagesSpoken.join(', ')}</p>
                  )}

                  {price != null && (
                    <p className="text-sm font-bold text-ink-950 mt-3 tabular-nums">
                      {formatINR(price)} <span className="text-xs font-medium text-ink-500">/ {PERIOD_DAYS} days</span>
                    </p>
                  )}
                </button>
              )
            })}
          </div>
        )}

        <div className="flex justify-between items-center pt-4 border-t border-line">
          <Link to="/plans" className="text-xs font-semibold text-ink-500 hover:text-ink-950 inline-flex items-center gap-1">
            <ChevronLeft size={14} aria-hidden="true" /> Back to plans
          </Link>
          <Button onClick={goToPayment} disabled={!selectedId}>
            Continue to payment <ChevronRight size={16} className="ml-1" aria-hidden="true" />
          </Button>
        </div>
      </div>
    )
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // STEP 2: PAYMENT
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="max-w-5xl mx-auto py-4 px-4 space-y-6 pb-20">
      <PageHeader
        eyebrow="PAYMENT CHECKOUT"
        title="Complete your order"
        callout="Payments are processed securely by Razorpay."
        action={<span className="text-xs font-bold px-3 py-1 rounded-pill bg-ink-950 text-white">STEP 2 / 2</span>}
      />

      {verifyFailed && (
        <div role="alert" className="glass-l1 rounded-panel p-5 border border-black/10 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div className="flex items-start gap-3">
            <AlertCircle size={18} className="text-status-danger shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-ink-950">We could not confirm your payment yet</p>
              <p className="text-xs text-ink-500 mt-0.5">
                {verifyFailed} If money was taken, your plan is activated automatically once Razorpay confirms it. Do not pay again.
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={checkStatus}>Check status</Button>
        </div>
      )}

      {quoteState.loading ? (
        <div className="grid md:grid-cols-12 gap-8">
          <SkeletonCard lines={5} className="md:col-span-7" />
          <SkeletonCard lines={3} className="md:col-span-5" />
        </div>
      ) : quoteState.error ? (
        <div className="glass-l1 rounded-panel">
          <EmptyState icon={AlertCircle} title="This coach cannot be booked for this plan" description={quoteState.error}>
            <div className="flex flex-wrap justify-center gap-3">
              <Button variant="secondary" onClick={retryQuote}>Retry</Button>
              <Button onClick={() => { setSelectedId(null); setStep(1) }}>Choose another coach</Button>
            </div>
          </EmptyState>
        </div>
      ) : quote ? (
        <div className="grid md:grid-cols-12 gap-8 items-start">
          {/* Left: summary */}
          <div className="md:col-span-7 space-y-5">
            {coach && (
              <div className="glass-l1 p-4 rounded-tile flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <Avatar src={coach.profilePhoto || coach.avatar} name={coach.name} size="md" />
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-ink-950 truncate">{coach.name}</h4>
                    <p className="text-xs text-ink-500">{roleLabel(coach.role)}</p>
                  </div>
                </div>
                <Button variant="secondary" size="xs" onClick={() => setStep(1)} disabled={paying}>Change coach</Button>
              </div>
            )}

            <div className="glass-l2 rounded-panel p-6 space-y-5">
              <div className="flex justify-between items-start border-b border-line pb-4 gap-4">
                <div>
                  <h3 className="font-bold text-ink-950 text-base">{planInfo.name} plan</h3>
                  <p className="text-xs text-ink-500 mt-0.5">
                    One-time payment for {quote.periodDays || PERIOD_DAYS} days of access. It does not renew automatically.
                  </p>
                </div>
                <p className="font-extrabold text-xl text-ink-950 tabular-nums shrink-0">{formatINR(quote.amount)}</p>
              </div>

              <ul className="space-y-2.5">
                {planInfo.features.filter(f => f.included).map((f) => (
                  <li key={f.text} className="flex items-center gap-2.5 text-xs text-ink-700">
                    <span className="w-4 h-4 rounded-full bg-ink-950 text-white flex items-center justify-center shrink-0" aria-hidden="true">
                      <Check size={10} strokeWidth={3} />
                    </span>
                    <span>{f.text}</span>
                  </li>
                ))}
              </ul>

              <div className="flex justify-between pt-4 border-t border-line text-sm">
                <span className="font-bold text-ink-950">Total</span>
                <span className="font-extrabold text-lg text-ink-950 tabular-nums">{formatINR(quote.amount)} {quote.currency && quote.currency !== 'INR' ? quote.currency : ''}</span>
              </div>
            </div>

            {current && (
              <div className="glass-l1 rounded-tile p-4 flex items-start gap-3 text-xs text-ink-700">
                <Info size={16} className="shrink-0 mt-0.5 text-ink-950" aria-hidden="true" />
                <p>
                  {isRenewal
                    ? `You already have this plan with ${current.name}${user.subscriptionExpiresAt ? ` until ${formatDate(user.subscriptionExpiresAt, user.timezone)}` : ''}. Paying again adds ${PERIOD_DAYS} days to your current access.`
                    : `You currently have the ${PLANS[user.subscriptionTier]?.name || ''} plan with ${current.name}. This purchase replaces it, and a fresh ${PERIOD_DAYS}-day period starts today.`}
                </p>
              </div>
            )}
          </div>

          {/* Right: pay */}
          <div className="md:col-span-5 space-y-5">
            <div className="glass-l1 rounded-panel p-6 space-y-5">
              <div className="flex items-center gap-2 text-xs font-bold text-ink-500 uppercase tracking-wider">
                <ShieldCheck size={16} className="text-ink-950" aria-hidden="true" />
                <span>Secure checkout</span>
              </div>

              <p className="text-xs text-ink-500 leading-relaxed">
                Pay with UPI, cards, net banking or wallets in the Razorpay window. Your coach is assigned as soon as the payment is confirmed.
              </p>

              <Button onClick={handlePayment} disabled={paying} fullWidth size="lg">
                {paying ? (
                  <><Loader2 size={16} className="animate-spin mr-2" aria-hidden="true" /> Waiting for payment…</>
                ) : (
                  <><Lock size={15} className="mr-2" aria-hidden="true" /> Pay {formatINR(quote.amount)}</>
                )}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="glass-l1 rounded-panel">
          <EmptyState icon={UserCheck} title="Choose a coach first" actionLabel="Choose a coach" onAction={() => setStep(1)} />
        </div>
      )}
    </div>
  )
}

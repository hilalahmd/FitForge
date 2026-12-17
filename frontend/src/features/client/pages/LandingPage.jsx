import { useEffect, useRef, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../shared/context/AuthContext'
import {
  Utensils,
  ArrowRight
} from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import BeforeAfterSlider from '../components/BeforeAfterSlider'
import PricingSection from '../sections/PricingSection'
import { apiClient } from '../../../shared/utils/api'
import { homePathFor } from '../../../shared/utils/navigation'
import Button from '../../../shared/components/Button'
import { PERIOD_DAYS, MIN_PRICE, formatINR } from '../utils/plans'
import {
  LabelBox,
  MetaCorner
} from '../../../shared/components/EditorialPrimitives'

const slideVariants = {
  initial: { opacity: 0, y: 16 },
  animate: { 
    opacity: 1, 
    y: 0, 
    transition: { 
      duration: 0.5, 
      ease: [0.25, 0.1, 0.25, 1],
      staggerChildren: 0.08,
      delayChildren: 0.1
    } 
  },
  exit: { 
    opacity: 0, 
    y: -12, 
    transition: { duration: 0.35, ease: [0.25, 0.1, 0.25, 1] } 
  }
}

const itemVariants = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.25, 0.1, 0.25, 1] } }
}

// --- Slide Presentation Wrapper ---
const Slide = ({ isActive, children, isHero = false }) => {
  if (isHero) {
    if (!isActive) return null
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center w-full h-full z-20 overflow-hidden pointer-events-auto">
        {children}
      </div>
    )
  }

  return (
    <AnimatePresence mode="wait">
      {isActive && (
        <motion.div
          variants={slideVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          className="absolute inset-0 flex flex-col items-center justify-center w-full h-full z-20 overflow-hidden pointer-events-auto"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default function LandingPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [topTrainers, setTopTrainers] = useState([])
  const [coachTotal, setCoachTotal] = useState(null)

  // --- Slide Logic ---
  const [currentSlide, setCurrentSlide] = useState(0)
  const totalSlides = 6
  const isAnimating = useRef(false)
  const touchStartY = useRef(0)

  // Real coaches from the public directory (most reviewed first).
  useEffect(() => {
    const controller = new AbortController()
    apiClient.get('/trainers', { params: { limit: 8 }, signal: controller.signal })
      .then(({ data }) => {
        setTopTrainers(data.data || [])
        setCoachTotal(typeof data.total === 'number' ? data.total : null)
      })
      .catch(() => { /* the coach slide falls back to a link to the directory */ })
    return () => controller.abort()
  }, [])

  // Dispatch custom event to notify Navbar of slide transition
  useEffect(() => {
    const event = new CustomEvent('landingSlideChange', {
      detail: { slideIndex: currentSlide }
    })
    window.dispatchEvent(event)
  }, [currentSlide])

  const goToNext = useCallback(() => {
    if (isAnimating.current) return
    if (currentSlide < totalSlides - 1) {
      isAnimating.current = true
      setCurrentSlide((prev) => prev + 1)
      setTimeout(() => {
        isAnimating.current = false
      }, 700)
    }
  }, [currentSlide])

  const goToPrev = useCallback(() => {
    if (isAnimating.current) return
    if (currentSlide > 0) {
      isAnimating.current = true
      setCurrentSlide((prev) => prev - 1)
      setTimeout(() => {
        isAnimating.current = false
      }, 700)
    }
  }, [currentSlide])

  useEffect(() => {
    const handleWheel = (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      if (Math.abs(e.deltaY) < 14) return

      if (e.deltaY > 0) {
        goToNext()
      } else {
        goToPrev()
      }
    }

    const handleTouchStart = (e) => {
      touchStartY.current = e.touches[0].clientY
    }

    const handleTouchMove = (e) => {
      const touchEndY = e.touches[0].clientY
      const diff = touchStartY.current - touchEndY

      if (Math.abs(diff) > 40) {
        if (diff > 0) {
          goToNext()
        } else {
          goToPrev()
        }
        touchStartY.current = touchEndY
      }
    }

    window.addEventListener('wheel', handleWheel, { passive: true })
    window.addEventListener('touchstart', handleTouchStart, { passive: true })
    window.addEventListener('touchmove', handleTouchMove, { passive: true })

    document.body.style.overscrollBehavior = 'none'
    document.body.style.overflow = 'hidden'

    return () => {
      window.removeEventListener('wheel', handleWheel)
      window.removeEventListener('touchstart', handleTouchStart)
      window.removeEventListener('touchmove', handleTouchMove)
      document.body.style.overscrollBehavior = 'auto'
      document.body.style.overflow = 'auto'
    }
  }, [goToNext, goToPrev])

  return (
    <div className="fixed inset-0 min-h-screen min-h-[100svh] w-full overflow-hidden overflow-x-hidden text-[#0B0B0C] font-sans selection:bg-[#0B0B0C] selection:text-white" style={{ zIndex: 40 }}>
      {/* ── 1. BOTTOM LAYER (z-0): Light Gray Gradient Background ── */}
      <div 
        className="absolute inset-0 pointer-events-none overflow-hidden select-none z-0" 
        aria-hidden="true"
        style={{ background: 'linear-gradient(180deg, #c9c9cd 0%, #b4b4b9 100%)' }}
      />

      {/* ── 2. ATHLETE CUTOUT LAYER (z-10): Reused Athlete Cutout PNG in Midground ── */}
      <div 
        className="absolute inset-0 pointer-events-none select-none z-10 overflow-hidden flex items-end justify-center sm:justify-end" 
        aria-hidden="true"
      >
        <div className="h-[75%] sm:h-[85%] lg:h-[95%] w-full sm:w-[65%] lg:w-[58%] xl:w-[54%] flex items-end justify-center sm:justify-end sm:pr-4 md:pr-8 lg:pr-12 pointer-events-none">
          <img 
            src="/images/hero/hero-athlete-cutout.png" 
            alt="FitForge Athlete" 
            className="h-full w-auto max-w-full sm:max-w-none object-contain object-bottom pointer-events-none select-none"
          />
        </div>
      </div>

      {/* ── 3. HERO TEXT LAYER (z-20): Positioned In Front of Athlete with Difference Blend ── */}
      {currentSlide === 0 && (
        <div className="absolute inset-0 flex flex-col justify-between sm:justify-center w-full h-full pointer-events-auto z-20 pt-20 pb-8 sm:py-0 px-4 sm:px-8 md:px-12 lg:px-16 xl:px-24 select-none">
          <div className="w-full max-w-5xl flex flex-col items-center sm:items-start text-center sm:text-left">
            {/* Top Meta: Editorial Label + 01 / 06 Counter */}
            <div className="mb-3 sm:mb-6 flex items-center justify-between w-full max-w-[280px] sm:max-w-md font-sans text-[10px] sm:text-[11px] font-bold tracking-[0.15em] uppercase text-[#111111]">
              <span>FITFORGE EDITORIAL</span>
              <span>01 / 06</span>
            </div>

            {/* Headline with Difference Blend: Dark Gray on Light Gray, Pure White over Dark Clothes */}
            <h1 
              className="font-[800] font-sans uppercase select-none text-[clamp(2.75rem,11vw,9rem)] leading-[0.9] tracking-[-0.04em] text-white mix-blend-difference pointer-events-none"
              style={{ mixBlendMode: 'difference' }}
            >
              CONNECT. TRAIN.
              <br />
              TRANSFORM.
            </h1>

            {/* Bottom Meta & Callout */}
            <div className="mt-4 sm:mt-6 flex flex-col items-center sm:items-start gap-2">
              <span className="inline-block bg-[#111111] text-white rounded-[3px] px-3.5 py-1.5 font-sans text-[12px] font-bold uppercase tracking-[0.15em] shadow-sm select-none">
                Online coaching with real coaches
              </span>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mt-2">
                <Button to={user ? homePathFor(user) : '/auth/register'} variant="primary" size="sm">
                  {user ? 'Open dashboard' : 'Get started free'}
                </Button>
                <Button to="/trainers" variant="glass" size="sm">
                  Find a coach
                </Button>
              </div>
              <p className="text-[12px] font-sans uppercase tracking-[0.15em] font-bold text-[#111111]">
                Scroll or swipe to explore
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Other Slides Viewport (Slides 1 to 5) ── */}
      {currentSlide > 0 && (
        <div className="relative w-full h-full z-20">
          {/* SLIDE 1: Transformation Preview Teaser */}
          <Slide isActive={currentSlide === 1}>
            <div className="w-full h-full flex flex-col justify-center items-center px-4 sm:px-6 lg:px-8">
              <div className="max-w-6xl w-full mx-auto grid lg:grid-cols-12 gap-8 lg:gap-14 items-center">
                {/* Left Column: Editorial Headline & Copy */}
                <div className="lg:col-span-5 space-y-5 text-left z-20">
                  <motion.div variants={itemVariants}>
                    <MetaCorner label="FUTURE PHYSIQUE" current={2} total={6} />
                  </motion.div>

                  <motion.div variants={itemVariants} className="flex items-center gap-2.5">
                    <LabelBox>AI VISUALIZATION</LabelBox>
                    <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#55595F] font-semibold">
                      Predictive Morph
                    </span>
                  </motion.div>

                  <motion.h2 variants={itemVariants} className="text-3xl sm:text-5xl lg:text-[3.25rem] font-black font-sans text-[#0B0B0C] tracking-tight leading-[0.95] uppercase">
                    See Your Next Form Before You Begin.
                  </motion.h2>

                  <motion.p variants={itemVariants} className="text-sm sm:text-base text-[#55595F] leading-relaxed font-medium max-w-lg">
                    Upload body snapshots, specify your physical goals, and let our predictive engine generate a realistic preview of your transformed body.
                  </motion.p>

                  {/* Micro-features pill bar */}
                  <motion.div variants={itemVariants} className="flex flex-wrap items-center gap-2.5 pt-1 text-[#0B0B0C]">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/5 border border-black/10 text-xs font-bold tracking-wider uppercase">
                      AI-generated preview
                    </div>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/5 border border-black/10 text-xs font-bold tracking-wider uppercase text-[#55595F]">
                      Free with an account
                    </div>
                  </motion.div>

                  <motion.div variants={itemVariants} className="pt-2">
                    <Button
                      to="/transform-preview"
                      variant="primary"
                      size="lg"
                      className="shadow-elevated hover:shadow-hover"
                    >
                      Try Transform Preview <ArrowRight size={16} className="ml-2" />
                    </Button>
                  </motion.div>
                </div>

                {/* Right Column: Interactive Client Transformation Slider */}
                <motion.div variants={itemVariants} className="lg:col-span-7 flex justify-center lg:justify-end z-20">
                  <div className="relative group max-w-[480px] w-full">
                    {/* Ambient Glow */}
                    <div className="absolute -inset-1 bg-gradient-to-tr from-black/10 via-white/40 to-black/10 rounded-[32px] blur-md opacity-60 group-hover:opacity-100 transition duration-500 pointer-events-none" />

                    {/* Glassmorphic Frame */}
                    <div className="relative glass-l3 p-2.5 sm:p-3 rounded-[28px] border border-white/80 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.18)] bg-white/45 backdrop-blur-xl w-full">
                      <BeforeAfterSlider
                        beforeImage="/images/athlete-chubby.png"
                        afterImage="/images/athlete-fit.png"
                      />

                      {/* Card Bottom Meta Bar: High-End UI Detail */}
                      <div className="mt-2.5 px-2 py-1.5 flex items-center justify-between text-[10px] font-sans text-[#0B0B0C] border-t border-black/5">
                        <span className="font-bold tracking-wider uppercase text-[#0B0B0C] flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-black" />
                          Illustration, not a client result
                        </span>
                        <span className="font-semibold uppercase tracking-widest text-[#55595F]">
                          Slide left / right ⇄
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>
          </Slide>

          {/* SLIDE 2: AI Diet Generator Teaser */}
          <Slide isActive={currentSlide === 2}>
            <div className="w-full h-full flex flex-col justify-center items-center px-4 sm:px-6 lg:px-8">
              <div className="max-w-6xl w-full mx-auto grid lg:grid-cols-12 gap-8 lg:gap-16 items-center">
                {/* Left Column: Editorial Headline & Copy */}
                <div className="lg:col-span-6 space-y-5 text-left">
                  <motion.div variants={itemVariants}>
                    <MetaCorner label="PRECISION NUTRITION" current={3} total={6} />
                  </motion.div>
                  <motion.div variants={itemVariants}>
                    <LabelBox>FREE AI ENGINE</LabelBox>
                  </motion.div>
                  <motion.h2 variants={itemVariants} className="text-3xl sm:text-5xl font-black font-sans text-[#0B0B0C] tracking-tight leading-[0.95] uppercase">
                    Custom AI Diet
                    <br />
                    Generated in Seconds.
                  </motion.h2>
                  <motion.p variants={itemVariants} className="text-sm sm:text-base text-[#55595F] leading-relaxed font-medium max-w-xl">
                    Built from your body metrics, goal and food preference, with daily calorie and macro targets. Free accounts get 3 plans a month, and you can save the plan as a PDF.
                  </motion.p>
                  <motion.div variants={itemVariants} className="pt-2">
                    <Button
                      to="/free-diet-plan"
                      variant="primary"
                      size="lg"
                    >
                      Generate Free Diet Plan <Utensils size={16} className="ml-2" />
                    </Button>
                  </motion.div>
                </div>

                {/* Right Column: Monochrome Editorial Photo on Glass */}
                <motion.div variants={itemVariants} className="lg:col-span-6 hidden lg:flex justify-center">
                  <div className="glass-l3 p-3 rounded-[28px] border border-white/80 shadow-elevated max-w-[460px] w-full aspect-[4/5] overflow-hidden camera-float">
                    <img
                      src="/images/bw-hands-1.png"
                      alt="Nutrition Preparation"
                      className="w-full h-full object-cover rounded-[20px] filter grayscale contrast-110"
                    />
                  </div>
                </motion.div>
              </div>
            </div>
          </Slide>

          {/* SLIDE 3: Coaches from the public directory */}
          <Slide isActive={currentSlide === 3}>
            <div className="w-full h-full flex flex-col justify-center relative bg-white/40 backdrop-blur-xl border-y border-black/10 select-none">
              <div className="absolute top-10 inset-x-0 text-center">
                <span className="meta-corner">COACH DIRECTORY</span>
                <h2 className="text-sm font-bold uppercase tracking-[0.24em] text-[#0B0B0C] mt-1 font-sans">
                  MEET THE COACHES
                </h2>
              </div>

              {topTrainers.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-6 mt-14 gap-4">
                  <p className="text-sm text-[#55595F] font-medium max-w-md">
                    Browse every approved coach, their specialties, prices and reviews in the directory.
                  </p>
                  <Button to="/trainers" variant="primary" size="lg">
                    Browse coaches <ArrowRight size={16} className="ml-2" />
                  </Button>
                </div>
              ) : (
                <div className="w-full overflow-hidden flex items-center justify-center flex-1 mt-14 relative">
                  <div className={`flex w-max space-x-12 md:space-x-20 px-8 ${topTrainers.length >= 3 ? 'animate-marquee' : ''}`}>
                    {(topTrainers.length >= 3 ? [...topTrainers, ...topTrainers, ...topTrainers] : topTrainers).map((t, i) => {
                      const price = t.pricing?.wellnessMonthly
                      const isCopy = i >= topTrainers.length
                      return (
                        <button
                          type="button"
                          key={`${t._id}-${i}`}
                          onClick={() => navigate(`/trainers/${t._id}`)}
                          tabIndex={isCopy ? -1 : 0}
                          aria-hidden={isCopy || undefined}
                          aria-label={`View ${t.name}'s profile`}
                          className="flex flex-col items-center justify-center text-center w-[260px] sm:w-[340px] shrink-0 cursor-pointer group transition-transform duration-300 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B0B0C] rounded-2xl p-2"
                        >
                          <div className="text-[#0B0B0C] text-xs font-bold tracking-[0.18em] uppercase mb-4 opacity-70">
                            {t.rating != null ? `\u2605 ${t.rating.toFixed(1)} \u00B7 ${t.reviewCount} ${t.reviewCount === 1 ? 'review' : 'reviews'}` : 'New coach'}
                          </div>

                          <p className="text-[#55595F] text-xs font-bold uppercase tracking-[0.2em] mb-6 leading-relaxed max-w-[280px]">
                            {t.role === 'wellness_coach' ? 'Wellness coach' : 'Personal trainer'}
                            {t.specialties?.length ? ` \u00B7 ${t.specialties.slice(0, 2).join(', ')}` : ''}
                          </p>

                          <h3 className="text-2xl sm:text-4xl font-black font-sans text-[#0B0B0C] uppercase tracking-tight group-hover:text-[#55595F] transition-colors whitespace-nowrap">
                            {t.name}
                          </h3>

                          <div className="mt-4 flex flex-col items-center gap-1.5">
                            {price != null && (
                              <span className="text-xs text-[#55595F] font-bold uppercase tracking-wider">
                                From {formatINR(price)} / {PERIOD_DAYS} days
                              </span>
                            )}
                            <LabelBox className="text-xs py-0.5 px-2">View Profile</LabelBox>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </Slide>

          {/* SLIDE 4: Pricing Section */}
          <Slide isActive={currentSlide === 4}>
            <PricingSection />
          </Slide>

          {/* SLIDE 5: Final CTA & Platform Metrics */}
          <Slide isActive={currentSlide === 5}>
            <div className="w-full h-full flex flex-col justify-between items-center text-center px-4 sm:px-6 lg:px-8 pt-16 pb-8 relative">
              <div className="my-auto max-w-3xl mx-auto space-y-6">
                <motion.div 
                  variants={itemVariants}
                  className="text-white mix-blend-difference max-w-xs mx-auto"
                  style={{ mixBlendMode: 'difference' }}
                >
                  <MetaCorner label="FITFORGE MEMBERSHIP" current={6} total={6} />
                </motion.div>
                <motion.div variants={itemVariants}>
                  <LabelBox className="text-xs sm:text-sm py-1.5 px-4 tracking-[0.2em]">
                    YOUR TRANSFORMATION STARTS NOW
                  </LabelBox>
                </motion.div>
                <motion.h2 
                  variants={itemVariants} 
                  className="text-4xl sm:text-6xl font-black font-sans text-white mix-blend-difference tracking-tight uppercase leading-[0.95]"
                  style={{ mixBlendMode: 'difference' }}
                >
                  Ready to Forge Your Strength?
                </motion.h2>
                <motion.p 
                  variants={itemVariants} 
                  className="text-base sm:text-lg text-white mix-blend-difference font-medium max-w-xl mx-auto leading-relaxed"
                  style={{ mixBlendMode: 'difference' }}
                >
                  Start free with the diet generator and trackers. Add a personal trainer or wellness coach when you want one.
                </motion.p>
                <motion.div variants={itemVariants} className="pt-2">
                  <Button
                    to={user ? homePathFor(user) : '/auth/register'}
                    variant="primary"
                    size="xl"
                    className="border-2 border-white/80 shadow-[0_4px_24px_rgba(0,0,0,0.5),0_0_20px_rgba(255,255,255,0.3)] hover:border-white"
                  >
                    {user ? 'Open Dashboard' : 'Get Started Free'}
                  </Button>
                </motion.div>
              </div>

              {/* Platform facts (real numbers only) */}
              <motion.div variants={itemVariants} className="w-full max-w-5xl mx-auto glass-l2 border border-white/80 rounded-[24px] p-6 shadow-card">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
                  {[
                    coachTotal ? { value: coachTotal, label: coachTotal === 1 ? 'Approved coach' : 'Approved coaches' } : { value: 'Free', label: 'Account and trackers' },
                    { value: '3 / mo', label: 'Free AI diet plans' },
                    { value: formatINR(MIN_PRICE.wellness), label: `Coaching from, per ${PERIOD_DAYS} days` },
                    { value: `${PERIOD_DAYS} days`, label: 'Plans, no auto-renewal' }
                  ].map(fact => (
                    <div key={fact.label} className="p-2 rounded-xl">
                      <div className="text-3xl font-black text-[#0B0B0C] font-syne tabular-nums">{fact.value}</div>
                      <div className="text-xs font-bold text-[#55595F] uppercase tracking-[0.16em] mt-1">{fact.label}</div>
                    </div>
                  ))}
                </div>
              </motion.div>
            </div>
          </Slide>
        </div>
      )}

      {/* ── Slide Indicators (Right Edge) ── */}
      <div
        className="max-[420px]:hidden flex absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 flex-col items-end gap-1 sm:gap-2 z-50 select-none"
        aria-label="Slide indicators"
      >
        {[
          { idx: 0, label: 'Hero' },
          { idx: 1, label: 'Physique' },
          { idx: 2, label: 'Diet AI' },
          { idx: 3, label: 'Coaches' },
          { idx: 4, label: 'Pricing' },
          { idx: 5, label: 'Join' }
        ].map(({ idx, label }) => (
          <div key={idx} className="relative flex items-center group">
            <span className="absolute right-12 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity text-[10px] font-bold tracking-widest uppercase text-[#0B0B0C] bg-white/90 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/60 shadow-xs pointer-events-none whitespace-nowrap">
              {label}
            </span>

            <button
              onClick={() => setCurrentSlide(idx)}
              aria-label={`Jump to slide ${idx + 1}: ${label}`}
              className="min-w-[44px] min-h-[44px] flex items-center justify-end p-2 cursor-pointer focus:outline-none"
            >
              <span
                className={`rounded-full transition-all duration-300 block ${
                  currentSlide === idx
                    ? 'w-8 h-1.5 bg-[#0B0B0C] opacity-100 shadow-xs'
                    : 'w-3 h-1 bg-black/25 hover:bg-[#0B0B0C] hover:w-6 opacity-60 hover:opacity-100'
                }`}
              />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

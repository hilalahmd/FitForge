import { useEffect, useRef, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../shared/context/AuthContext'
import {
  Utensils,
  Pause,
  Play,
  ArrowRight
} from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import BeforeAfterSlider from '../components/BeforeAfterSlider'
import PricingSection from '../sections/PricingSection'
import API from '../../../shared/utils/api'
import Button from '../../../shared/components/Button'
import {
  EditorialHeadline,
  LabelBox,
  LabelStack,
  MetaCorner
} from '../../../shared/components/EditorialPrimitives'

// --- Slide Presentation Wrapper ---
const Slide = ({ isActive, children }) => {
  return (
    <AnimatePresence>
      {isActive && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          style={{ willChange: 'opacity' }}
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
  const { user, role } = useAuth()
  const [topTrainers, setTopTrainers] = useState([])

  // --- Slide Logic ---
  const [currentSlide, setCurrentSlide] = useState(0)
  const totalSlides = 6
  const isAnimating = useRef(false)
  const touchStartY = useRef(0)

  // Video playback & accessibility control
  const videoRef = useRef(null)
  const [isPlaying, setIsPlaying] = useState(true)

  const toggleVideoPlayback = () => {
    if (!videoRef.current) return
    if (isPlaying) {
      videoRef.current.pause()
      setIsPlaying(false)
    } else {
      videoRef.current.play()
      setIsPlaying(true)
    }
  }

  useEffect(() => {
    const fetchTopTrainers = async () => {
      try {
        const res = await fetch(`${API}/trainers`)
        if (res.ok) {
          const data = await res.json()
          setTopTrainers(data.slice(0, 4))
        }
      } catch (err) {
        console.error('Error fetching trainers:', err)
      }
    }
    fetchTopTrainers()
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
      }, 800)
    }
  }, [currentSlide])

  const goToPrev = useCallback(() => {
    if (isAnimating.current) return
    if (currentSlide > 0) {
      isAnimating.current = true
      setCurrentSlide((prev) => prev - 1)
      setTimeout(() => {
        isAnimating.current = false
      }, 800)
    }
  }, [currentSlide])

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.play().catch((err) => console.log('Video autoplay blocked:', err))
    }

    const handleWheel = (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      if (Math.abs(e.deltaY) < 12) return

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

      if (Math.abs(diff) > 35) {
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
    <div className="fixed inset-0 h-[100dvh] w-full overflow-hidden bg-canvas text-[#0B0B0C] font-['Inter_Tight'] selection:bg-[#0B0B0C] selection:text-white z-50">
      {/* ── Global Background Video with Studio Scrim & Film Grain ── */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden bg-[#BDBEC1]">
        <video
          ref={videoRef}
          autoPlay
          loop
          muted
          playsInline
          poster="/images/hero/hero-full-bleed-athlete.jpg"
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
            currentSlide === 2 || currentSlide === 3 ? 'opacity-20 filter grayscale contrast-125' : 'opacity-70 filter grayscale contrast-110'
          }`}
        >
          <source src="/videos/hero-bg.mp4" type="video/mp4" />
        </video>

        {/* Studio Mid-Grey Gradient Scrim for WCAG Contrast */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#A9ABAE]/60 via-[#BDBEC1]/40 to-[#D2D3D5]/80 pointer-events-none" />

        {/* Film Grain Texture */}
        <div
          className="absolute inset-0 z-10 opacity-[0.025] pointer-events-none mix-blend-overlay"
          style={{
            backgroundImage:
              'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 256 256\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'noise\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.85\' numOctaves=\'3\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noise)\'/%3E%3C/svg%3E")'
          }}
        />
      </div>

      {/* ── Slides Viewport ── */}
      <div className="relative z-10 w-full h-full">
        {/* SLIDE 0: Hero Editorial Composition */}
        <Slide isActive={currentSlide === 0}>
          <div className="flex flex-col items-center justify-center w-full max-w-5xl mx-auto px-6 text-center select-none">
            <MetaCorner label="FITFORGE EDITORIAL" current={1} total={6} className="mb-6 max-w-md mx-auto" />

            <EditorialHeadline size="xl" className="text-[#0B0B0C] mb-4">
              CONNECT. TRAIN.
              <br />
              TRANSFORM.
            </EditorialHeadline>

            <div className="mt-2 flex flex-col items-center gap-1.5">
              <LabelBox className="text-xs sm:text-sm py-1.5 px-4 tracking-[0.2em]">
                India's #1 Live Coaching Platform
              </LabelBox>
              <p className="text-xs text-[#55595F] uppercase tracking-[0.16em] mt-3 font-semibold">
                Scroll or swipe to explore the system
              </p>
            </div>
          </div>
        </Slide>

        {/* SLIDE 1: Transformation Preview Teaser */}
        <Slide isActive={currentSlide === 1}>
          <div className="w-full h-full flex flex-col justify-center items-center px-4 sm:px-6 lg:px-8">
            <div className="max-w-6xl w-full mx-auto grid lg:grid-cols-12 gap-8 lg:gap-16 items-center">
              {/* Left: Interactive Client Transformation Slider */}
              <div className="lg:col-span-7 flex justify-center">
                <div className="glass-l3 p-2 sm:p-3 rounded-[28px] border border-white/80 shadow-[0_20px_48px_rgba(11,11,12,0.12)] max-w-[500px] w-full">
                  <BeforeAfterSlider
                    beforeImage="/images/athlete-chubby.png"
                    afterImage="/images/athlete-fit.png"
                  />
                </div>
              </div>

              {/* Right: Editorial Copy & Action */}
              <div className="lg:col-span-5 space-y-5 text-left">
                <MetaCorner label="FUTURE PHYSIQUE" current={2} total={6} />
                <LabelBox>AI VISUALIZATION</LabelBox>
                <h2 className="text-3xl sm:text-5xl font-black font-['Inter_Tight'] text-[#0B0B0C] tracking-tight leading-[0.95] uppercase">
                  See Your Next Form Before You Begin.
                </h2>
                <p className="text-sm sm:text-base text-[#55595F] leading-relaxed font-medium">
                  Upload 4 body snapshots, specify your physical goals, and let our predictive engine generate a realistic preview of your transformed body.
                </p>
                <div className="pt-2">
                  <Button
                    onClick={() => navigate('/transform-preview')}
                    variant="primary"
                    size="lg"
                  >
                    Try Transform Preview <ArrowRight size={16} className="ml-2" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </Slide>

        {/* SLIDE 2: AI Diet Generator Teaser */}
        <Slide isActive={currentSlide === 2}>
          <div className="w-full h-full flex flex-col justify-center items-center px-4 sm:px-6 lg:px-8">
            <div className="max-w-6xl w-full mx-auto grid lg:grid-cols-12 gap-8 lg:gap-16 items-center">
              {/* Left Column: Editorial Headline & Copy */}
              <div className="lg:col-span-6 space-y-5 text-left">
                <MetaCorner label="PRECISION NUTRITION" current={3} total={6} />
                <LabelBox>FREE AI ENGINE</LabelBox>
                <h2 className="text-3xl sm:text-5xl font-black font-['Inter_Tight'] text-[#0B0B0C] tracking-tight leading-[0.95] uppercase">
                  Custom AI Diet
                  <br />
                  Generated in Seconds.
                </h2>
                <p className="text-sm sm:text-base text-[#55595F] leading-relaxed font-medium max-w-xl">
                  Tailored specifically to your metabolic targets and Indian food preferences. Zero guesswork, calculated macros, and instant PDF download.
                </p>
                <div className="pt-2">
                  <Button
                    onClick={() => navigate('/free-diet-plan')}
                    variant="primary"
                    size="lg"
                  >
                    Generate Free Diet Plan <Utensils size={16} className="ml-2" />
                  </Button>
                </div>
              </div>

              {/* Right Column: Monochrome Editorial Photo on Glass */}
              <div className="lg:col-span-6 hidden lg:flex justify-center">
                <div className="glass-l3 p-3 rounded-[28px] border border-white/80 shadow-[0_20px_48px_rgba(11,11,12,0.12)] max-w-[460px] w-full aspect-[4/5] overflow-hidden">
                  <img
                    src="/images/bw-hands-1.png"
                    alt="Nutrition Preparation"
                    className="w-full h-full object-cover rounded-[20px] filter grayscale contrast-110"
                  />
                </div>
              </div>
            </div>
          </div>
        </Slide>

        {/* SLIDE 3: Coaches Marquee (REF-A Studio Typography) */}
        <Slide isActive={currentSlide === 3}>
          <div className="w-full h-full flex flex-col justify-center relative bg-white/40 backdrop-blur-xl border-y border-black/10 select-none">
            <div className="absolute top-10 inset-x-0 text-center">
              <span className="meta-corner">CERTIFIED COACH DIRECTORY</span>
              <h2 className="text-sm font-bold uppercase tracking-[0.24em] text-[#0B0B0C] mt-1 font-['Inter_Tight']">
                ELITE ATHLETIC MENTORS
              </h2>
            </div>

            <div className="w-full overflow-hidden flex items-center justify-center flex-1 mt-14 relative">
              <div className="flex w-max animate-marquee space-x-12 md:space-x-20 px-8">
                {[...topTrainers, ...topTrainers, ...topTrainers, ...topTrainers, ...topTrainers].map((t, i) => {
                  const name = t.userId?.name || 'COACH'
                  const price = t.role === 'wellness_coach' ? t.pricing?.wellnessMonthly : t.pricing?.personalTrainingMonthly
                  const quote =
                    t.specialties && t.specialties[0] && typeof t.specialties[0] === 'string'
                      ? `"${t.specialties[0].toUpperCase()} · SPECIALIST"`
                      : '"FUNCTIONAL STRENGTH & LONGEVITY"'

                  return (
                    <div
                      key={`${t._id || 'trainer'}-${i}`}
                      onClick={() => navigate('/trainers')}
                      className="flex flex-col items-center justify-center text-center w-[260px] sm:w-[340px] shrink-0 cursor-pointer group"
                    >
                      <div className="text-[#0B0B0C] text-xs tracking-[0.25em] mb-4 opacity-70">
                        ★★★★★
                      </div>

                      <p className="text-[#55595F] text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.2em] mb-6 leading-relaxed max-w-[280px]">
                        {quote}
                      </p>

                      <h3 className="text-2xl sm:text-4xl font-black font-['Inter_Tight'] text-[#0B0B0C] uppercase tracking-tight group-hover:text-[#55595F] transition-colors whitespace-nowrap">
                        {name}
                      </h3>

                      <div className="mt-4 flex flex-col items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-y-2 group-hover:translate-y-0">
                        <span className="text-[10px] text-[#55595F] font-bold uppercase tracking-wider">
                          From ₹{price || 999}/mo
                        </span>
                        <LabelBox className="text-[9px] py-0.5 px-2">View Profile</LabelBox>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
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
              <MetaCorner label="FITFORGE MEMBERSHIP" current={6} total={6} className="max-w-xs mx-auto" />
              <LabelBox className="text-xs sm:text-sm py-1.5 px-4 tracking-[0.2em]">
                YOUR TRANSFORMATION STARTS NOW
              </LabelBox>
              <h2 className="text-4xl sm:text-6xl font-black font-['Inter_Tight'] text-[#0B0B0C] tracking-tight uppercase leading-[0.95]">
                Ready to Forge Your Strength?
              </h2>
              <p className="text-base sm:text-lg text-[#55595F] font-medium max-w-xl mx-auto leading-relaxed">
                Connect with elite personal trainers and registered dietitians today. Complete daily accountability at your fingertips.
              </p>
              <div className="pt-2">
                <Button
                  onClick={() => {
                    if (user) {
                      navigate(role === 'admin' ? '/admin' : role === 'trainer' ? '/trainer/dashboard' : '/dashboard')
                    } else {
                      navigate('/auth/register')
                    }
                  }}
                  variant="primary"
                  size="xl"
                >
                  {user ? 'Open Dashboard' : 'Get Started Free'}
                </Button>
              </div>
            </div>

            {/* Platform Metrics Bar */}
            <div className="w-full max-w-5xl mx-auto glass-l2 border border-white/80 rounded-[24px] p-6 shadow-sm">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
                <div>
                  <div className="text-3xl font-black text-[#0B0B0C] font-['Syne']">500+</div>
                  <div className="text-[10px] font-bold text-[#55595F] uppercase tracking-[0.16em] mt-1">
                    Certified Trainers
                  </div>
                </div>
                <div>
                  <div className="text-3xl font-black text-[#0B0B0C] font-['Syne']">10,000+</div>
                  <div className="text-[10px] font-bold text-[#55595F] uppercase tracking-[0.16em] mt-1">
                    Active Clients
                  </div>
                </div>
                <div>
                  <div className="text-3xl font-black text-[#0B0B0C] font-['Syne']">4.9★</div>
                  <div className="text-[10px] font-bold text-[#55595F] uppercase tracking-[0.16em] mt-1">
                    Average Rating
                  </div>
                </div>
                <div>
                  <div className="text-3xl font-black text-[#0B0B0C] font-['Syne']">6</div>
                  <div className="text-[10px] font-bold text-[#55595F] uppercase tracking-[0.16em] mt-1">
                    Regional Languages
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Slide>
      </div>

      {/* ── Slide Indicators (Right Edge) ── */}
      <div
        className="absolute right-4 sm:right-6 top-1/2 -translate-y-1/2 flex flex-col items-end gap-3 z-50 select-none"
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
            <span className="absolute right-10 opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-bold tracking-widest uppercase text-[#0B0B0C] bg-white/90 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/60 shadow-xs pointer-events-none whitespace-nowrap">
              {label}
            </span>

            <button
              onClick={() => setCurrentSlide(idx)}
              aria-label={`Jump to slide ${idx + 1}: ${label}`}
              className={`rounded-full transition-all duration-300 cursor-pointer ${
                currentSlide === idx
                  ? 'w-8 h-1.5 bg-[#0B0B0C] opacity-100 shadow-xs'
                  : 'w-3 h-1 bg-black/25 hover:bg-[#0B0B0C] hover:w-6 opacity-60 hover:opacity-100'
              }`}
            />
          </div>
        ))}
      </div>

      {/* ── Video Pause / Play Accessible Control (Bottom-Left) ── */}
      <button
        onClick={toggleVideoPlayback}
        aria-label={isPlaying ? 'Pause background video' : 'Play background video'}
        className="absolute bottom-4 left-4 z-50 flex items-center gap-2 px-3 py-1.5 rounded-full glass-l2 border border-white/80 text-[10px] font-bold uppercase tracking-wider text-[#0B0B0C] hover:bg-white transition-colors cursor-pointer shadow-xs select-none"
      >
        {isPlaying ? <Pause size={12} /> : <Play size={12} />}
        <span>{isPlaying ? 'Pause Video' : 'Play Video'}</span>
      </button>
    </div>
  )
}

import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import morgan from 'morgan'
import helmet from 'helmet'
import mongoose from 'mongoose'
import crypto from 'crypto'

import { getAllowedOrigins } from './config/env.js'
import { rejectOperatorKeys } from './middleware/validate.js'
import { errorHandler } from './shared/http/errors.js'
import { globalLimiter } from './middleware/rateLimits.js'
import { csrfGuard } from './middleware/csrf.js'
import { UPLOAD_DIR } from './shared/services/storage.service.js'

import authRoutes from './modules/auth/auth.routes.js'
import userRoutes from './modules/users/user.routes.js'
import trainerRoutes from './modules/trainers/trainer.routes.js'
import adminRoutes from './modules/admin/admin.routes.js'
import managerRoutes from './modules/manager/manager.routes.js'
import notificationRoutes from './modules/notifications/notification.routes.js'
import reportRoutes from './modules/reports/report.routes.js'
import foodAiRoutes from './modules/food-ai/foodai.routes.js'
import transformationRoutes from './modules/transformation/transformation.routes.js'
import workoutRoutes from './modules/workout/workout.routes.js'
import chatRoutes from './modules/chat/chat.routes.js'
import nutritionRoutes from './modules/nutrition/nutrition.routes.js'
import progressRoutes from './modules/progress/progress.routes.js'
import scheduleRoutes from './modules/schedule/schedule.routes.js'
import paymentRoutes from './modules/payment/payment.routes.js'
import payoutRoutes from './modules/payouts/payout.routes.js'
import ragRoutes from './modules/rag/rag.routes.js'
import { setRealtime } from './shared/services/notify.service.js'

// Reject query operators hidden in user input (e.g. {"$ne": null}) at the driver layer.
// Legitimate operator filters in the code are wrapped in mongoose.trusted().
// (sanitizeProjection is not enabled: no projection comes from user input, and it blocks select('+password').)
mongoose.set('sanitizeFilter', true)
mongoose.set('strictQuery', true)

/** Routes that accept large JSON bodies (base64 images). Everything else gets a small limit. */
const LARGE_BODY_ROUTES = [
  /^\/api\/food-ai\/analyze-image$/,
  /^\/api\/transformation\/(analyze|generate-image)$/
]

export const createApp = ({ io } = {}) => {
  const app = express()
  const isProd = process.env.NODE_ENV === 'production'
  const allowedOrigins = getAllowedOrigins()

  app.disable('x-powered-by')
  // How many proxies sit in front of the app, so req.ip is the visitor and not a proxy (rate limits use it).
  // Too low and every visitor shares one address; too high and a caller can forge theirs. See render.yaml.
  app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 1))

  app.use((req, res, next) => {
    req.id = crypto.randomUUID()
    res.setHeader('X-Request-Id', req.id)
    next()
  })

  // The API only serves JSON, so its CSP can be locked down completely.
  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'none'"], formAction: ["'none'"] }
    },
    crossOriginResourcePolicy: { policy: 'same-site' },
    hsts: isProd ? { maxAge: 31536000, includeSubDomains: true } : false,
    referrerPolicy: { policy: 'no-referrer' }
  }))

  if (process.env.NODE_ENV !== 'test') {
    // Never log query strings: reset tokens and other secrets can travel there.
    morgan.token('path', (req) => (req.originalUrl || '').split('?')[0])
    app.use(morgan(isProd
      ? ':remote-addr :method :path :status :res[content-length] - :response-time ms'
      : ':method :path :status :response-time ms'))
  }

  app.use(cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
      callback(new Error('Not allowed by CORS'))
    },
    credentials: true
  }))

  // Body parsing: 100kb by default; 10mb only on the image routes (a 6 MB photo as base64).
  const keepRaw = (req, res, buf) => { req.rawBody = buf }
  const smallJson = express.json({ limit: '100kb', verify: keepRaw })
  const largeJson = express.json({ limit: '10mb' })
  app.use((req, res, next) => {
    const path = req.originalUrl.split('?')[0]
    return (LARGE_BODY_ROUTES.some(r => r.test(path)) ? largeJson : smallJson)(req, res, next)
  })
  app.use(cookieParser())
  app.use(rejectOperatorKeys)
  app.use('/api', csrfGuard)

  setRealtime(io)
  if (io) {
    app.use((req, res, next) => { req.io = io; next() })
  } else {
    // Tests run without sockets: a no-op emitter keeps controllers simple.
    const noop = { to: () => noop, emit: () => noop }
    app.use((req, res, next) => { req.io = noop; next() })
  }

  if (!isProd) {
    // Local file storage fallback (no Cloudinary keys). Never enabled in production.
    app.use('/uploads', express.static(UPLOAD_DIR, {
      fallthrough: false,
      dotfiles: 'deny',
      setHeaders: (res) => { res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin') }
    }))
  }

  app.get('/', (req, res) => res.json({ message: 'FitForge API' }))
  app.get('/api/health', (req, res) => {
    const ok = mongoose.connection.readyState === 1
    res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'degraded' })
  })

  app.use('/api', globalLimiter)

  app.use('/api/auth', authRoutes)
  app.use('/api/users', userRoutes)
  app.use('/api/trainers', trainerRoutes)
  app.use('/api/admin', adminRoutes)
  app.use('/api/managers', managerRoutes)
  app.use('/api/notifications', notificationRoutes)
  app.use('/api/reports', reportRoutes)
  app.use('/api/food-ai', foodAiRoutes)
  app.use('/api/transformation', transformationRoutes)
  app.use('/api/workouts', workoutRoutes)
  app.use('/api/chat', chatRoutes)
  app.use('/api/nutrition', nutritionRoutes)
  app.use('/api/progress', progressRoutes)
  app.use('/api/schedule', scheduleRoutes)
  app.use('/api/payment', paymentRoutes)
  app.use('/api/payouts', payoutRoutes)
  app.use('/api/ai', ragRoutes)

  app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found' }))
  app.use(errorHandler)

  return app
}

export default createApp

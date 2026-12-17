import express from 'express'
import http from 'http'
import { Server } from 'socket.io'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import dotenv from 'dotenv'
import morgan from 'morgan'
import helmet from 'helmet'
import mongoose from 'mongoose'
import dns from 'node:dns'
import jwt from 'jsonwebtoken'

import connectDB from './config/db.js'
import authRoutes from './modules/auth/auth.routes.js'
import userRoutes from './modules/users/user.routes.js'
import trainerRoutes from './modules/trainers/trainer.routes.js'
import adminRoutes from './modules/admin/admin.routes.js'
import managerRoutes from './modules/manager/manager.routes.js'
import notificationRoutes from './modules/notifications/notification.routes.js'
import reportRoutes from './modules/reports/report.routes.js'
import foodAiRoutes from './modules/food-ai/foodai.routes.js'
import transformationRoutes from './modules/transformation/transformation.routes.js'
import sessionRoutes from './modules/video/session.routes.js'
import workoutRoutes from './modules/workout/workout.routes.js'
import chatRoutes from './modules/chat/chat.routes.js'
import nutritionRoutes from './modules/nutrition/nutrition.routes.js'
import progressRoutes from './modules/progress/progress.routes.js'
import scheduleRoutes from './modules/schedule/schedule.routes.js'
import paymentRoutes from './modules/payment/payment.routes.js'
import payoutRoutes from './modules/payouts/payout.routes.js'
import ragRoutes from './modules/rag/rag.routes.js'
import { initializeRAG } from './modules/rag/rag.service.js'

dns.setDefaultResultOrder('ipv4first')
dotenv.config()

// Task 6.1: Startup Environment Validation Guard
const REQUIRED_ENV = [
  'MONGODB_URI',
  'JWT_SECRET',
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET'
]
const missingEnv = REQUIRED_ENV.filter(key => !process.env[key])
if (missingEnv.length > 0) {
  console.error(`❌ FATAL: Missing required environment variables: ${missingEnv.join(', ')}`)
  if (process.env.NODE_ENV === 'production') {
    process.exit(1)
  }
}

connectDB()

const app = express()
const server = http.createServer(app)

// Trust proxy for rate limiters behind reverse proxies (Nginx, Cloudflare, AWS)
app.set('trust proxy', 1)

// CORS Origins
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : [])
]

// Socket.IO Server Initialization
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
    credentials: true
  }
})

// Security headers
app.use(helmet({ contentSecurityPolicy: false }))
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'))

// CORS Middleware
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
    callback(new Error('Not allowed by CORS'))
  },
  credentials: true
}))

// JSON Body Parser with rawBody preservation for webhooks
app.use(express.json({ 
  limit: '10mb',
  verify: (req, res, buf) => {
    req.rawBody = buf
  }
}))
app.use(cookieParser())

// Attach Socket.IO instance to every HTTP request
app.use((req, res, next) => {
  req.io = io
  next()
})

// Root & Health Check Endpoint
app.get('/', (req, res) => {
  res.json({ message: 'FitForge API running 🔥' })
})

app.get('/api/health', (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1
  const healthData = {
    status: isDbConnected ? 'healthy' : 'degraded',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database: isDbConnected ? 'connected' : 'disconnected',
    memoryUsage: {
      rss: `${Math.round(process.memoryUsage().rss / 1024 / 1024)} MB`,
      heapUsed: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)} MB`
    }
  }
  res.status(isDbConnected ? 200 : 503).json(healthData)
})

// API Module Routes
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/trainers', trainerRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/managers', managerRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/reports', reportRoutes)
app.use('/api/food-ai', foodAiRoutes)
app.use('/api/transformation', transformationRoutes)
app.use('/api/sessions', sessionRoutes)
app.use('/api/workouts', workoutRoutes)
app.use('/api/chat', chatRoutes)
app.use('/api/nutrition', nutritionRoutes)
app.use('/api/progress', progressRoutes)
app.use('/api/schedule', scheduleRoutes)
app.use('/api/payment', paymentRoutes)
app.use('/api/payouts', payoutRoutes)
app.use('/api/ai', ragRoutes)

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' })
})

// Global Error Handler
app.use((err, req, res, next) => {
  const isDev = process.env.NODE_ENV !== 'production'
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
    ...(isDev && { stack: err.stack })
  })
})

// ==========================================
// SOCKET.IO REAL-TIME CHAT & WEBRTC
// ==========================================
const onlineUsers = new Map()
const videoRooms = new Map()
const messageRateLimits = new Map()

// Auth Middleware for Socket.IO
io.use((socket, next) => {
  try {
    const cookieHeader = socket.request.headers.cookie
    if (!cookieHeader) return next(new Error('Authentication error: No cookies'))

    const tokenMatch = cookieHeader.match(/jwt=([^;]+)/)
    if (!tokenMatch) return next(new Error('Authentication error: No token'))

    const token = tokenMatch[1]
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    socket.user = decoded
    next()
  } catch (error) {
    next(new Error('Authentication error: Invalid token'))
  }
})

io.on('connection', (socket) => {
  socket.on('join_chat', async (chatId) => {
    try {
      if (!chatId || typeof chatId !== 'string' || !chatId.includes(socket.user.userId)) {
        return socket.emit('error_message', { message: 'Unauthorized to join this room' })
      }
      socket.join(chatId)
    } catch (err) {
      console.error('Room join error:', err)
    }
  })

  socket.on('send_message', (data) => {
    const now = Date.now()
    const lastMsgTime = messageRateLimits.get(socket.id) || 0
    if (now - lastMsgTime < 500) {
      return socket.emit('error_message', { message: 'You are sending messages too fast.' })
    }
    messageRateLimits.set(socket.id, now)

    socket.to(data.chatId).emit('receive_message', data)

    if (data.receiverId && onlineUsers.has(data.receiverId)) {
      socket.emit('message_delivered', { messageId: data._id, chatId: data.chatId })
    }
  })

  socket.on('mark_messages_read', ({ senderId, chatId }) => {
    socket.to(senderId).emit('messages_read_by_receiver', { chatId })
  })  

  // WebRTC 1-to-1 Calls
  // SEC-01 FIX: Never trust client-provided userId. Use the identity
  // already verified and decoded from the JWT during the handshake.
  socket.on('setup_user', () => {
    const verifiedUserId = socket.user?.userId
    if (!verifiedUserId) {
      return socket.emit('error_message', { message: 'Authentication required' })
    }
    socket.join(verifiedUserId)
    onlineUsers.set(verifiedUserId, socket.id)
  })

  socket.on('initiate_call', ({ receiverId, callerData }) => {
    socket.to(receiverId).emit('incoming_call', callerData)
  })

  socket.on('accept_call', ({ callerId }) => {
    socket.to(callerId).emit('call_accepted')
  })

  socket.on('reject_call', ({ callerId }) => {
    socket.to(callerId).emit('call_rejected')
  })

  socket.on('end_call', ({ targetId }) => {
    socket.to(targetId).emit('call_ended')
  })

  socket.on('webrtc_offer', ({ receiverId, offer }) => {
    socket.to(receiverId).emit('webrtc_offer', { offer })
  })

  socket.on('webrtc_answer', ({ callerId, answer }) => {
    socket.to(callerId).emit('webrtc_answer', { answer })
  })

  socket.on('webrtc_ice_candidate', ({ targetId, candidate }) => {
    socket.to(targetId).emit('webrtc_ice_candidate', { candidate })
  })

  // Group Video Call Signaling
  socket.on('join_video_room', ({ roomId, userId, userName }) => {
    socket.join(roomId)
    
    if (!videoRooms.has(roomId)) {
      videoRooms.set(roomId, new Map())
    }
    const room = videoRooms.get(roomId)
    room.set(userId, { socketId: socket.id, userName })

    const existingPeersList = []
    room.forEach((peerData, uId) => {
      if (uId !== userId) {
        existingPeersList.push({ userId: uId, socketId: peerData.socketId, userName: peerData.userName })
      }
    })
    socket.emit('existing_peers', existingPeersList)

    room.forEach((peerData, uId) => {
      if (uId !== userId) {
        socket.to(peerData.socketId).emit('peer_joined', { userId, socketId: socket.id, userName })
      }
    })
  })

  socket.on('request_peers', ({ roomId, userId }) => {
    const room = videoRooms.get(roomId)
    if (!room) return
    
    const existingPeersList = []
    room.forEach((peerData, uId) => {
      if (uId !== userId) {
        existingPeersList.push({ userId: uId, socketId: peerData.socketId, userName: peerData.userName })
      }
    })
    socket.emit('existing_peers', existingPeersList)
  })

  socket.on('room_offer', ({ targetUserId, offer, fromUserId, roomId }) => {
    const room = videoRooms.get(roomId)
    if (room && room.has(targetUserId)) {
      socket.to(room.get(targetUserId).socketId).emit('room_offer', { offer, fromUserId })
    }
  })

  socket.on('room_answer', ({ targetUserId, answer, fromUserId, roomId }) => {
    const room = videoRooms.get(roomId)
    if (room && room.has(targetUserId)) {
      socket.to(room.get(targetUserId).socketId).emit('room_answer', { answer, fromUserId })
    }
  })

  socket.on('room_ice', ({ targetUserId, candidate, fromUserId, roomId }) => {
    const room = videoRooms.get(roomId)
    if (room && room.has(targetUserId)) {
      socket.to(room.get(targetUserId).socketId).emit('room_ice', { candidate, fromUserId })
    }
  })

  socket.on('leave_video_room', ({ roomId, userId }) => {
    socket.leave(roomId)
    const room = videoRooms.get(roomId)
    if (room) {
      room.delete(userId)
      if (room.size === 0) videoRooms.delete(roomId)
    }
    socket.to(roomId).emit('peer_left', { userId })
  })

  socket.on('disconnect', () => {
    messageRateLimits.delete(socket.id)
    
    for (const [userId, socId] of onlineUsers.entries()) {
      if (socId === socket.id) {
        onlineUsers.delete(userId)
      }
    }

    for (const [roomId, room] of videoRooms.entries()) {
      for (const [userId, peerData] of room.entries()) {
        if (peerData.socketId === socket.id) {
          room.delete(userId)
          socket.to(roomId).emit('peer_left', { userId })
        }
      }
      if (room.size === 0) {
        videoRooms.delete(roomId)
      }
    }
  })
})

initializeRAG()

const PORT = process.env.PORT || 5001
server.listen(PORT, () => {
  console.log(`Server & Socket running on port ${PORT} 🔥`)
})

// Graceful Shutdown Handlers for Production
const gracefulShutdown = async (signal) => {
  console.log(`\nReceived ${signal}. Starting graceful shutdown...`)
  server.close(async () => {
    console.log('HTTP & Socket.IO server closed.')
    try {
      await mongoose.connection.close(false)
      console.log('MongoDB connection closed.')
      process.exit(0)
    } catch (err) {
      console.error('Error during database disconnection:', err)
      process.exit(1)
    }
  })

  setTimeout(() => {
    console.error('Could not close connections in time, forcefully shutting down')
    process.exit(1)
  }, 10000)
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
process.on('SIGINT', () => gracefulShutdown('SIGINT'))

// OPS-02 FIX: Catch unhandled rejections & exceptions outside Express routes
// (e.g., inside Socket.IO event handlers or background tasks) to prevent
// silent crashes and enable clean teardown.
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Promise Rejection at:', promise, 'reason:', reason)
})

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err)
  gracefulShutdown('uncaughtException')
})

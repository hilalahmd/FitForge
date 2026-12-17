import { Server } from 'socket.io'
import { z } from 'zod'
import { getAllowedOrigins } from '../config/env.js'
import { loadSessionAccount } from '../middleware/authenticate.js'
import { SESSION_COOKIE } from '../shared/security/session.js'
import { authorizeVideoRoom } from '../modules/schedule/videoAccess.js'
import { findConversationBetween } from '../modules/chat/chat.service.js'
import { Message } from '../modules/chat/chat.model.js'

/**
 * Socket.IO.
 * - Identity comes only from the verified session cookie; the account must be
 *   active (and verified) at connect time. Suspension and password changes
 *   disconnect live sockets (see disconnectUser).
 * - Each socket joins its own user room (the user id) automatically. Chat
 *   messages are saved over HTTP and then emitted by the server, so clients
 *   cannot forge messages or notifications.
 * - Video rooms (roomId = slot id) are authorised against the database: the
 *   slot's coach or a client with an accepted booking, inside the session window.
 *   Signalling is only relayed between members of the same room.
 * - Every payload is validated, every handler is wrapped, events are rate-limited.
 */

const parseCookie = (header = '', name) => {
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) {
      try { return decodeURIComponent(v.join('=')) } catch { return null }
    }
  }
  return null
}

// roomId -> Map(userId -> { socketId, userName, role })
const videoRooms = new Map()

const sdp = z.object({ type: z.enum(['offer', 'answer']), sdp: z.string().max(20000) })
const ice = z.object({
  candidate: z.string().max(2000),
  sdpMid: z.string().max(64).nullish(),
  sdpMLineIndex: z.number().int().min(0).max(64).nullish(),
  usernameFragment: z.string().max(256).nullish()
})
const id = z.string().regex(/^[0-9a-f]{24}$/i)
const schemas = {
  join_video_room: z.object({ roomId: id }),
  leave_video_room: z.object({ roomId: id }),
  request_peers: z.object({ roomId: id }),
  room_offer: z.object({ roomId: id, targetUserId: id, offer: sdp }),
  room_answer: z.object({ roomId: id, targetUserId: id, answer: sdp }),
  room_ice: z.object({ roomId: id, targetUserId: id, candidate: ice }),
  mark_messages_read: z.object({ otherUserId: id })
}

/** Simple per-socket token bucket. */
const makeLimiter = (capacity, refillPerSec) => {
  let tokens = capacity
  let last = Date.now()
  return () => {
    const now = Date.now()
    tokens = Math.min(capacity, tokens + ((now - last) / 1000) * refillPerSec)
    last = now
    if (tokens < 1) return false
    tokens -= 1
    return true
  }
}

const peersOf = (roomId, exceptUserId) => {
  const room = videoRooms.get(roomId)
  if (!room) return []
  return [...room.entries()].filter(([uid]) => uid !== exceptUserId)
    .map(([uid, p]) => ({ userId: uid, socketId: p.socketId, userName: p.userName, role: p.role }))
}

const leaveRoom = (socket, roomId) => {
  const room = videoRooms.get(roomId)
  const uid = socket.data.userId
  if (!room || room.get(uid)?.socketId !== socket.id) return
  room.delete(uid)
  socket.leave(`video:${roomId}`)
  socket.to(`video:${roomId}`).emit('peer_left', { userId: uid })
  if (room.size === 0) videoRooms.delete(roomId)
}

export const attachSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: { origin: getAllowedOrigins(), methods: ['GET', 'POST'], credentials: true },
    maxHttpBufferSize: 64 * 1024,
    pingTimeout: 20000
  })

  io.use(async (socket, next) => {
    try {
      const origin = socket.handshake.headers.origin
      if (origin && !getAllowedOrigins().includes(origin.replace(/\/$/, ''))) return next(new Error('origin_not_allowed'))
      const token = parseCookie(socket.handshake.headers.cookie, SESSION_COOKIE)
      const { account } = await loadSessionAccount(token)
      if (!account) return next(new Error('unauthorized'))
      socket.data.user = account
      socket.data.userId = String(account._id)
      next()
    } catch {
      next(new Error('unauthorized'))
    }
  })

  io.on('connection', (socket) => {
    const user = socket.data.user
    const uid = socket.data.userId
    socket.join(uid)

    const allow = makeLimiter(60, 20)        // general events
    const allowIce = makeLimiter(300, 60)    // ICE candidates arrive in bursts

    const on = (event, handler) => socket.on(event, async (raw, ack) => {
      try {
        if (!(event === 'room_ice' ? allowIce() : allow())) {
          socket.emit('error_message', { event, message: 'Too many requests. Please slow down.' })
          return
        }
        const schema = schemas[event]
        let payload = raw
        if (schema) {
          const r = schema.safeParse(raw)
          if (!r.success) {
            socket.emit('error_message', { event, message: 'Invalid request' })
            return
          }
          payload = r.data
        }
        await handler(payload, typeof ack === 'function' ? ack : () => {})
      } catch (err) {
        console.error(`[socket] ${event} failed for ${uid}:`, err?.message || err)
        socket.emit('error_message', { event, message: 'Something went wrong' })
      }
    })

    // Kept for older clients: the personal room is joined automatically.
    on('setup_user', () => {})

    on('mark_messages_read', async ({ otherUserId }) => {
      const conv = await findConversationBetween(uid, otherUserId)
      if (!conv) return
      const r = await Message.updateMany(
        { conversationId: conv._id, senderId: otherUserId, isRead: false },
        { $set: { isRead: true, status: 'read' } }
      )
      if (!r.modifiedCount) return
      io.to(otherUserId).emit('messages_read_by_receiver', { conversationId: String(conv._id), readerId: uid })
    })

    on('join_video_room', async ({ roomId }, ack) => {
      const access = await authorizeVideoRoom(user, roomId)
      if (!access.ok) {
        socket.emit('video_room_denied', { roomId, message: access.message })
        return ack({ ok: false, message: access.message })
      }
      let room = videoRooms.get(roomId)
      if (!room) videoRooms.set(roomId, room = new Map())
      const previous = room.get(uid)
      if (previous && previous.socketId !== socket.id) {
        // Same account joining from a new tab replaces the old connection.
        io.to(previous.socketId).emit('video_room_replaced', { roomId })
        io.in(previous.socketId).socketsLeave(`video:${roomId}`)
      }
      room.set(uid, { socketId: socket.id, userName: user.name, role: access.role })
      socket.join(`video:${roomId}`)
      socket.emit('existing_peers', peersOf(roomId, uid))
      socket.to(`video:${roomId}`).emit('peer_joined', { userId: uid, socketId: socket.id, userName: user.name, role: access.role })
      ack({ ok: true, role: access.role, endsAt: access.endsAt })
    })

    on('request_peers', ({ roomId }) => {
      if (videoRooms.get(roomId)?.get(uid)?.socketId !== socket.id) return
      socket.emit('existing_peers', peersOf(roomId, uid))
    })

    const relay = (event, field) => on(event, ({ roomId, targetUserId, [field]: data }) => {
      const room = videoRooms.get(roomId)
      if (room?.get(uid)?.socketId !== socket.id) return       // sender must be in the room
      const target = room.get(targetUserId)
      if (!target) return                                        // target must be in the same room
      io.to(target.socketId).emit(event, { [field]: data, fromUserId: uid })
    })
    relay('room_offer', 'offer')
    relay('room_answer', 'answer')
    relay('room_ice', 'candidate')

    on('leave_video_room', ({ roomId }) => leaveRoom(socket, roomId))

    socket.on('disconnect', () => {
      for (const roomId of [...videoRooms.keys()]) leaveRoom(socket, roomId)
    })
  })

  return io
}

/** Disconnect every live socket of an account (suspension, deletion, password change). */
export const disconnectUser = (io, userId) => {
  try { io?.in?.(String(userId))?.disconnectSockets?.(true) } catch { /* best effort */ }
}

/** Test hook. */
export const __videoRooms = videoRooms

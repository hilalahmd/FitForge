import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { io as ioc } from 'socket.io-client'
import { createHttpServer } from '../httpServer.js'
import AvailabilitySlot from '../modules/schedule/availabilitySlot.model.js'
import SlotBooking from '../modules/schedule/slotBooking.model.js'
import User from '../modules/users/user.model.js'
import { makeTrainer, makeSubscribedClient, makeUser, PASSWORD } from './helpers.js'
import request from 'supertest'

let server, url, app, io

beforeAll(async () => {
  ;({ server, io, app } = createHttpServer())
  await new Promise(r => server.listen(0, r))
  url = `http://localhost:${server.address().port}`
})
afterAll(async () => { io.close(); await new Promise(r => server.close(() => r())) })

const cookieFor = async (account) => {
  const res = await request(app).post('/api/auth/login').set('X-Requested-With', 'fetch').send({ email: account.email, password: PASSWORD })
  return res.headers['set-cookie'].find(c => c.startsWith('jwt=')).split(';')[0]
}

const connect = (cookie, transports = ['websocket']) => new Promise((resolve, reject) => {
  const s = ioc(url, { transports, extraHeaders: cookie ? { Cookie: cookie } : {}, reconnection: false, forceNew: true })
  s.on('connect', () => resolve(s))
  s.on('connect_error', (e) => { s.close(); reject(e) })
})

const once = (s, ev, ms = 1500) => new Promise((resolve) => {
  const t = setTimeout(() => resolve(null), ms)
  s.once(ev, (d) => { clearTimeout(t); resolve(d) })
})

const emitAck = (s, ev, payload) => new Promise(resolve => s.emit(ev, payload, resolve))

describe('#4 Socket.IO authorisation', () => {
  it('connects over long-polling, the transport browsers start with (Express must not answer /socket.io)', async () => {
    const res = await fetch(`${url}/socket.io/?EIO=4&transport=polling`)
    expect(res.status).toBe(200)
    const u = await makeUser()
    const sock = await connect(await cookieFor(u), ['polling'])
    expect(sock.connected).toBe(true)
    sock.close()
    // Everything else still reaches Express.
    expect((await fetch(`${url}/api/health`)).status).toBe(200)
  })

  it('refuses connections without a valid session, and suspended accounts', async () => {
    await expect(connect(null)).rejects.toBeTruthy()
    await expect(connect('jwt=garbage')).rejects.toBeTruthy()
    const u = await makeUser()
    const cookie = await cookieFor(u)
    await User.updateOne({ _id: u._id }, { status: 'suspended' })
    await expect(connect(cookie)).rejects.toBeTruthy()
  })

  it('a stranger cannot join a private video room, even claiming another userId', async () => {
    const { user: coachUser, trainer } = await makeTrainer()
    const start = new Date(Date.now() + 60000)
    const slot = await AvailabilitySlot.create({ trainerId: coachUser._id, date: new Date(), startTime: start, endTime: new Date(start.getTime() + 3600000), capacity: 2 })
    const client = await makeSubscribedClient(trainer)
    await SlotBooking.create({ slotId: slot._id, clientId: client._id, trainerId: coachUser._id, status: 'accepted' })

    const coachSock = await connect(await cookieFor(coachUser))
    const ok = await emitAck(coachSock, 'join_video_room', { roomId: String(slot._id) })
    expect(ok.ok).toBe(true)

    const stranger = await makeUser()
    const strangerSock = await connect(await cookieFor(stranger))
    const peerJoined = once(coachSock, 'peer_joined', 800)
    const denied = await emitAck(strangerSock, 'join_video_room', { roomId: String(slot._id), userId: String(client._id), userName: 'Client' })
    expect(denied.ok).toBe(false)
    expect(await peerJoined).toBeNull()

    // Signalling from a non-member is not relayed.
    const gotOffer = once(coachSock, 'room_offer', 800)
    strangerSock.emit('room_offer', { roomId: String(slot._id), targetUserId: String(coachUser._id), offer: { type: 'offer', sdp: 'x' } })
    expect(await gotOffer).toBeNull()

    // The booked client gets in, under their real identity.
    const clientSock = await connect(await cookieFor(client))
    const joined = once(coachSock, 'peer_joined')
    expect((await emitAck(clientSock, 'join_video_room', { roomId: String(slot._id) })).ok).toBe(true)
    expect((await joined).userId).toBe(String(client._id))

    coachSock.close(); strangerSock.close(); clientSock.close()
  })

  it('clients cannot push messages into another user\'s room (send_message is gone)', async () => {
    const victim = await makeUser()
    const attacker = await makeUser()
    const vs = await connect(await cookieFor(victim))
    const as = await connect(await cookieFor(attacker))
    const got = once(vs, 'receive_message', 800)
    as.emit('send_message', { chatId: String(victim._id), text: 'forged', senderName: 'Your coach' })
    as.emit('initiate_call', { receiverId: String(victim._id), callerData: { name: 'Coach' } })
    expect(await got).toBeNull()
    vs.close(); as.close()
  })

  it('malformed payloads do not crash the server (N3)', async () => {
    const u = await makeUser()
    const s = await connect(await cookieFor(u))
    s.emit('join_video_room', null)
    s.emit('room_ice', 'not-an-object')
    s.emit('leave_video_room', 42)
    s.emit('mark_messages_read', { otherUserId: { $ne: null } })
    const err = await once(s, 'error_message')
    expect(err).toBeTruthy()
    expect(s.connected).toBe(true)
    s.close()
  })

  it('chat messages are emitted by the server after they are saved', async () => {
    const { user: coachUser, trainer } = await makeTrainer()
    const client = await makeSubscribedClient(trainer, 'wellness')
    const coachSock = await connect(await cookieFor(coachUser))
    const got = once(coachSock, 'receive_message')
    const c = request.agent(app)
    await c.post('/api/auth/login').set('X-Requested-With', 'fetch').send({ email: client.email, password: PASSWORD }).expect(200)
    await c.post('/api/chat/send').set('X-Requested-With', 'fetch').send({ receiverId: String(coachUser._id), text: 'hello coach' }).expect(201)
    const msg = await got
    expect(msg.text).toBe('hello coach')
    expect(msg.senderId).toBe(String(client._id))
    coachSock.close()
  })
})

describe('read receipts', () => {
  it('mark_messages_read saves the read state and tells the sender', async () => {
    const { Message } = await import('../modules/chat/chat.model.js')
    const { user: coachUser, trainer } = await makeTrainer()
    const client = await makeSubscribedClient(trainer)
    const coachCookie = await cookieFor(coachUser)
    const sent = await request(app).post('/api/chat/send').set('X-Requested-With', 'fetch').set('Cookie', coachCookie).send({ receiverId: String(client._id), text: 'Plan is ready' })
    expect(sent.status).toBe(201)

    const coachSock = await connect(coachCookie)
    const clientSock = await connect(await cookieFor(client))
    const receipt = once(coachSock, 'messages_read_by_receiver')
    clientSock.emit('mark_messages_read', { otherUserId: String(coachUser._id) })
    expect((await receipt)?.readerId).toBe(String(client._id))
    expect(await Message.countDocuments({ senderId: coachUser._id, isRead: false })).toBe(0)
    coachSock.close(); clientSock.close()
  })
})

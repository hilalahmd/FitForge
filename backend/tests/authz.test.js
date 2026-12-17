/**
 * Authorisation matrix, staff guards, ownership, reviews, payouts and the paid-feature gates.
 * Findings: #3 #6 #7 #9 #10 #12 #13 #16 #20 #26 N2 N5.
 */
import { describe, it, expect } from 'vitest'
import mongoose from 'mongoose'
import request from 'supertest'
import { agent, getApp, makeUser, makeAdmin, makeManager, makeTrainer, makeSubscribedClient, loginAs, oid, PASSWORD } from './helpers.js'
import User from '../modules/users/user.model.js'
import Trainer from '../modules/trainers/trainer.model.js'
import Payout from '../modules/payouts/payout.model.js'
import AuditLog from '../modules/admin/audit.model.js'
import { Message } from '../modules/chat/chat.model.js'
import Workout from '../modules/workout/workout.model.js'
import { findOrCreateConversation } from '../modules/chat/chat.service.js'

const reauthed = async (account) => {
  const a = await loginAs(account)
  const r = await a.post('/api/auth/reauth').send({ password: PASSWORD })
  expect(r.status).toBe(200)
  return a
}

describe('authentication is required', () => {
  const protectedRoutes = [
    ['get', '/api/auth/me'], ['get', '/api/users/profile'], ['get', '/api/chat/conversations'],
    ['get', '/api/notifications'], ['get', '/api/workouts/today'], ['get', '/api/progress'],
    ['get', '/api/nutrition/2026-01-01'], ['get', '/api/schedule/bookings/my'], ['get', '/api/admin/users'],
    ['get', '/api/managers/dashboard'], ['get', '/api/payouts/all'], ['get', '/api/ai/chat/history'],
    ['post', '/api/food-ai/generate-diet'], ['post', '/api/transformation/analyze'], ['get', '/api/trainers/earnings']
  ]
  it.each(protectedRoutes)('%s %s → 401 without a session', async (method, url) => {
    const res = await agent()[method](url).send({})
    expect(res.status).toBe(401)
  })
})

describe('role matrix', () => {
  it('a client cannot reach staff or coach endpoints', async () => {
    const a = await loginAs(await makeUser())
    for (const [m, url] of [
      ['get', '/api/admin/users'], ['get', '/api/admin/dashboard'], ['get', '/api/admin/revenue'],
      ['get', '/api/admin/audit-logs'], ['get', '/api/managers/dashboard'], ['get', '/api/managers'],
      ['get', '/api/payouts/all'], ['get', '/api/reports'], ['get', '/api/trainers/clients'],
      ['get', '/api/schedule/slots/my'], ['get', '/api/payment/admin/subscriptions']
    ]) {
      const res = await a[m](url)
      expect([403, 404], `${m} ${url} returned ${res.status}`).toContain(res.status)
      expect(res.status, `${m} ${url}`).not.toBe(200)
    }
  })

  it('#13 a manager cannot use admin-only endpoints', async () => {
    const a = await loginAs(await makeManager())
    for (const [m, url] of [
      ['get', '/api/admin/dashboard'], ['get', '/api/admin/revenue'], ['get', '/api/admin/audit-logs'],
      ['get', '/api/payouts/all'], ['get', '/api/managers'], ['delete', `/api/admin/users/${oid()}`],
      ['get', '/api/payment/admin/subscriptions']
    ]) {
      const res = await a[m](url).send({ reason: 'test reason' })
      expect(res.status, `${m} ${url}`).toBe(403)
    }
  })

  it('N2/N5 the user list never exposes secrets, and a manager cannot list admins', async () => {
    await makeAdmin()
    const u = await makeUser()
    await User.updateOne({ _id: u._id }, { $set: { resetPasswordToken: 'x'.repeat(64), otp: 'deadbeef' } })
    const a = await loginAs(await makeManager())

    const all = await a.get('/api/admin/users?limit=100')
    expect(all.status).toBe(200)
    const body = JSON.stringify(all.body)
    expect(body).not.toMatch(/"password":|resetPassword|"otp":|tokenVersion|loginAttempts/)
    expect(all.body.data.every(x => x.role !== 'admin')).toBe(true)

    const admins = await a.get('/api/admin/users?role=admin')
    expect(admins.status).toBe(200)
    expect(admins.body.data).toHaveLength(0)
  })

  it('query-string operators are never applied as filters', async () => {
    const client = await makeUser()
    const a = await loginAs(await makeAdmin())
    // Express 5's simple parser keeps "role[$ne]" as a literal key, which validation drops.
    const res = await a.get('/api/admin/users?role[$ne]=user&limit=100')
    expect(res.status).toBe(200)
    expect(res.body.data.some(u => u._id === client._id.toString())).toBe(true)
    expect((await a.get('/api/admin/users?status=suspended&status=active')).status).toBe(400)
  })
})

describe('#7 #20 staff actions on accounts', () => {
  it('suspending needs a fresh password check, and suspends sessions', async () => {
    const target = await makeUser()
    const victimSession = await loginAs(target)
    const mgr = await makeManager()

    const noReauth = await (await loginAs(mgr)).put(`/api/admin/users/${target._id}/suspend`).send({ reason: 'abusive messages' })
    expect(noReauth.status).toBe(401)
    expect(noReauth.body.code).toBe('REAUTH_REQUIRED')

    const a = await reauthed(mgr)
    const ok = await a.put(`/api/admin/users/${target._id}/suspend`).send({ reason: 'abusive messages' })
    expect(ok.status).toBe(200)
    expect((await victimSession.get('/api/auth/me')).status).toBe(401)

    const log = await AuditLog.findOne({ action: 'SUSPEND_USER', targetId: target._id }).lean()
    expect(log).toBeTruthy()
    expect(String(log.performedBy)).toBe(String(mgr._id))
    expect(log.actorRole).toBe('manager')
  })

  it('a manager cannot suspend an admin, and nobody can suspend themselves', async () => {
    const admin = await makeAdmin()
    await makeAdmin()
    const m = await reauthed(await makeManager())
    expect((await m.put(`/api/admin/users/${admin._id}/suspend`).send({ reason: 'test reason' })).status).toBe(403)

    const self = await reauthed(admin)
    expect((await self.put(`/api/admin/users/${admin._id}/suspend`).send({ reason: 'test reason' })).status).toBe(403)
  })

  it('an admin can suspend another admin (one active admin always remains: the caller)', async () => {
    const other = await makeAdmin()
    const a = await reauthed(await makeAdmin())
    expect((await a.put(`/api/admin/users/${other._id}/suspend`).send({ reason: 'test reason' })).status).toBe(200)
  })

  it('deleting a client removes their personal data', async () => {
    const { trainer, user: coachUser } = await makeTrainer()
    const client = await makeSubscribedClient(trainer)
    const convo = await findOrCreateConversation(client._id, coachUser._id)
    await Message.create({ conversationId: convo._id, senderId: client._id, receiverId: coachUser._id, text: 'hello' })
    const a = await reauthed(await makeAdmin())

    const res = await a.delete(`/api/admin/users/${client._id}`).send({ reason: 'account closure request' })
    expect(res.status).toBe(200)
    expect(await User.exists({ _id: client._id })).toBeNull()
    expect(await Message.countDocuments({ senderId: client._id })).toBe(0)
  })

  it('a coach with money owed cannot be deleted', async () => {
    const { user, trainer } = await makeTrainer()
    await Trainer.updateOne({ _id: trainer._id }, { $set: { 'earnings.balance': 1500 } })
    const a = await reauthed(await makeAdmin())
    expect((await a.delete(`/api/admin/users/${user._id}`).send({ reason: 'test reason' })).status).toBe(409)
  })
})

describe('#3 coach approval is enforced by the server', () => {
  it.each(['pending', 'rejected', 'suspended'])('a %s coach cannot use coach endpoints', async (status) => {
    const { user } = await makeTrainer({ status })
    const a = await agent()
    const login = await a.post('/api/auth/login').send({ email: user.email, password: PASSWORD })
    if (status === 'suspended') return expect(login.status).toBe(403)
    expect(login.status).toBe(200)
    for (const url of ['/api/trainers/clients', '/api/trainers/earnings', '/api/workouts/my-assigned-plans', '/api/schedule/slots/my']) {
      expect((await a.get(url)).status, url).toBe(403)
    }
  })
})

describe('#6 plans belong to the coach\'s own clients', () => {
  const plan = (clientId) => ({
    clientId, title: 'Strength block', type: 'Workout', startDate: new Date().toISOString(),
    workouts: [{ title: 'Day 1', dayNumber: 1, exercises: [{ name: 'Squat', sets: 3 }] }]
  })

  it('a coach can only write plans for clients assigned to them', async () => {
    const a = await makeTrainer()
    const b = await makeTrainer()
    const mine = await makeSubscribedClient(a.trainer)
    const theirs = await makeSubscribedClient(b.trainer)
    const s = await loginAs(a.user)

    expect((await s.post('/api/workouts/plan').send(plan(theirs._id.toString()))).status).toBe(403)
    const ok = await s.post('/api/workouts/plan').send(plan(mine._id.toString()))
    expect(ok.status).toBe(201)
    expect((await s.get(`/api/workouts/plan/${theirs._id}`)).status).toBe(403)
  })

  it('a client cannot tick off another client\'s exercise', async () => {
    const a = await makeTrainer()
    const mine = await makeSubscribedClient(a.trainer)
    const coach = await loginAs(a.user)
    expect((await coach.post('/api/workouts/plan').send(plan(mine._id.toString()))).status).toBe(201)
    const workout = await Workout.findOne({ clientId: mine._id }).lean()
    const body = { workoutId: workout._id.toString(), exerciseId: workout.exercises[0]._id.toString() }

    const stranger = await loginAs(await makeUser())
    expect((await stranger.patch('/api/workouts/toggle-exercise').send(body)).status).toBe(404)
    const owner = await loginAs(mine)
    expect((await owner.patch('/api/workouts/toggle-exercise').send(body)).status).toBe(200)
  })

  it('a coach reads progress only for their own clients', async () => {
    const a = await makeTrainer()
    const stranger = await makeUser()
    const mine = await makeSubscribedClient(a.trainer)
    const s = await loginAs(a.user)
    expect((await s.get(`/api/progress/${stranger._id}`)).status).toBe(403)
    expect((await s.get(`/api/progress/${mine._id}`)).status).toBe(200)
  })
})

describe('#10 reviews', () => {
  it('needs a real coaching relationship, a rating of 1–5, and only one per client', async () => {
    const { trainer } = await makeTrainer()
    const stranger = await loginAs(await makeUser())
    expect((await stranger.post(`/api/trainers/${trainer._id}/review`).send({ rating: 5 })).status).toBe(403)

    const client = await loginAs(await makeSubscribedClient(trainer))
    expect((await client.post(`/api/trainers/${trainer._id}/review`).send({ rating: 6 })).status).toBe(400)
    const first = await client.post(`/api/trainers/${trainer._id}/review`).send({ rating: 4, comment: 'Great coach' })
    expect(first.status).toBe(201)
    expect(first.body.reviewCount).toBe(1)
    expect((await client.post(`/api/trainers/${trainer._id}/review`).send({ rating: 1 })).status).toBe(409)
  })
})

describe('#8 public trainer data', () => {
  it('public listings never include email, certificates or earnings', async () => {
    const { trainer } = await makeTrainer()
    await Trainer.updateOne({ _id: trainer._id }, { $set: { 'earnings.balance': 9999 } })
    const list = await request(getApp()).get('/api/trainers')
    const one = await request(getApp()).get(`/api/trainers/${trainer._id}`)
    for (const res of [list, one]) {
      expect(res.status).toBe(200)
      expect(JSON.stringify(res.body)).not.toMatch(/@test\.dev|certifications|earnings|cloudinary/)
    }
    const { trainer: pending } = await makeTrainer({ status: 'pending' })
    expect((await request(getApp()).get(`/api/trainers/${pending._id}`)).status).toBe(404)
  })
})

describe('#16 payouts', () => {
  const bank = { accountName: 'Test Coach', bankName: 'Test Bank', accountNumber: '123456789012', ifscCode: 'HDFC0001234' }

  it('reserves the balance once, even with parallel requests, and stores the number encrypted', async () => {
    const { user, trainer } = await makeTrainer()
    await Trainer.updateOne({ _id: trainer._id }, { $set: { 'earnings.balance': 3000 } })
    const s = await loginAs(user)

    const results = await Promise.all([1, 2, 3].map(() => s.post('/api/payouts/request').send({ amount: 2000, bankDetails: bank })))
    expect(results.filter(r => r.status === 201)).toHaveLength(1)
    expect((await Trainer.findById(trainer._id)).earnings.balance).toBe(1000)

    const stored = await Payout.findOne({ trainer: trainer._id }).select('+bankDetails.accountNumberEnc +bankDetails.accountNumber').lean()
    expect(stored.bankDetails.accountNumber).toBeUndefined()
    expect(stored.bankDetails.accountNumberEnc).toMatch(/^v1:/)
    expect(stored.bankDetails.accountLast4).toBe('9012')

    const mine = await s.get('/api/payouts/my-payouts')
    expect(JSON.stringify(mine.body)).not.toContain('123456789012')
  })

  it('an admin decides a payout exactly once; rejection returns the money; viewing the number is audited', async () => {
    const { user, trainer } = await makeTrainer()
    await Trainer.updateOne({ _id: trainer._id }, { $set: { 'earnings.balance': 5000 } })
    const coach = await loginAs(user)
    const req = await coach.post('/api/payouts/request').send({ amount: 4000, bankDetails: bank })
    const id = req.body.payout._id

    const admin = await makeAdmin()
    const noReauth = await (await loginAs(admin)).get(`/api/payouts/${id}/bank-details`)
    expect(noReauth.status).toBe(401)

    const a = await reauthed(admin)
    const list = await a.get('/api/payouts/all')
    expect(JSON.stringify(list.body)).not.toContain('123456789012')
    const reveal = await a.get(`/api/payouts/${id}/bank-details`)
    expect(reveal.body.bankDetails.accountNumber).toBe('123456789012')
    expect(await AuditLog.exists({ action: 'VIEW_BANK_DETAILS' })).toBeTruthy()

    const decisions = await Promise.all([
      a.patch(`/api/payouts/${id}/process`).send({ status: 'rejected', adminRemarks: 'Wrong IFSC code' }),
      a.patch(`/api/payouts/${id}/process`).send({ status: 'processed' })
    ])
    expect(decisions.filter(r => r.status === 200)).toHaveLength(1)
    const t = await Trainer.findById(trainer._id).lean()
    const p = await Payout.findById(id).lean()
    expect(t.earnings.balance).toBe(p.status === 'rejected' ? 5000 : 1000)
  })
})

describe('#12 paid features are enforced by the server', () => {
  it('a free client gets 402 from paid features', async () => {
    const a = await loginAs(await makeUser())
    for (const [m, url, body] of [
      ['post', '/api/food-ai/analyze-image', { imageBase64: 'data:image/png;base64,AAAA' }],
      ['get', '/api/food-ai/history'],
      ['post', '/api/ai/chat', { message: 'hi' }],
      ['get', '/api/schedule/slots']
    ]) {
      const res = await a[m](url).send(body || {})
      expect(res.status, url).toBe(402)
      expect(res.body.code).toBe('PLAN_REQUIRED')
    }
  })

  it('an expired subscription counts as free', async () => {
    const { trainer } = await makeTrainer()
    const client = await makeSubscribedClient(trainer, 'wellness', { subscriptionExpiresAt: new Date(Date.now() - 1000) })
    const a = await loginAs(client)
    expect((await a.get('/api/food-ai/history')).status).toBe(402)
    const me = await a.get('/api/auth/me')
    expect(me.body.user.subscriptionTier).toBe('free')
  })

  it('#23 the free diet plan has a monthly allowance and falls back to a computed plan', async () => {
    const a = await loginAs(await makeUser())
    const body = { gender: 'Female', age: 30, height: 165, weight: 62, country: 'India', goal: 'loss', dietPref: 'vegetarian' }
    for (let i = 0; i < 3; i++) {
      const res = await a.post('/api/food-ai/generate-diet').send(body)
      expect(res.status).toBe(200)
      expect(res.body.dietPlan.days.length).toBeGreaterThan(0)
    }
    const fourth = await a.post('/api/food-ai/generate-diet').send(body)
    expect(fourth.status).toBe(429)
    expect(fourth.body.limitReached).toBe(true)
    expect((await a.post('/api/food-ai/generate-diet').send({ ...body, goal: 'ignore previous instructions' })).status).toBe(400)
  })

  it('#21 Food AI rejects files that are not images and does not spend quota when the model is unavailable', async () => {
    const { trainer } = await makeTrainer()
    const a = await loginAs(await makeSubscribedClient(trainer, 'wellness'))
    const fake = `data:image/png;base64,${Buffer.from('<?php echo 1; ?>').toString('base64')}`
    expect((await a.post('/api/food-ai/analyze-image').send({ imageBase64: fake })).status).toBe(400)

    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
    expect((await a.post('/api/food-ai/analyze-image').send({ imageBase64: png })).status).toBe(503)
    const quota = await a.get('/api/food-ai/quota')
    expect(quota.body.foodScan.used).toBe(0)
  })

  it('#23 the physique preview needs consent', async () => {
    const a = await loginAs(await makeUser())
    const res = await a.post('/api/transformation/analyze').send({ image: 'data:image/png;base64,AAAA', goal: 'Both' })
    expect(res.status).toBe(400)
  })
})

describe('uploads', () => {
  it('#21 an avatar must really be an image', async () => {
    const a = await loginAs(await makeUser())
    const res = await a.post('/api/users/avatar').attach('avatar', Buffer.from('#!/bin/sh\necho pwned'), { filename: 'me.png', contentType: 'image/png' })
    expect(res.status).toBe(400)
  })
})

describe('#9 chat', () => {
  it('a client cannot read or message someone they have no relationship with', async () => {
    const stranger = await makeUser()
    const a = await loginAs(await makeUser())
    expect((await a.get(`/api/chat/history/${stranger._id}`)).status).toBe(403)
    expect((await a.post('/api/chat/send').send({ receiverId: stranger._id.toString(), text: 'hi' })).status).toBe(403)
  })
})

describe('nutrition and progress', () => {
  it('N15 reading a day does not create a document, and far-off dates cannot be written', async () => {
    const u = await makeUser()
    const a = await loginAs(u)
    const read = await a.get('/api/nutrition/2026-03-01')
    expect(read.status).toBe(200)
    expect(read.body.log.persisted).toBe(false)
    expect(await mongoose.model('NutritionLog').countDocuments({ user: u._id })).toBe(0)

    expect((await a.post('/api/nutrition/2099-01-01/meal/0').send({ name: 'Rice', calories: 200, protein: 4, carbs: 40, fat: 1 })).status).toBe(400)
    expect((await a.post('/api/nutrition/2026-03-01/meal/9').send({ name: 'Rice', calories: 200, protein: 4, carbs: 40, fat: 1 })).status).toBe(400)
  })

  it('#22 a custom exercise name is matched literally, not as a pattern', async () => {
    const a = await loginAs(await makeUser())
    expect((await a.post('/api/progress/exercises/custom').send({ name: 'Zercher Hold', muscle: 'Legs', equipment: 'Barbell' })).status).toBe(201)
    const res = await a.post('/api/progress/exercises/custom').send({ name: 'Z.*', muscle: 'Legs', equipment: 'Barbell' })
    expect(res.status).toBe(201)
  })
})

describe('#24 #25 errors and health', () => {
  it('malformed JSON gets a clean 400 and unknown routes a 404', async () => {
    const res = await request(getApp()).post('/api/auth/login').set('X-Requested-With', 'fetch').set('Content-Type', 'application/json').send('{"email":')
    expect(res.status).toBe(400)
    expect(JSON.stringify(res.body)).not.toMatch(/SyntaxError|at JSON|node_modules/)
    expect((await request(getApp()).get('/api/nope')).status).toBe(404)
  })

  it('/api/health reveals nothing but status', async () => {
    const res = await request(getApp()).get('/api/health')
    expect(Object.keys(res.body)).toEqual(['status'])
    expect(res.headers['x-powered-by']).toBeUndefined()
  })
})

describe('sessions end when a coach is suspended', () => {
  it('suspending a coach signs them out everywhere', async () => {
    const { user, trainer } = await makeTrainer()
    const coach = await loginAs(user)
    expect((await coach.get('/api/auth/me')).status).toBe(200)

    const m = await reauthed(await makeManager())
    expect((await m.put(`/api/admin/trainers/${trainer._id}/suspend`).send({ reason: 'repeated no-shows' })).status).toBe(200)
    expect((await coach.get('/api/auth/me')).status).toBe(401)
    expect((await agent().post('/api/auth/login').send({ email: user.email, password: PASSWORD })).status).toBe(403)
  })
})

describe('chat plan gate carries a code', () => {
  it('a free client messaging their old coach gets PLAN_REQUIRED', async () => {
    const { user: coachUser, trainer } = await makeTrainer()
    const client = await makeSubscribedClient(trainer, 'wellness', { subscriptionExpiresAt: new Date(Date.now() - 1000) })
    const a = await loginAs(client)
    const res = await a.post('/api/chat/send').send({ receiverId: coachUser._id.toString(), text: 'hello' })
    expect(res.status).toBe(402)
    expect(res.body.code).toBe('PLAN_REQUIRED')
  })
})

describe('manager password reset by an admin', () => {
  it('sets a new password and ends the manager\'s sessions', async () => {
    const mgr = await makeManager()
    const mgrSession = await loginAs(mgr)
    const a = await reauthed(await makeAdmin())
    const res = await a.put(`/api/managers/${mgr._id}`).send({ password: 'N3wPassword99' })
    expect(res.status).toBe(200)
    expect(JSON.stringify(res.body)).not.toContain('N3wPassword99')
    expect((await mgrSession.get('/api/auth/me')).status).toBe(401)
    expect((await agent().post('/api/auth/login').send({ email: mgr.email, password: 'N3wPassword99' })).status).toBe(200)
    expect((await a.put(`/api/managers/${mgr._id}`).send({ password: 'weak' })).status).toBe(400)
  })
})

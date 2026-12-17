import { describe, it, expect } from 'vitest'
import User from '../modules/users/user.model.js'
import Trainer from '../modules/trainers/trainer.model.js'
import { outbox } from '../modules/auth/auth.service.js'
import { __setGoogleVerifier } from '../modules/auth/auth.controller.js'
import { agent, makeUser, makeTrainer, makeManager, makeAdmin, loginAs, PASSWORD } from './helpers.js'

const lastMail = (to) => [...outbox].reverse().find(m => m.to === to)

describe('#1 password reset injection and hashed single-use tokens', () => {
  it('rejects an operator object as reset token (was: {"$ne": null} reset any open request)', async () => {
    const victim = await makeUser()
    await agent().post('/api/auth/forgot-password').send({ email: victim.email }).expect(200)

    const res = await agent().post('/api/auth/reset-password').send({ token: { $ne: null }, password: 'Hacked123A' })
    expect(res.status).toBe(400)
    const fresh = await User.findById(victim._id).select('+password')
    expect(fresh.password).toBe(victim.password)
  })

  it('stores only a hash of the reset token and the token works once', async () => {
    const u = await makeUser()
    await agent().post('/api/auth/forgot-password').send({ email: u.email }).expect(200)
    const token = lastMail(u.email).meta.token
    const stored = await User.findById(u._id).select('+resetPasswordToken')
    expect(stored.resetPasswordToken).toBeTruthy()
    expect(stored.resetPasswordToken).not.toBe(token)

    await agent().post('/api/auth/reset-password').send({ token, password: 'NewPassw0rd' }).expect(200)
    await agent().post('/api/auth/reset-password').send({ token, password: 'Another1Pass' }).expect(400)
    await loginAs(u, 'NewPassw0rd')
  })

  it('stores the OTP only as a hash', async () => {
    const email = 'otp_hash@test.dev'
    await agent().post('/api/auth/register').send({ name: 'Otp Person', email, password: PASSWORD }).expect(201)
    const code = lastMail(email).meta.otp
    const stored = await User.findOne({ email }).select('+otp')
    expect(stored.otp).not.toContain(code)
    expect(stored.otp).toMatch(/^[0-9a-f]{64}$/)
  })

  it('forgot-password does not reveal whether an email exists', async () => {
    const u = await makeUser()
    const a = await agent().post('/api/auth/forgot-password').send({ email: u.email })
    const b = await agent().post('/api/auth/forgot-password').send({ email: 'nobody_here@test.dev' })
    expect(a.status).toBe(200)
    expect(b.status).toBe(200)
    expect(a.body.message).toBe(b.body.message)
  })

  it('rejects $-keys anywhere in a body', async () => {
    const res = await agent().post('/api/auth/login').send({ email: 'a@b.co', password: { $gt: '' } })
    expect(res.status).toBe(400)
  })
})

describe('#17 sessions, OTP and throttling', () => {
  it('register -> verify (with real resend) -> signed in', async () => {
    const email = 'journey@test.dev'
    const a = agent()
    const reg = await a.post('/api/auth/register').send({ name: 'Journey', email, password: PASSWORD }).expect(201)
    const first = lastMail(email).meta.otp

    // resend has a cooldown, then issues a new code that replaces the old one
    await a.post('/api/auth/resend-otp').send({ email }).expect(429)
    await User.updateOne({ email }, { $set: { otpSentAt: new Date(Date.now() - 120000) } })
    await a.post('/api/auth/resend-otp').send({ email }).expect(200)
    const second = lastMail(email).meta.otp

    if (first !== second) {
      await a.post('/api/auth/verify-otp').send({ userId: reg.body.userId, otp: first }).expect(400)
    }
    const ok = await a.post('/api/auth/verify-otp').send({ userId: reg.body.userId, otp: second }).expect(200)
    expect(ok.body.user.email).toBe(email)
    await a.get('/api/auth/me').expect(200)
  })

  it('an unverified account no longer blocks the email forever', async () => {
    const email = 'squatter@test.dev'
    await agent().post('/api/auth/register').send({ name: 'Squatter', email, password: 'Squatter1A' }).expect(201)
    await User.updateOne({ email }, { $set: { otpSentAt: new Date(Date.now() - 120000) } })
    await agent().post('/api/auth/register').send({ name: 'Real Owner', email, password: PASSWORD }).expect(201)
    const u = await User.findOne({ email })
    expect(u.name).toBe('Real Owner')
  })

  it('locks an account after 5 wrong passwords even from different IPs', async () => {
    const u = await makeUser()
    for (let i = 0; i < 5; i++) {
      await agent().raw.post('/api/auth/login').set('X-Requested-With', 'fetch').set('X-Forwarded-For', `10.0.0.${i}`)
        .send({ email: u.email, password: 'Wrong1234' }).expect(401)
    }
    const res = await agent().post('/api/auth/login').send({ email: u.email, password: PASSWORD })
    expect(res.status).toBe(429)
  })

  it('changing the password ends other sessions', async () => {
    const u = await makeUser()
    const phone = await loginAs(u)
    const laptop = await loginAs(u)
    await laptop.post('/api/auth/change-password').send({ currentPassword: PASSWORD, newPassword: 'Changed1Pass' }).expect(200)
    await phone.get('/api/auth/me').expect(401)
    await laptop.get('/api/auth/me').expect(200)
  })

  it('rejects a token signed with another algorithm', async () => {
    const jwt = (await import('jsonwebtoken')).default
    const u = await makeUser()
    const forged = jwt.sign({ sub: String(u._id), kind: 'user', role: 'admin', tv: 0 }, '', { algorithm: 'none' })
    await agent().raw.get('/api/auth/me').set('Cookie', `jwt=${forged}`).expect(401)
  })

  it('uses one password rule for register and reset', async () => {
    await agent().post('/api/auth/register').send({ name: 'Weak', email: 'weak@test.dev', password: 'alllowercase1' }).expect(400)
    const u = await makeUser()
    await agent().post('/api/auth/forgot-password').send({ email: u.email })
    const token = lastMail(u.email).meta.token
    await agent().post('/api/auth/reset-password').send({ token, password: 'alllowercase1' }).expect(400)
  })

  it('admin and manager sessions are short', async () => {
    const admin = await makeAdmin()
    const res = await agent().post('/api/auth/login').send({ email: admin.email, password: PASSWORD }).expect(200)
    const cookie = res.headers['set-cookie'].find(c => c.startsWith('jwt='))
    expect(Number(/Max-Age=(\d+)/.exec(cookie)[1])).toBeLessThanOrEqual(8 * 3600)
  })
})

describe('#18 change-password endpoint', () => {
  it('requires the current password', async () => {
    const u = await makeUser()
    const a = await loginAs(u)
    await a.post('/api/auth/change-password').send({ currentPassword: 'Wrong1234', newPassword: 'Changed1Pass' }).expect(400)
    await a.post('/api/auth/change-password').send({ currentPassword: PASSWORD, newPassword: 'Changed1Pass' }).expect(200)
  })

  it('works for managers too', async () => {
    const m = await makeManager()
    const a = await loginAs(m)
    await a.post('/api/auth/change-password').send({ currentPassword: PASSWORD, newPassword: 'Changed1Pass' }).expect(200)
  })
})

describe('#19 coach registration', () => {
  it('can create a pending coach and complete the flow, but never an admin', async () => {
    const email = 'newcoach@test.dev'
    await agent().post('/api/auth/register-coach').send({ name: 'New Coach', email, password: PASSWORD, role: 'admin' }).expect(400)
    await agent().post('/api/auth/register').send({ name: 'Sneaky', email: 'sneaky@test.dev', password: PASSWORD, role: 'admin' }).expect(201)
    expect((await User.findOne({ email: 'sneaky@test.dev' })).role).toBe('user')

    const a = agent()
    const reg = await a.post('/api/auth/register-coach').send({ name: 'New Coach', email, password: PASSWORD, role: 'wellness_coach' }).expect(201)
    const verified = await a.post('/api/auth/verify-otp').send({ userId: reg.body.userId, otp: lastMail(email).meta.otp }).expect(200)
    expect(verified.body.user.role).toBe('wellness_coach')
    expect(verified.body.user.trainerStatus).toBe('incomplete')
  })

  it('pending and rejected coaches can sign in to see their status; suspended cannot', async () => {
    const { user: pending } = await makeTrainer({ status: 'pending' })
    const p = await agent().post('/api/auth/login').send({ email: pending.email, password: PASSWORD }).expect(200)
    expect(p.body.user.trainerStatus).toBe('pending')
    const { user: suspended } = await makeTrainer({ status: 'suspended' })
    await agent().post('/api/auth/login').send({ email: suspended.email, password: PASSWORD }).expect(403)
  })
})

describe('#2 Google sign-in', () => {
  it('takes over an unverified password account safely and invalidates the squatter password', async () => {
    process.env.GOOGLE_CLIENT_ID = 'test-client'
    const squatter = await makeUser({ email: 'victim@gmail.test', isVerified: false })
    __setGoogleVerifier(async () => ({ email: 'victim@gmail.test', email_verified: true, name: 'Victim' }))
    await agent().post('/api/auth/google').send({ credential: 'x'.repeat(40) }).expect(200)

    // The password set by whoever registered first no longer works.
    const res = await agent().post('/api/auth/login').send({ email: squatter.email, password: PASSWORD })
    expect(res.status).toBe(401)
    delete process.env.GOOGLE_CLIENT_ID
  })

  it('applies the suspended-coach check', async () => {
    process.env.GOOGLE_CLIENT_ID = 'test-client'
    const { user } = await makeTrainer({ status: 'suspended' })
    __setGoogleVerifier(async () => ({ email: user.email, email_verified: true }))
    await agent().post('/api/auth/google').send({ credential: 'x'.repeat(40) }).expect(403)
    delete process.env.GOOGLE_CLIENT_ID
  })
})

describe('#29 CSRF guard', () => {
  it('rejects state-changing requests without the client header or from a foreign origin', async () => {
    const u = await makeUser()
    const a = await loginAs(u)
    await a.raw.post('/api/auth/logout-all').expect(403)
    await a.raw.post('/api/auth/logout-all').set('X-Requested-With', 'fetch').set('Origin', 'https://evil.example').expect(403)
  })
})

describe('Trainer docs for unused helper', () => {
  it('Trainer model loads', async () => { expect(Trainer.modelName).toBe('Trainer') })
})

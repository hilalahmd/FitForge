import { describe, it, expect, beforeAll } from 'vitest'
import crypto from 'crypto'
import request from 'supertest'
import Payment from '../modules/payment/payment.model.js'
import Trainer from '../modules/trainers/trainer.model.js'
import User from '../modules/users/user.model.js'
import { __setRazorpay } from '../modules/payment/payment.controller.js'
import { makeTrainer, makeUser, loginAs, getApp } from './helpers.js'

let n = 0
beforeAll(() => {
  __setRazorpay({ orders: { create: async ({ amount, currency }) => ({ id: `order_TEST${Date.now()}${n++}`, amount, currency }) } })
})

const sign = (orderId, paymentId) => crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex')
const payId = () => `pay_TEST${Date.now()}${n++}`

const buy = async (plan = 'personal_training', trainerOpts = {}) => {
  const { trainer } = await makeTrainer({ pricing: { wellnessMonthly: 1500, personalTrainingMonthly: 3000 }, ...trainerOpts })
  const client = await makeUser()
  const a = await loginAs(client)
  const order = await a.post('/api/payment/create-order').send({ trainerId: String(trainer._id), plan })
  return { trainer, client, a, order }
}

const webhook = (body) => {
  const raw = JSON.stringify(body)
  const sig = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(raw).digest('hex')
  return request(getApp()).post('/api/payment/webhook').set('Content-Type', 'application/json').set('x-razorpay-signature', sig).send(raw)
}

describe('#14 / N1 payment settlement is exactly-once', () => {
  it('verify + webhook arriving together credit the coach once', async () => {
    const { trainer, a, order } = await buy()
    expect(order.status).toBe(200)
    const orderId = order.body.orderId
    const pid = payId()
    const results = await Promise.all([
      a.post('/api/payment/verify').send({ razorpay_order_id: orderId, razorpay_payment_id: pid, razorpay_signature: sign(orderId, pid) }),
      webhook({ event: 'payment.captured', payload: { payment: { entity: { id: pid, order_id: orderId, amount: 300000 } } } }),
      a.post('/api/payment/verify').send({ razorpay_order_id: orderId, razorpay_payment_id: pid, razorpay_signature: sign(orderId, pid) }),
      webhook({ event: 'order.paid', payload: { payment: { entity: { id: pid, order_id: orderId, amount: 300000 } } } })
    ])
    expect(results.map(r => r.status)).toEqual([200, 200, 200, 200])
    const t = await Trainer.findById(trainer._id)
    expect(t.earnings.balance).toBe(2850) // 3000 - 5%
  })

  it('a bad signature no longer downgrades a successful payment (N1)', async () => {
    const { trainer, a, order } = await buy()
    const orderId = order.body.orderId
    const pid = payId()
    await a.post('/api/payment/verify').send({ razorpay_order_id: orderId, razorpay_payment_id: pid, razorpay_signature: sign(orderId, pid) }).expect(200)
    await a.post('/api/payment/verify').send({ razorpay_order_id: orderId, razorpay_payment_id: pid, razorpay_signature: 'f'.repeat(64) }).expect(400)
    await a.post('/api/payment/verify').send({ razorpay_order_id: orderId, razorpay_payment_id: pid, razorpay_signature: sign(orderId, pid) }).expect(200)
    expect((await Payment.findOne({ razorpayOrderId: orderId })).status).toBe('successful')
    expect((await Trainer.findById(trainer._id)).earnings.balance).toBe(2850)
  })

  it('verify is tied to the user who created the order', async () => {
    const { client, order } = await buy()
    const orderId = order.body.orderId
    const pid = payId()
    const other = await loginAs(await makeUser())
    await other.post('/api/payment/verify').send({ razorpay_order_id: orderId, razorpay_payment_id: pid, razorpay_signature: sign(orderId, pid) }).expect(404)
    expect((await User.findById(client._id)).subscriptionTier).toBe('free')
  })

  it('a successful payment sets an expiry date', async () => {
    const { client, a, order } = await buy('wellness')
    const pid = payId()
    const res = await a.post('/api/payment/verify').send({ razorpay_order_id: order.body.orderId, razorpay_payment_id: pid, razorpay_signature: sign(order.body.orderId, pid) }).expect(200)
    expect(res.body.user.subscriptionTier).toBe('wellness')
    expect(res.body.user.password).toBeUndefined()
    const u = await User.findById(client._id)
    const days = (u.subscriptionExpiresAt - Date.now()) / 86400000
    expect(days).toBeGreaterThan(29)
    expect(days).toBeLessThanOrEqual(30)
  })

  it('a webhook with a wrong amount is ignored', async () => {
    const { client, order } = await buy()
    const pid = payId()
    await webhook({ event: 'payment.captured', payload: { payment: { entity: { id: pid, order_id: order.body.orderId, amount: 100 } } } }).expect(200)
    expect((await User.findById(client._id)).subscriptionTier).toBe('free')
  })

  it('rejects an unsigned webhook', async () => {
    await request(getApp()).post('/api/payment/webhook').set('Content-Type', 'application/json').send({ event: 'order.paid' }).expect(400)
  })
})

describe('#15 orders: approved coaches, matching plan, server price', () => {
  it('refuses unapproved coaches and plans the coach type does not offer', async () => {
    expect((await buy('personal_training', { status: 'pending' })).order.status).toBe(404)
    expect((await buy('personal_training', { role: 'wellness_coach' })).order.status).toBe(400)
    expect((await buy('wellness', { role: 'wellness_coach' })).order.status).toBe(200)
  })

  it('charges the server price, never below the minimum', async () => {
    const { trainer } = await makeTrainer({ pricing: { wellnessMonthly: 10, personalTrainingMonthly: 3000 } })
    const a = await loginAs(await makeUser())
    const q = await a.get(`/api/payment/quote?trainerId=${trainer._id}&plan=wellness`).expect(200)
    expect(q.body.quote.amount).toBe(999)
    const o = await a.post('/api/payment/create-order').send({ trainerId: String(trainer._id), plan: 'wellness', amount: 1 }).expect(200)
    expect(o.body.amount).toBe(99900)
  })

  it('a coach cannot buy a client plan', async () => {
    const { trainer } = await makeTrainer()
    const a = await loginAs((await makeTrainer()).user)
    await a.post('/api/payment/create-order').send({ trainerId: String(trainer._id), plan: 'wellness' }).expect(403)
  })
})

import { describe, it, expect } from 'vitest'
import AvailabilitySlot from '../modules/schedule/availabilitySlot.model.js'
import SlotBooking from '../modules/schedule/slotBooking.model.js'
import { addDays, dayIn } from '../shared/time.js'
import { makeTrainer, makeSubscribedClient, makeUser, loginAs } from './helpers.js'

const tomorrow = () => addDays(dayIn(new Date(), 'Asia/Kolkata'), 1)

const setup = async (capacity = 1) => {
  const { user: coachUser, trainer } = await makeTrainer()
  const coach = await loginAs(coachUser)
  const res = await coach.post('/api/schedule/slots').send({ date: tomorrow(), workStart: 9, workEnd: 11, capacity }).expect(201)
  return { coachUser, trainer, coach, slots: res.body.data }
}

describe('#11 scheduling', () => {
  it('builds slot times in the coach time zone', async () => {
    const { slots } = await setup()
    expect(slots).toHaveLength(2)
    // 09:00 in Asia/Kolkata is 03:30 UTC
    expect(new Date(slots[0].startTime).toISOString().slice(11, 16)).toBe('03:30')
  })

  it('range-checks hours and capacity', async () => {
    const { coach } = await setup()
    await coach.post('/api/schedule/slots').send({ date: tomorrow(), workStart: 0, workEnd: 1e9, capacity: 1 }).expect(400)
    await coach.post('/api/schedule/slots').send({ date: tomorrow(), workStart: 9, workEnd: 10, capacity: 10 }).expect(400)
    await coach.post('/api/schedule/slots').send({ date: '2000-01-01', workStart: 9, workEnd: 10, capacity: 1 }).expect(400)
  })

  it('a client can only book their own coach, with a Personal Training plan', async () => {
    const { slots, trainer } = await setup()
    const { trainer: otherTrainer } = await makeTrainer()
    const stranger = await loginAs(await makeSubscribedClient(otherTrainer))
    await stranger.post('/api/schedule/bookings').send({ slotId: slots[0]._id }).expect(404)

    const wellness = await loginAs(await makeSubscribedClient(trainer, 'wellness'))
    await wellness.post('/api/schedule/bookings').send({ slotId: slots[0]._id }).expect(402)

    const free = await loginAs(await makeUser({ assignedTrainer: trainer._id }))
    await free.post('/api/schedule/bookings').send({ slotId: slots[0]._id }).expect(402)

    const expired = await loginAs(await makeSubscribedClient(trainer, 'personal_training', { subscriptionExpiresAt: new Date(Date.now() - 1000) }))
    await expired.post('/api/schedule/bookings').send({ slotId: slots[0]._id }).expect(402)

    const own = await loginAs(await makeSubscribedClient(trainer))
    await own.post('/api/schedule/bookings').send({ slotId: slots[0]._id }).expect(201)
  })

  it('a duplicate booking does not consume capacity (was: one account could fill a slot)', async () => {
    const { slots, trainer } = await setup(3)
    const c = await loginAs(await makeSubscribedClient(trainer))
    await c.post('/api/schedule/bookings').send({ slotId: slots[0]._id }).expect(201)
    await c.post('/api/schedule/bookings').send({ slotId: slots[0]._id }).expect(409)
    await c.post('/api/schedule/bookings').send({ slotId: slots[0]._id }).expect(409)
    const slot = await AvailabilitySlot.findById(slots[0]._id)
    expect(slot.bookedCount).toBe(1)
  })

  it('concurrent bookings never exceed capacity', async () => {
    const { slots, trainer } = await setup(2)
    const clients = await Promise.all(Array.from({ length: 6 }, async () => loginAs(await makeSubscribedClient(trainer))))
    const results = await Promise.all(clients.map(c => c.post('/api/schedule/bookings').send({ slotId: slots[0]._id })))
    expect(results.filter(r => r.status === 201)).toHaveLength(2)
    const slot = await AvailabilitySlot.findById(slots[0]._id)
    expect(slot.bookedCount).toBe(2)
    expect(slot.status).toBe('full')
    expect(await SlotBooking.countDocuments({ slotId: slots[0]._id, status: 'pending' })).toBe(2)
  })

  it('reject needs a reason, frees the seat, and can only happen once', async () => {
    const { slots, trainer, coach } = await setup()
    const c = await loginAs(await makeSubscribedClient(trainer))
    const b = await c.post('/api/schedule/bookings').send({ slotId: slots[0]._id }).expect(201)
    await coach.patch(`/api/schedule/bookings/${b.body.data._id}/respond`).send({ action: 'reject' }).expect(400)
    await coach.patch(`/api/schedule/bookings/${b.body.data._id}/respond`).send({ action: 'reject', rejectionReason: 'Not available' }).expect(200)
    await coach.patch(`/api/schedule/bookings/${b.body.data._id}/respond`).send({ action: 'reject', rejectionReason: 'Again' }).expect(409)
    const slot = await AvailabilitySlot.findById(slots[0]._id)
    expect(slot.bookedCount).toBe(0)
    expect(slot.status).toBe('open')
  })

  it('a coach cannot answer another coach\'s booking or see their slot bookings', async () => {
    const { slots, trainer } = await setup()
    const c = await loginAs(await makeSubscribedClient(trainer))
    const b = await c.post('/api/schedule/bookings').send({ slotId: slots[0]._id }).expect(201)
    const other = await loginAs((await makeTrainer()).user)
    await other.patch(`/api/schedule/bookings/${b.body.data._id}/respond`).send({ action: 'accept' }).expect(404)
    await other.get(`/api/schedule/bookings/slot/${slots[0]._id}`).expect(404)
  })

  it('#3 pending, suspended and wellness coaches cannot create slots', async () => {
    for (const opts of [{ status: 'pending' }, { status: 'suspended' }, { status: null }]) {
      const { user } = await makeTrainer(opts)
      if (opts.status === 'suspended') continue // suspended coaches cannot log in at all (auth.test)
      const a = await loginAs(user)
      await a.post('/api/schedule/slots').send({ date: tomorrow(), workStart: 9, workEnd: 10, capacity: 1 }).expect(403)
    }
    const { user: wc } = await makeTrainer({ role: 'wellness_coach' })
    const a = await loginAs(wc)
    await a.post('/api/schedule/slots').send({ date: tomorrow(), workStart: 9, workEnd: 10, capacity: 1 }).expect(403)
  })

  it('a coach suspended after login is blocked on the next request', async () => {
    const { user, trainer } = await makeTrainer()
    const a = await loginAs(user)
    await a.get('/api/schedule/slots/my').expect(200)
    await trainer.updateOne({ status: 'suspended' })
    await a.get('/api/schedule/slots/my').expect(403)
  })

  it('video access requires an accepted booking inside the session window', async () => {
    const { user: coachUser, trainer } = await makeTrainer()
    const start = new Date(Date.now() + 5 * 60000)
    const slot = await AvailabilitySlot.create({ trainerId: coachUser._id, date: new Date(), startTime: start, endTime: new Date(start.getTime() + 3600000), capacity: 2 })
    const client = await makeSubscribedClient(trainer)
    const c = await loginAs(client)
    await c.get(`/api/schedule/slots/${slot._id}/verify-access`).expect(403)
    await SlotBooking.create({ slotId: slot._id, clientId: client._id, trainerId: coachUser._id, status: 'accepted' })
    await c.get(`/api/schedule/slots/${slot._id}/verify-access`).expect(200)
    const stranger = await loginAs(await makeSubscribedClient(trainer))
    await stranger.get(`/api/schedule/slots/${slot._id}/verify-access`).expect(403)
  })

  it('finished sessions do not count toward the 3 upcoming bookings (was: locked out after 3 sessions)', async () => {
    const { slots, trainer, coachUser } = await setup(1)
    const client = await makeSubscribedClient(trainer)
    const c = await loginAs(client)
    const template = await AvailabilitySlot.findById(slots[0]._id).lean()
    for (let i = 1; i <= 3; i++) {
      const start = new Date(Date.now() - i * 86400000)
      const past = await AvailabilitySlot.create({ ...template, _id: undefined, trainerId: coachUser._id, startTime: start, endTime: new Date(start.getTime() + 3600000), bookedCount: 1, status: 'full' })
      await SlotBooking.create({ slotId: past._id, clientId: client._id, trainerId: coachUser._id, status: 'accepted' })
    }
    await c.post('/api/schedule/bookings').send({ slotId: slots[0]._id }).expect(201)
  })

  it('still limits a client to 3 upcoming bookings', async () => {
    const { coach, trainer } = await setup(3)
    const more = await coach.post('/api/schedule/slots').send({ date: addDays(tomorrow(), 1), workStart: 9, workEnd: 11, capacity: 3 }).expect(201)
    const all = await AvailabilitySlot.find({ status: 'open', trainerId: more.body.data[0].trainerId }).sort({ startTime: 1 }).lean()
    const c = await loginAs(await makeSubscribedClient(trainer))
    for (let i = 0; i < 3; i++) await c.post('/api/schedule/bookings').send({ slotId: all[i]._id }).expect(201)
    await c.post('/api/schedule/bookings').send({ slotId: all[3]._id }).expect(409)
  })
})

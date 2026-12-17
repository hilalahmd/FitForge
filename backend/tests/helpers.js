import request from 'supertest'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { createApp } from '../app.js'
import User from '../modules/users/user.model.js'
import Manager from '../modules/manager/manager.model.js'
import Trainer from '../modules/trainers/trainer.model.js'

export const PASSWORD = 'Str0ngPassw0rd'
let app
export const getApp = () => (app ||= createApp())

/** supertest agent that keeps cookies and sends the CSRF header on every request. */
export const agent = () => {
  const a = request.agent(getApp())
  const wrap = (m) => (url) => a[m](url).set('X-Requested-With', 'fetch')
  return { get: wrap('get'), post: wrap('post'), put: wrap('put'), patch: wrap('patch'), delete: wrap('delete'), raw: a }
}

let seq = 0
const uniq = () => `${Date.now().toString(36)}${(seq++).toString(36)}`

export const hash = (p = PASSWORD) => bcrypt.hash(p, 4)

export const makeUser = async (over = {}) => User.create({
  name: 'Test Client', email: `client_${uniq()}@test.dev`, password: await hash(), role: 'user', isVerified: true, ...over
})

export const makeAdmin = (over = {}) => makeUser({ name: 'Test Admin', email: `admin_${uniq()}@test.dev`, role: 'admin', ...over })

export const makeManager = async (over = {}) => Manager.create({
  name: 'Test Manager', email: `manager_${uniq()}@test.dev`, password: await hash(), ...over
})

/** Creates a coach user + Trainer profile. status: approved | pending | rejected | suspended | null (no profile) */
export const makeTrainer = async ({ status = 'approved', role = 'trainer', pricing, ...over } = {}) => {
  const user = await makeUser({ name: 'Test Coach', email: `coach_${uniq()}@test.dev`, role, ...over })
  let trainer = null
  if (status) {
    trainer = await Trainer.create({
      userId: user._id, name: user.name, email: user.email, role, status,
      pricing: pricing || { wellnessMonthly: 999, personalTrainingMonthly: 2999 },
      certifications: ['https://res.cloudinary.com/demo/raw/upload/cert.pdf']
    })
  }
  return { user, trainer }
}

/** Client with an active paid plan assigned to the given trainer. */
export const makeSubscribedClient = async (trainer, tier = 'personal_training', over = {}) => makeUser({
  subscriptionTier: tier,
  subscriptionExpiresAt: new Date(Date.now() + 20 * 86400000),
  assignedTrainer: trainer._id,
  ...over
})

export const loginAs = async (account, password = PASSWORD) => {
  const a = agent()
  const res = await a.post('/api/auth/login').send({ email: account.email, password })
  if (res.status !== 200) throw new Error(`login failed for ${account.email}: ${res.status} ${JSON.stringify(res.body)}`)
  return a
}

export const oid = () => new mongoose.Types.ObjectId().toString()

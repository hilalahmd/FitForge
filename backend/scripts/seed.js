/**
 * Seeds one test account per role, plus a little real-looking activity, into a LOCAL database.
 *
 *   SEED_PASSWORD='Choose-a-Str0ng-one' MONGODB_URI=mongodb://127.0.0.1:27017/fitforge_dev node scripts/seed.js
 *
 * Safety:
 *  - refuses NODE_ENV=production;
 *  - refuses any database that is not on localhost/127.0.0.1 (mongodb+srv is always remote),
 *    unless SEED_ALLOW_REMOTE=I_UNDERSTAND is set for a disposable staging database;
 *  - the password comes only from SEED_PASSWORD and must pass the app's password rule;
 *  - it is idempotent: accounts are matched by email and updated, never duplicated.
 *
 * Exported as seedDatabase() so scripts/dev-local.js can seed an in-memory database.
 */
import 'dotenv/config'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { pathToFileURL } from 'url'
import User from '../modules/users/user.model.js'
import Manager from '../modules/manager/manager.model.js'
import Trainer from '../modules/trainers/trainer.model.js'
import ProgressLog from '../modules/progress/progress.model.js'
import AvailabilitySlot from '../modules/schedule/availabilitySlot.model.js'
import { password as passwordRule } from '../middleware/validate.js'
import { dayIn, addDays, zonedToUtc, DEFAULT_TZ } from '../shared/time.js'

export const SEED_DOMAIN = 'fitforge.local'
const email = (who) => `${who}@${SEED_DOMAIN}`
const DAY = 86400000

export const SEED_ACCOUNTS = {
  admin: email('admin'),
  manager: email('manager'),
  trainer: email('trainer'),
  wellnessCoach: email('coach'),
  pendingTrainer: email('pending.trainer'),
  clientFree: email('client.free'),
  clientWellness: email('client.wellness'),
  clientPT: email('client.pt')
}

const assertSafeTarget = (uri) => {
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed with NODE_ENV=production')
  if (!uri) throw new Error('MONGODB_URI is not set')
  const local = /^mongodb:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?\//.test(uri)
  if (!local && process.env.SEED_ALLOW_REMOTE !== 'I_UNDERSTAND') {
    throw new Error('Refusing to seed a non-local database. Point MONGODB_URI at localhost, or set SEED_ALLOW_REMOTE=I_UNDERSTAND for a disposable staging database.')
  }
}

const upsertUser = (doc) => User.findOneAndUpdate({ email: doc.email }, { $set: doc }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })

export async function seedDatabase(plainPassword) {
  const check = passwordRule.safeParse(plainPassword || '')
  if (!check.success) throw new Error('SEED_PASSWORD must be 8-128 characters with upper case, lower case and a digit')
  const password = await bcrypt.hash(plainPassword, 12)
  const base = { password, isVerified: true, status: 'active', authProvider: 'password', timezone: DEFAULT_TZ }

  const admin = await upsertUser({ ...base, name: 'Asha Admin', email: SEED_ACCOUNTS.admin, role: 'admin', adminRole: 'Super Admin' })
  await Manager.findOneAndUpdate({ email: SEED_ACCOUNTS.manager }, { $set: { name: 'Manu Manager', email: SEED_ACCOUNTS.manager, password, status: 'active' } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })

  const coach = async (key, name, role, status, extra = {}) => {
    const user = await upsertUser({ ...base, name, email: SEED_ACCOUNTS[key], role })
    const profile = await Trainer.findOneAndUpdate({ userId: user._id }, {
      $set: {
        userId: user._id, name, email: user.email, role, status,
        bio: role === 'trainer' ? 'Strength and conditioning coach. Seeded test account.' : 'Nutrition and habits coach. Seeded test account.',
        specialties: role === 'trainer' ? ['Strength', 'Fat loss'] : ['Nutrition', 'Habits'],
        languagesSpoken: ['English'],
        experience: 5,
        certifications: [],
        pricing: role === 'trainer' ? { wellnessMonthly: 1499, personalTrainingMonthly: 2999 } : { wellnessMonthly: 1199, personalTrainingMonthly: 0 },
        ...(status === 'approved' && { approvedBy: admin._id, approvedAt: new Date(), subscriptionExpiresAt: new Date(Date.now() + 30 * DAY) }),
        ...extra
      }
    }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })
    return { user, profile }
  }
  const trainer = await coach('trainer', 'Tara Trainer', 'trainer', 'approved')
  const wellness = await coach('wellnessCoach', 'Wren Wellness', 'wellness_coach', 'approved')
  await coach('pendingTrainer', 'Pat Pending', 'trainer', 'pending')

  const expires = new Date(Date.now() + 30 * DAY)
  const clientFree = await upsertUser({ ...base, name: 'Fran Free', email: SEED_ACCOUNTS.clientFree, role: 'user', subscriptionTier: 'free' })
  await upsertUser({ ...base, name: 'Will Wellness', email: SEED_ACCOUNTS.clientWellness, role: 'user', subscriptionTier: 'wellness', subscriptionExpiresAt: expires, assignedTrainer: wellness.profile._id })
  const clientPT = await upsertUser({
    ...base, name: 'Priya Personal', email: SEED_ACCOUNTS.clientPT, role: 'user', subscriptionTier: 'personal_training',
    subscriptionExpiresAt: expires, assignedTrainer: trainer.profile._id,
    'bodyMetrics.height': 168, 'bodyMetrics.weight': 66, 'bodyMetrics.age': 29, 'bodyMetrics.gender': 'female', 'bodyMetrics.goal': 'loss'
  })

  // A few weekly check-ins for the PT client, so charts have something true to show
  // (these are the seeded account's own entries, not sample data shown to real users).
  const today = dayIn(new Date(), DEFAULT_TZ)
  for (let i = 0; i < 6; i++) {
    const date = addDays(today, -7 * (5 - i))
    await ProgressLog.updateOne({ user: clientPT._id, date }, { $set: { user: clientPT._id, date, weight: 68.5 - i * 0.5, bodyFat: 27 - i * 0.4 } }, { upsert: true })
  }

  // Open slots for the trainer over the next few days, 18:00–19:00 local time.
  for (let d = 1; d <= 4; d++) {
    const [y, m, dd] = addDays(today, d).split('-').map(Number)
    const startTime = zonedToUtc(y, m, dd, 18, 0, DEFAULT_TZ)
    await AvailabilitySlot.updateOne(
      { trainerId: trainer.user._id, startTime },
      { $setOnInsert: { trainerId: trainer.user._id, date: zonedToUtc(y, m, dd, 0, 0, DEFAULT_TZ), startTime, endTime: new Date(startTime.getTime() + 3600000), capacity: 2, timezone: DEFAULT_TZ } },
      { upsert: true }
    )
  }

  return { accounts: SEED_ACCOUNTS, freeClientId: clientFree._id }
}

const isMain = import.meta.url === pathToFileURL(process.argv[1] || '').href
if (isMain) {
  try {
    assertSafeTarget(process.env.MONGODB_URI)
    await mongoose.connect(process.env.MONGODB_URI)
    const { accounts } = await seedDatabase(process.env.SEED_PASSWORD)
    console.log('Seeded accounts (password = SEED_PASSWORD):')
    for (const [role, address] of Object.entries(accounts)) console.log(`  ${role.padEnd(15)} ${address}`)
    await mongoose.disconnect()
  } catch (err) {
    console.error('Seed failed:', err.message)
    process.exit(1)
  }
}

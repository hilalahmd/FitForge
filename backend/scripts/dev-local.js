/**
 * Runs the API against a throwaway local MongoDB, never the database in backend/.env.
 *
 *   SEED_PASSWORD='Choose-a-Str0ng-one' npm run dev:local
 *
 * - starts mongodb-memory-server with its data kept in backend/.local-db (git-ignored),
 *   so accounts survive restarts; delete that folder to start clean;
 * - seeds one account per role (scripts/seed.js) when SEED_PASSWORD is set;
 * - emails (OTP, reset links) are printed to this console instead of being sent;
 * - Razorpay keys come from backend/.env only if they are test keys.
 */
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import { MongoMemoryServer } from 'mongodb-memory-server'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = path.join(root, '.local-db')
fs.mkdirSync(path.join(dataDir, 'db'), { recursive: true })

// Read backend/.env without letting its database or live keys through.
const fileEnv = fs.existsSync(path.join(root, '.env')) ? dotenv.parse(fs.readFileSync(path.join(root, '.env'))) : {}
const keysFile = path.join(dataDir, 'dev-keys.json')
const devKeys = fs.existsSync(keysFile) ? JSON.parse(fs.readFileSync(keysFile, 'utf8')) : {
  JWT_SECRET: crypto.randomBytes(48).toString('hex'),
  BANK_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex')
}
fs.writeFileSync(keysFile, JSON.stringify(devKeys, null, 2))

const isTestKey = (k) => typeof k === 'string' && k.startsWith('rzp_test_')
const mongod = await MongoMemoryServer.create({ instance: { dbPath: path.join(dataDir, 'db'), storageEngine: 'wiredTiger', port: 27027 } })

Object.assign(process.env, {
  NODE_ENV: 'development',
  PORT: process.env.PORT || '5001',
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
  MONGODB_URI: mongod.getUri('fitforge_dev'),
  JWT_SECRET: devKeys.JWT_SECRET,
  BANK_ENCRYPTION_KEY: devKeys.BANK_ENCRYPTION_KEY,
  EMAIL_TRANSPORT: 'console',
  RAZORPAY_KEY_ID: isTestKey(fileEnv.RAZORPAY_KEY_ID) ? fileEnv.RAZORPAY_KEY_ID : 'rzp_test_localdev',
  RAZORPAY_KEY_SECRET: isTestKey(fileEnv.RAZORPAY_KEY_ID) ? fileEnv.RAZORPAY_KEY_SECRET : 'local_dev_secret',
  RAZORPAY_WEBHOOK_SECRET: 'local_dev_webhook_secret',
  ...(fileEnv.GEMINI_API_KEY && { GEMINI_API_KEY: fileEnv.GEMINI_API_KEY }),
  ...(fileEnv.STABILITY_API_KEY && { STABILITY_API_KEY: fileEnv.STABILITY_API_KEY }),
  ...(fileEnv.GOOGLE_CLIENT_ID && { GOOGLE_CLIENT_ID: fileEnv.GOOGLE_CLIENT_ID })
})
console.log(`[dev-local] local MongoDB at ${process.env.MONGODB_URI} (data in .local-db)`)

if (process.env.SEED_PASSWORD) {
  const mongoose = (await import('mongoose')).default
  const { seedDatabase } = await import('./seed.js')
  await mongoose.connect(process.env.MONGODB_URI)
  const { accounts } = await seedDatabase(process.env.SEED_PASSWORD)
  await mongoose.disconnect()
  console.log('[dev-local] seeded accounts (password = SEED_PASSWORD):', Object.values(accounts).join(', '))
}

const stop = async () => { await mongod.stop({ doCleanup: false }); process.exit(0) }
process.once('SIGINT', stop)
process.once('SIGTERM', stop)

await import('../server.js')

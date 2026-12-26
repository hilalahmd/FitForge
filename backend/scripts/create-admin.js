/**
 * Creates the first admin account on a new database. A new deployment has no accounts at all,
 * and admins cannot register through the app.
 *
 *   MONGODB_URI='...' ADMIN_EMAIL='you@example.com' ADMIN_PASSWORD='...' ADMIN_NAME='Your Name' npm run create-admin
 *
 * Safety:
 *  - it does nothing if an admin already exists (further admins are a job for that admin);
 *  - it never changes an existing account: if the email is already registered it stops;
 *  - the password must pass the app's password rule and is stored hashed, like every other.
 */
import 'dotenv/config'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import User from '../modules/users/user.model.js'
import { password as passwordRule, email as emailRule } from '../middleware/validate.js'
import { DEFAULT_TZ } from '../shared/time.js'

const fail = (message) => { console.error(`[create-admin] ${message}`); process.exitCode = 1 }

const { MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = process.env
const email = emailRule.safeParse(ADMIN_EMAIL || '')
const password = passwordRule.safeParse(ADMIN_PASSWORD || '')

if (!MONGODB_URI) fail('MONGODB_URI is not set')
else if (!email.success) fail('ADMIN_EMAIL is not a valid email address')
else if (!password.success) fail('ADMIN_PASSWORD must be 8-128 characters with upper case, lower case and a digit')
else {
  await mongoose.connect(MONGODB_URI)
  try {
    const dbName = mongoose.connection.db.databaseName
    if (await User.exists({ role: 'admin' })) fail(`Database "${dbName}" already has an admin. Nothing was changed.`)
    else if (await User.exists({ email: email.data })) fail(`${email.data} is already registered in "${dbName}". Nothing was changed.`)
    else {
      await User.create({
        name: (ADMIN_NAME || 'Admin').trim().slice(0, 80),
        email: email.data,
        password: await bcrypt.hash(password.data, 12),
        role: 'admin',
        adminRole: 'Super Admin',
        isVerified: true,
        status: 'active',
        authProvider: 'password',
        timezone: DEFAULT_TZ
      })
      console.log(`[create-admin] Admin created in "${dbName}". Sign in at /auth/admin/login.`)
    }
  } finally {
    await mongoose.disconnect()
  }
}

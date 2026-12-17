import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import { OAuth2Client } from 'google-auth-library'
import User from '../users/user.model.js'
import Manager from '../manager/manager.model.js'
import Trainer from '../trainers/trainer.model.js'
import { sendOTPEmail, sendPasswordResetEmail, sendPasswordChangedEmail } from './auth.service.js'
import {
  issueSession, clearSession, issueReauth, hashSecret, safeEqualHex, generateOtp, generateResetToken
} from '../../shared/security/session.js'
import { effectiveTier } from '../../shared/security/plans.js'
import { AppError, badRequest, unauthorized, forbidden, tooMany } from '../../shared/http/errors.js'
import { disconnectUser } from '../../socket/index.js'

const T = mongoose.trusted
const BCRYPT_ROUNDS = 12
const OTP_TTL_MS = 10 * 60 * 1000
const OTP_RESEND_COOLDOWN_MS = 60 * 1000
const OTP_MAX_ATTEMPTS = 5
const RESET_TTL_MS = 30 * 60 * 1000
const LOGIN_MAX_ATTEMPTS = 5
const LOGIN_LOCK_MS = 15 * 60 * 1000

const COACH_ROLES = ['trainer', 'wellness_coach']

// A fixed hash compared against when the account does not exist, so response
// time does not reveal whether an email is registered.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-' + crypto.randomBytes(8).toString('hex'), 10)

// ── Helpers ──────────────────────────────────────────────────────────────

const assignedTrainerSummary = async (user) => {
  if (!user.assignedTrainer) return null
  const trainer = await Trainer.findById(user.assignedTrainer).populate('userId', 'name avatar').lean()
  if (!trainer) return null
  return {
    _id: trainer._id,
    name: trainer.userId?.name || trainer.name || 'Coach',
    role: trainer.role,
    trainerUserId: trainer.userId?._id,
    profilePhoto: trainer.profilePhoto || trainer.userId?.avatar || null
  }
}

/** The public shape of the signed-in account. Never includes secrets. */
export const sessionUser = async (account, kind) => {
  if (kind === 'manager') {
    return { _id: account._id, name: account.name, email: account.email, role: 'manager', status: account.status }
  }
  const base = {
    _id: account._id,
    name: account.name,
    email: account.email,
    role: account.role,
    avatar: account.avatar || '',
    status: account.status,
    authProvider: account.authProvider || 'password',
    subscriptionTier: effectiveTier(account),
    subscriptionExpiresAt: account.subscriptionExpiresAt || null,
    timezone: account.timezone || 'Asia/Kolkata',
    notificationPrefs: account.notificationPrefs || {},
    bodyMetrics: account.bodyMetrics || {},
    preferredLanguage: account.preferredLanguage,
    country: account.country || '',
    assignedTrainer: await assignedTrainerSummary(account),
    trainerStatus: null,
    rejectionReason: null
  }
  if (COACH_ROLES.includes(account.role)) {
    const t = await Trainer.findOne({ userId: account._id }).select('status rejectionReason').lean()
    base.trainerStatus = t?.status || 'incomplete'
    base.rejectionReason = t?.status === 'rejected' ? t.rejectionReason || '' : null
  }
  return base
}

const startOtp = async (user) => {
  const otp = generateOtp()
  user.otp = hashSecret(`otp:${user._id}:${otp}`)
  user.otpExpiry = new Date(Date.now() + OTP_TTL_MS)
  user.otpAttempts = 0
  user.otpLockUntil = undefined
  user.otpSentAt = new Date()
  await user.save()
  await sendOTPEmail(user.email, otp)
}

const registerAccount = async (req, res, role) => {
  const { name, email, password, timezone } = req.body
  const hashed = await bcrypt.hash(password, BCRYPT_ROUNDS)

  let user = await User.findOne({ email }).select('+otpSentAt')
  if (user && user.isVerified) {
    throw new AppError(409, 'An account with this email already exists. Log in or reset your password.')
  }
  if (user) {
    // Unverified: nobody has proved they own this email, so the new sign-up replaces it.
    if (['admin', 'manager'].includes(user.role)) throw forbidden('This email cannot be registered')
    if (user.otpSentAt && Date.now() - user.otpSentAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
      throw tooMany('A code was sent less than a minute ago. Please wait before trying again.')
    }
    user.name = name
    user.password = hashed
    user.role = role
    user.tokenVersion = (user.tokenVersion || 0) + 1
    if (timezone) user.timezone = timezone
  } else {
    user = new User({ name, email, password: hashed, role, authProvider: 'password', ...(timezone ? { timezone } : {}) })
  }

  try {
    await startOtp(user)
  } catch (err) {
    console.error('[auth] verification email failed:', err?.message)
    throw new AppError(502, 'We could not send the verification email. Please try again.')
  }

  res.status(201).json({ success: true, message: 'We sent a 6-digit code to your email', userId: user._id, email: user.email })
}

// ── Registration and email verification ──────────────────────────────────

/** POST /api/auth/register — client accounts only. */
export const register = (req, res) => registerAccount(req, res, 'user')

/** POST /api/auth/register-coach — creates an unverified trainer or wellness coach; approval comes later. */
export const registerCoach = (req, res) => registerAccount(req, res, req.body.role)

const findForOtp = ({ userId, email }) => User.findOne(userId ? { _id: userId } : { email })
  .select('+otp +otpExpiry +otpAttempts +otpLockUntil +otpSentAt')

/** POST /api/auth/verify-otp — on success the user is signed in. */
export const verifyOTP = async (req, res) => {
  const user = await findForOtp(req.body)
  const invalid = () => badRequest('That code is not valid. Check the latest email or request a new code.')
  if (!user || user.isVerified || !user.otp) throw invalid()

  if (user.otpLockUntil && user.otpLockUntil > new Date()) {
    const mins = Math.ceil((user.otpLockUntil - Date.now()) / 60000)
    throw tooMany(`Too many incorrect codes. Try again in ${mins} minute(s) or request a new code.`)
  }
  if (!user.otpExpiry || user.otpExpiry < new Date()) throw badRequest('This code has expired. Request a new one.')

  const ok = safeEqualHex(user.otp, hashSecret(`otp:${user._id}:${req.body.otp}`))
  if (!ok) {
    user.otpAttempts = (user.otpAttempts || 0) + 1
    if (user.otpAttempts >= OTP_MAX_ATTEMPTS) {
      user.otpLockUntil = new Date(Date.now() + LOGIN_LOCK_MS)
      user.otpAttempts = 0
      user.otp = undefined // force a fresh code after a lockout
    }
    await user.save()
    throw invalid()
  }

  user.isVerified = true
  user.otp = undefined
  user.otpExpiry = undefined
  user.otpAttempts = 0
  user.otpLockUntil = undefined
  await user.save()

  issueSession(res, user, 'user')
  res.json({ success: true, message: 'Email verified', user: await sessionUser(user.toObject(), 'user') })
}

/** POST /api/auth/resend-otp — same response whether or not the account exists. */
export const resendOTP = async (req, res) => {
  const generic = { success: true, message: 'If that account is waiting for verification, a new code is on its way.' }
  const user = await findForOtp(req.body)
  if (!user || user.isVerified) return res.json(generic)
  if (user.otpSentAt && Date.now() - user.otpSentAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
    const wait = Math.ceil((OTP_RESEND_COOLDOWN_MS - (Date.now() - user.otpSentAt.getTime())) / 1000)
    return res.status(429).json({ success: false, message: `Please wait ${wait}s before requesting another code.`, retryAfter: wait })
  }
  try {
    await startOtp(user)
  } catch (err) {
    console.error('[auth] resend email failed:', err?.message)
    throw new AppError(502, 'We could not send the email. Please try again.')
  }
  res.json(generic)
}

// ── Login / logout ────────────────────────────────────────────────────────

const lockedResponse = (until) => tooMany(`Too many failed attempts. Try again in ${Math.ceil((until - Date.now()) / 60000)} minute(s) or reset your password.`)

/** Records a failed password attempt atomically; returns nothing. */
const recordFailure = async (Model, id) => {
  const updated = await Model.findOneAndUpdate({ _id: id }, { $inc: { loginAttempts: 1 } }, { returnDocument: 'after' }).select('+loginAttempts')
  if (updated && updated.loginAttempts >= LOGIN_MAX_ATTEMPTS) {
    await Model.updateOne({ _id: id }, { $set: { loginAttempts: 0, loginLockUntil: new Date(Date.now() + LOGIN_LOCK_MS) } })
  }
}

export const login = async (req, res) => {
  const { email, password } = req.body

  let kind = 'user'
  let account = await User.findOne({ email }).select('+password +loginAttempts +loginLockUntil')
  if (!account) {
    account = await Manager.findOne({ email }).select('+password +loginAttempts +loginLockUntil')
    kind = 'manager'
  }

  if (!account) {
    await bcrypt.compare(password, DUMMY_HASH)
    throw unauthorized('Invalid email or password')
  }
  if (account.loginLockUntil && account.loginLockUntil > new Date()) throw lockedResponse(account.loginLockUntil)

  const ok = await bcrypt.compare(password, account.password)
  if (!ok) {
    await recordFailure(kind === 'manager' ? Manager : User, account._id)
    throw unauthorized('Invalid email or password')
  }
  if (account.loginAttempts || account.loginLockUntil) {
    await (kind === 'manager' ? Manager : User).updateOne({ _id: account._id }, { $set: { loginAttempts: 0 }, $unset: { loginLockUntil: 1 } })
  }

  if (account.status && account.status !== 'active') {
    throw new AppError(403, 'Your account has been suspended. Contact support.', { code: 'ACCOUNT_SUSPENDED' })
  }
  if (kind === 'user' && !account.isVerified) {
    throw new AppError(403, 'Please verify your email first. We can send you a new code.', { code: 'EMAIL_UNVERIFIED', userId: account._id, email: account.email })
  }
  if (COACH_ROLES.includes(account.role)) {
    const t = await Trainer.findOne({ userId: account._id }).select('status').lean()
    if (t?.status === 'suspended') {
      throw new AppError(403, 'Your coach account has been suspended. Contact support.', { code: 'TRAINER_SUSPENDED' })
    }
  }

  issueSession(res, account, kind)
  res.json({ success: true, message: 'Login successful', user: await sessionUser(account.toObject(), kind) })
}

export const logout = (req, res) => {
  clearSession(res)
  res.json({ success: true, message: 'Logged out' })
}

/** POST /api/auth/logout-all — ends every session of this account, including this one. */
export const logoutAll = async (req, res) => {
  const Model = req.user.kind === 'manager' ? Manager : User
  await Model.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } })
  disconnectUser(req.io, req.user._id)
  clearSession(res)
  res.json({ success: true, message: 'Signed out on all devices' })
}

export const getMe = async (req, res) => {
  if (req.user.kind === 'user' && !['manager', 'admin'].includes(req.user.role)) {
    // Throttle lastActive writes to once every 5 minutes.
    if (!req.user.lastActive || Date.now() - new Date(req.user.lastActive).getTime() > 5 * 60 * 1000) {
      User.updateOne({ _id: req.user._id }, { $set: { lastActive: new Date() } }).catch(() => {})
    }
  }
  res.json({ success: true, user: await sessionUser(req.user, req.user.kind) })
}

// ── Password reset and change ─────────────────────────────────────────────

/** POST /api/auth/forgot-password — always answers the same way. */
export const forgotPassword = async (req, res) => {
  const generic = { success: true, message: 'If an account exists for that email, a reset link is on its way.' }
  const user = await User.findOne({ email: req.body.email })
  if (!user || user.status !== 'active') return res.json(generic)

  const token = generateResetToken()
  user.resetPasswordToken = hashSecret(`reset:${token}`)
  user.resetPasswordExpiry = new Date(Date.now() + RESET_TTL_MS)
  await user.save()

  const base = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '')
  try {
    await sendPasswordResetEmail(user.email, `${base}/auth/reset-password?token=${token}`, token)
  } catch (err) {
    console.error('[auth] reset email failed:', err?.message)
  }
  res.json(generic)
}

/** POST /api/auth/reset-password — single use; ends every existing session. */
export const resetPassword = async (req, res) => {
  const { token, password } = req.body
  const hashed = await bcrypt.hash(password, BCRYPT_ROUNDS)

  // Atomic claim: the token is consumed by the same update that sets the password,
  // so two concurrent requests cannot both use it.
  const user = await User.findOneAndUpdate(
    { resetPasswordToken: hashSecret(`reset:${token}`), resetPasswordExpiry: T({ $gt: new Date() }) },
    {
      $set: { password: hashed, passwordChangedAt: new Date(), loginAttempts: 0, isVerified: true },
      $unset: { resetPasswordToken: 1, resetPasswordExpiry: 1, loginLockUntil: 1, otp: 1, otpExpiry: 1 },
      $inc: { tokenVersion: 1 }
    },
    { returnDocument: 'after' }
  )
  if (!user) throw badRequest('This reset link is invalid or has expired. Request a new one.')

  clearSession(res)
  disconnectUser(req.io, user._id)
  sendPasswordChangedEmail(user.email).catch(() => {})
  res.json({ success: true, message: 'Password updated. Please log in with your new password.' })
}

/** POST /api/auth/change-password — signed in; needs the current password. */
export const changePassword = async (req, res) => {
  const Model = req.user.kind === 'manager' ? Manager : User
  const account = await Model.findById(req.user._id).select('+password')
  if (!account) throw unauthorized()

  const ok = await bcrypt.compare(req.body.currentPassword, account.password)
  if (!ok) throw badRequest('Your current password is not correct', { errors: { currentPassword: 'Your current password is not correct' } })

  account.password = await bcrypt.hash(req.body.newPassword, BCRYPT_ROUNDS)
  account.passwordChangedAt = new Date()
  account.tokenVersion = (account.tokenVersion || 0) + 1
  if (account.authProvider) account.authProvider = 'password'
  await account.save()

  // Other devices are signed out; this one gets a fresh session.
  disconnectUser(req.io, account._id)
  issueSession(res, account, req.user.kind)
  sendPasswordChangedEmail(account.email).catch(() => {})
  res.json({ success: true, message: 'Password changed. Other devices were signed out.' })
}

/** POST /api/auth/reauth — confirms the password before destructive admin/manager actions. */
export const reauth = async (req, res) => {
  const Model = req.user.kind === 'manager' ? Manager : User
  const account = await Model.findById(req.user._id).select('+password')
  if (!account || !(await bcrypt.compare(req.body.password, account.password))) {
    throw badRequest('Password is not correct')
  }
  issueReauth(res, account)
  res.json({ success: true, message: 'Confirmed', validForSeconds: 600 })
}

// ── Google sign-in ────────────────────────────────────────────────────────

let googleClient = null
const getGoogleClient = () => (googleClient ||= new OAuth2Client(process.env.GOOGLE_CLIENT_ID))

/** Test hook: lets tests replace Google token verification. */
export const __setGoogleVerifier = (fn) => { verifyGoogleToken = fn }
let verifyGoogleToken = async (credential) => {
  const ticket = await getGoogleClient().verifyIdToken({ idToken: credential, audience: process.env.GOOGLE_CLIENT_ID })
  return ticket.getPayload()
}

export const googleLogin = async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID) throw new AppError(503, 'Google sign-in is not available right now')

  let payload
  try {
    payload = await verifyGoogleToken(req.body.credential)
  } catch {
    throw unauthorized('Google sign-in failed. Please try again.')
  }
  if (!payload?.email || payload.email_verified !== true) throw unauthorized('Your Google email is not verified')

  const email = payload.email.toLowerCase()
  if (await Manager.exists({ email })) throw forbidden('Staff accounts must sign in with their password')

  let user = await User.findOne({ email })
  if (!user) {
    user = await User.create({
      name: (payload.name || 'FitForge member').slice(0, 60),
      email,
      password: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), BCRYPT_ROUNDS),
      avatar: /^https:\/\//.test(payload.picture || '') ? payload.picture : '',
      role: 'user',
      authProvider: 'google',
      isVerified: true
    })
  } else {
    if (user.role === 'admin') throw forbidden('Admin accounts must sign in with their password')
    if (user.status !== 'active') throw new AppError(403, 'Your account has been suspended. Contact support.', { code: 'ACCOUNT_SUSPENDED' })

    if (!user.isVerified) {
      // Someone registered this email without proving they own it. Google has now proved
      // ownership, so the unverified password (which may be someone else's) is replaced and
      // any session or pending code tied to it is invalidated.
      user.password = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), BCRYPT_ROUNDS)
      user.authProvider = 'google'
      user.isVerified = true
      user.tokenVersion = (user.tokenVersion || 0) + 1
      user.otp = undefined
      user.otpExpiry = undefined
    }
    if (!user.avatar && /^https:\/\//.test(payload.picture || '')) user.avatar = payload.picture
    await user.save()

    if (COACH_ROLES.includes(user.role)) {
      const t = await Trainer.findOne({ userId: user._id }).select('status').lean()
      if (t?.status === 'suspended') throw new AppError(403, 'Your coach account has been suspended. Contact support.', { code: 'TRAINER_SUSPENDED' })
    }
  }

  issueSession(res, user, 'user')
  res.json({ success: true, message: 'Signed in with Google', user: await sessionUser(user.toObject(), 'user') })
}

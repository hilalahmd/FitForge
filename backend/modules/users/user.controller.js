import User from './user.model.js'
import Trainer from '../trainers/trainer.model.js'
import { uploadFile } from '../../shared/services/storage.service.js'
import { sessionUser } from '../auth/auth.controller.js'
import { forbidden, notFound } from '../../shared/http/errors.js'

const meResponse = async (id, message) => {
  const user = await User.findById(id).lean()
  if (!user) throw notFound('Account not found')
  const base = await sessionUser(user, 'user')
  return {
    success: true,
    ...(message ? { message } : {}),
    user: {
      ...base,
      bio: user.bio || '',
      languagesSpoken: user.languagesSpoken || [],
      measurements: user.measurements || {},
      weightHistory: (user.weightHistory || []).slice(-120),
      createdAt: user.createdAt
    }
  }
}

/** GET /api/users/profile — the caller's own profile (managers use /auth/me). */
export const getProfile = async (req, res) => res.json(await meResponse(req.user._id))

/** PUT /api/users/profile — { name, bio, preferredLanguage, languagesSpoken, country, timezone } */
export const updateProfile = async (req, res) => {
  const set = Object.fromEntries(Object.entries(req.body).filter(([, v]) => v !== undefined))
  await User.updateOne({ _id: req.user._id }, { $set: set })
  res.json(await meResponse(req.user._id, 'Profile updated'))
}

/** PUT /api/users/notification-prefs — saved switches; the browser permission is asked for on the client. */
export const updateNotificationPrefs = async (req, res) => {
  const set = Object.fromEntries(Object.entries(req.body).map(([k, v]) => [`notificationPrefs.${k}`, v]))
  await User.updateOne({ _id: req.user._id }, { $set: set })
  res.json(await meResponse(req.user._id, 'Notification settings saved'))
}

/** POST /api/users/avatar (multipart, field "avatar") */
export const uploadAvatar = async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'Choose an image to upload' })
  const { url } = await uploadFile(req.file, 'avatars')
  await User.updateOne({ _id: req.user._id }, { $set: { avatar: url } })
  res.json(await meResponse(req.user._id, 'Photo updated'))
}

/** PUT /api/users/body-metrics — merges the fields sent; fields not sent are kept. */
export const updateBodyMetrics = async (req, res) => {
  const set = {}
  const unset = {}
  for (const [k, v] of Object.entries(req.body.bodyMetrics || {})) {
    if (v === null) unset[`bodyMetrics.${k}`] = 1
    else if (v !== undefined) set[`bodyMetrics.${k}`] = v
  }
  for (const [k, v] of Object.entries(req.body.measurements || {})) {
    if (v === null) unset[`measurements.${k}`] = 1
    else if (v !== undefined) set[`measurements.${k}`] = v
  }
  if (req.body.bodyMetrics?.weight) {
    await User.updateOne({ _id: req.user._id }, { $push: { weightHistory: { $each: [{ weight: req.body.bodyMetrics.weight, date: new Date() }], $slice: -365 } } })
  }
  if (Object.keys(set).length || Object.keys(unset).length) {
    await User.updateOne({ _id: req.user._id }, { ...(Object.keys(set).length ? { $set: set } : {}), ...(Object.keys(unset).length ? { $unset: unset } : {}) })
  }
  res.json(await meResponse(req.user._id, 'Body metrics updated'))
}

/** POST /api/users/weight — { weight } */
export const logWeight = async (req, res) => {
  const { weight } = req.body
  await User.updateOne({ _id: req.user._id }, {
    $set: { 'bodyMetrics.weight': weight },
    $push: { weightHistory: { $each: [{ weight, date: new Date() }], $slice: -365 } }
  })
  const user = await User.findById(req.user._id).select('weightHistory').lean()
  res.json({ success: true, message: 'Weight logged', weightHistory: user.weightHistory })
}

/**
 * GET /api/users/:id — self, staff, or the client's own approved coach (limited view).
 */
export const getUserById = async (req, res) => {
  const targetId = req.params.id
  const caller = req.user
  const isSelf = String(caller._id) === String(targetId)
  const isStaff = ['admin', 'manager'].includes(caller.role)
  let isCoach = false
  if (['trainer', 'wellness_coach'].includes(caller.role)) {
    const trainer = await Trainer.findOne({ userId: caller._id, status: 'approved' }).select('_id').lean()
    isCoach = Boolean(trainer && await User.exists({ _id: targetId, role: 'user', assignedTrainer: trainer._id }))
  }
  if (!isSelf && !isStaff && !isCoach) throw forbidden('You cannot view this account')

  const fields = isSelf || isStaff ? 'name email avatar role subscriptionTier subscriptionExpiresAt bodyMetrics createdAt' : 'name avatar bodyMetrics createdAt'
  const user = await User.findById(targetId).select(fields).lean()
  if (!user) throw notFound('User not found')
  res.json({ success: true, data: user })
}

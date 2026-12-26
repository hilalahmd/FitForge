import mongoose from 'mongoose'
import Trainer from './trainer.model.js'
import User from '../users/user.model.js'
import Payment from '../payment/payment.model.js'
import Payout from '../payouts/payout.model.js'
import AvailabilitySlot from '../schedule/availabilitySlot.model.js'
import SlotBooking from '../schedule/slotBooking.model.js'
import { Conversation, Message } from '../chat/chat.model.js'
import { uploadFile } from '../../shared/services/storage.service.js'
import { escapeRegex } from '../../utils/escapeRegex.js'
import { PLAN_MINIMUM_INR } from '../payment/payment.controller.js'
import { effectiveTier } from '../../shared/security/plans.js'
import { badRequest, conflict, forbidden, notFound } from '../../shared/http/errors.js'

const T = mongoose.trusted

// ── Public coach directory ───────────────────────────────────────────────

/** The only shape of a coach that leaves the server for visitors and clients. */
export const publicTrainer = (t, user = t.userId) => ({
  _id: t._id,
  userId: user?._id || user,
  name: user?.name || t.name || 'Coach',
  avatar: t.profilePhoto || user?.avatar || '',
  profilePhoto: t.profilePhoto || user?.avatar || '',
  role: t.role,
  bio: t.bio || '',
  specialties: t.specialties || [],
  languagesSpoken: t.languagesSpoken || [],
  experience: t.experience || 0,
  pricing: {
    wellnessMonthly: Math.max(t.pricing?.wellnessMonthly || 0, PLAN_MINIMUM_INR.wellness),
    personalTrainingMonthly: t.role === 'trainer' ? Math.max(t.pricing?.personalTrainingMonthly || 0, PLAN_MINIMUM_INR.personal_training) : null
  },
  plans: t.role === 'trainer' ? ['wellness', 'personal_training'] : ['wellness'],
  rating: t.reviewCount ? Math.round((t.rating || 0) * 10) / 10 : null,
  reviewCount: t.reviewCount || 0,
  memberSince: t.approvedAt || t.createdAt
})

/** GET /api/trainers?type&tag&search&language&rating&priceSort&page&limit */
export const getTrainers = async (req, res) => {
  const { type, tag, search, language, rating, priceSort, page, limit } = req.query
  const match = { status: 'approved' }
  if (type === 'wellness') match.role = 'wellness_coach'
  if (type === 'trainer') match.role = 'trainer'
  if (tag) match.specialties = tag
  if (language) match.languagesSpoken = language
  if (rating) match.rating = { $gte: rating }

  const pipeline = [
    { $match: match },
    // Only what publicTrainer() reads: reviews, certificates and payout details never enter the sort.
    { $project: { userId: 1, name: 1, profilePhoto: 1, role: 1, bio: 1, specialties: 1, languagesSpoken: 1, experience: 1, pricing: 1, rating: 1, reviewCount: 1, approvedAt: 1, createdAt: 1 } },
    { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'u', pipeline: [{ $project: { name: 1, avatar: 1, status: 1 } }] } },
    { $unwind: '$u' },
    { $match: { 'u.status': 'active' } }
  ]
  if (search) {
    const rx = escapeRegex(search)
    pipeline.push({ $match: { $or: [{ 'u.name': { $regex: rx, $options: 'i' } }, { specialties: { $regex: rx, $options: 'i' } }] } })
  }
  pipeline.push({
    $addFields: {
      effectivePrice: {
        $cond: [{ $eq: ['$role', 'wellness_coach'] },
          { $max: [{ $ifNull: ['$pricing.wellnessMonthly', 0] }, PLAN_MINIMUM_INR.wellness] },
          { $max: [{ $ifNull: ['$pricing.personalTrainingMonthly', 0] }, PLAN_MINIMUM_INR.personal_training] }]
      }
    }
  })
  pipeline.push({ $sort: priceSort === 'asc' ? { effectivePrice: 1, _id: 1 } : priceSort === 'desc' ? { effectivePrice: -1, _id: 1 } : { reviewCount: -1, rating: -1, _id: 1 } })
  pipeline.push({ $facet: { total: [{ $count: 'n' }], rows: [{ $skip: (page - 1) * limit }, { $limit: limit }] } })

  const [result] = await Trainer.aggregate(pipeline)
  const total = result?.total?.[0]?.n || 0
  res.json({ success: true, data: (result?.rows || []).map(t => publicTrainer(t, t.u)), total, page, pages: Math.ceil(total / limit) })
}

/** GET /api/trainers/:id — approved coaches only, with public reviews. */
export const getTrainerById = async (req, res) => {
  const t = await Trainer.findOne({ _id: req.params.id, status: 'approved' })
    .populate('userId', 'name avatar status')
    .populate('reviews.client', 'name avatar')
    .lean()
  if (!t || t.userId?.status !== 'active') throw notFound('Coach not found')
  const clients = await User.countDocuments({ role: 'user', assignedTrainer: t._id })
  res.json({
    success: true,
    data: {
      ...publicTrainer(t),
      activeClients: clients,
      reviews: (t.reviews || []).slice(-50).reverse().map(r => ({ rating: r.rating, comment: r.comment, date: r.date, clientName: r.client?.name?.split(' ')[0] || 'Client', clientAvatar: r.client?.avatar || '' }))
    }
  })
}

// ── Application ──────────────────────────────────────────────────────────

const uploadApplicationFiles = async (files) => {
  const out = {}
  if (files?.profilePhoto?.[0]) out.profilePhoto = (await uploadFile(files.profilePhoto[0], 'profiles')).url
  if (files?.certifications?.length) {
    out.certifications = []
    for (const f of files.certifications) out.certifications.push((await uploadFile(f, 'certifications')).url)
  }
  return out
}

const pricingFor = (role, body, current = {}) => ({
  wellnessMonthly: body.wellnessPrice ?? current.wellnessMonthly ?? PLAN_MINIMUM_INR.wellness,
  personalTrainingMonthly: role === 'trainer' ? (body.personalPrice ?? current.personalTrainingMonthly ?? PLAN_MINIMUM_INR.personal_training) : 0
})

/** POST /api/trainers/complete-registration (multipart) */
export const completeTrainerRegistration = async (req, res) => {
  if (await Trainer.exists({ userId: req.user._id })) throw conflict('You have already applied')
  if (!req.files?.certifications?.length) throw badRequest('Upload at least one certificate', { errors: { certifications: 'Upload at least one certificate' } })

  const files = await uploadApplicationFiles(req.files)
  const b = req.body
  try {
    const trainer = await Trainer.create({
      userId: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      bio: b.bio,
      specialties: b.specialties,
      languagesSpoken: b.languagesSpoken,
      experience: b.experience,
      pricing: pricingFor(req.user.role, b),
      profilePhoto: files.profilePhoto || '',
      certifications: files.certifications,
      status: 'pending'
    })
    res.status(201).json({ success: true, message: 'Application submitted. We will review it shortly.', trainer: { _id: trainer._id, status: trainer.status } })
  } catch (err) {
    if (err?.code === 11000) throw conflict('You have already applied')
    throw err
  }
}

/** PUT /api/trainers/resubmit (multipart) — only after a rejection. */
export const resubmitTrainerRegistration = async (req, res) => {
  const trainer = await Trainer.findOne({ userId: req.user._id })
  if (!trainer) throw notFound('Application not found')
  if (trainer.status !== 'rejected') throw conflict('Only applications that need changes can be resubmitted')

  const files = await uploadApplicationFiles(req.files)
  const b = req.body
  if (files.profilePhoto) trainer.profilePhoto = files.profilePhoto
  if (files.certifications) trainer.certifications = files.certifications
  for (const k of ['bio', 'specialties', 'languagesSpoken', 'experience']) if (b[k] !== undefined) trainer[k] = b[k]
  trainer.pricing = pricingFor(trainer.role, b, trainer.pricing)
  trainer.status = 'pending'
  trainer.rejectionReason = ''
  await trainer.save()
  res.json({ success: true, message: 'Application resubmitted. We will review it shortly.', trainer: { _id: trainer._id, status: trainer.status } })
}

/** PUT /api/trainers/profile (multipart) — an existing coach edits their public profile. */
export const updateTrainerProfile = async (req, res) => {
  const trainer = await Trainer.findOne({ userId: req.user._id })
  if (!trainer) throw notFound('Finish your coach application first')
  const b = req.body
  for (const k of ['bio', 'specialties', 'languagesSpoken', 'experience']) if (b[k] !== undefined) trainer[k] = b[k]
  if (b.wellnessPrice !== undefined || b.personalPrice !== undefined) trainer.pricing = pricingFor(trainer.role, b, trainer.pricing)
  if (req.file) trainer.profilePhoto = (await uploadFile(req.file, 'profiles')).url
  await trainer.save()
  res.json({ success: true, message: 'Profile updated', trainer: await ownProfile(trainer.toObject()) })
}

/** The coach's own view: includes application state and their own certificates, never earnings internals of others. */
const ownProfile = async (t) => {
  const user = await User.findById(t.userId).select('name email avatar').lean()
  return {
    ...publicTrainer(t, user),
    email: user?.email,
    status: t.status,
    rejectionReason: t.status === 'rejected' ? t.rejectionReason : '',
    suspensionReason: t.status === 'suspended' ? t.reason : '',
    certifications: t.certifications || [],
    rawPricing: t.pricing,
    subscriptionExpiresAt: t.subscriptionExpiresAt || null,
    createdAt: t.createdAt
  }
}

/** GET /api/trainers/me/profile — works in any application state. */
export const getMyTrainerProfile = async (req, res) => {
  const t = await Trainer.findOne({ userId: req.user._id }).lean()
  if (!t) return res.status(404).json({ success: false, code: 'TRAINER_PROFILE_MISSING', message: 'You have not applied yet' })
  res.json({ success: true, data: await ownProfile(t) })
}

// ── Approved coach workspace ─────────────────────────────────────────────

/** GET /api/trainers/clients */
export const getMyClients = async (req, res) => {
  const clients = await User.find({ role: 'user', assignedTrainer: req.trainer._id })
    .select('name avatar bodyMetrics subscriptionTier subscriptionExpiresAt lastActive createdAt')
    .sort({ createdAt: -1 })
    .lean()
  res.json({ success: true, clients: clients.map(c => ({ ...c, activeTier: effectiveTier(c) })) })
}

const monthStart = () => { const d = new Date(); d.setUTCDate(1); d.setUTCHours(0, 0, 0, 0); return d }

/** GET /api/trainers/dashboard-stats — all figures from real data. */
export const getTrainerDashboardStats = async (req, res) => {
  const userId = req.user._id
  const conversationIds = (await Conversation.find({ participants: userId }).select('_id').lean()).map(c => c._id)
  const now = new Date()

  const [activeClients, unreadMessages, recentMessages, upcoming, [month]] = await Promise.all([
    User.countDocuments({ role: 'user', assignedTrainer: req.trainer._id }),
    Message.countDocuments({ conversationId: T({ $in: conversationIds }), senderId: T({ $ne: userId }), isRead: false }),
    Message.find({ conversationId: T({ $in: conversationIds }), senderId: T({ $ne: userId }) }).sort({ createdAt: -1 }).limit(3).populate('senderId', 'name avatar').lean(),
    req.user.role === 'trainer'
      ? SlotBooking.find({ trainerId: userId, status: 'accepted' }).populate({ path: 'slotId', match: { endTime: T({ $gt: now }), status: T({ $ne: 'cancelled' }) }, select: 'startTime endTime timezone' }).populate('clientId', 'name').lean()
      : Promise.resolve([]),
    Payment.aggregate([
      { $match: { trainer: req.trainer._id, status: 'successful', planTier: { $ne: 'platform_subscription' }, createdAt: { $gte: monthStart() } } },
      { $group: { _id: null, net: { $sum: { $ifNull: ['$trainerEarning', { $multiply: ['$amount', 0.95] }] } } } }
    ])
  ])
  const sessions = upcoming.filter(b => b.slotId).sort((a, b) => a.slotId.startTime - b.slotId.startTime)

  res.json({
    success: true,
    stats: {
      activeClients,
      unreadMessages,
      upcomingSessions: sessions.length,
      upcomingSessionsList: sessions.slice(0, 3).map(b => ({ slotId: b.slotId._id, client: b.clientId?.name || 'Client', startTime: b.slotId.startTime, endTime: b.slotId.endTime, timezone: b.slotId.timezone })),
      earnings: Math.round((month?.net || 0) * 100) / 100,
      balance: req.trainer.earnings?.balance || 0,
      recentMessages
    }
  })
}

/** GET /api/trainers/unread-messages */
export const getUnreadMessages = async (req, res) => {
  const conversationIds = (await Conversation.find({ participants: req.user._id }).select('_id').lean()).map(c => c._id)
  const unreadMessages = await Message.find({ conversationId: T({ $in: conversationIds }), senderId: T({ $ne: req.user._id }), isRead: false })
    .sort({ createdAt: -1 }).limit(100).populate('senderId', 'name avatar').lean()
  res.json({ success: true, unreadMessages })
}

/** GET /api/trainers/earnings */
export const getTrainerEarnings = async (req, res) => {
  const t = req.trainer
  const [history, [month], [pending]] = await Promise.all([
    Payment.aggregate([
      { $match: { trainer: t._id, status: 'successful', planTier: { $ne: 'platform_subscription' } } },
      { $group: { _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } }, sales: { $sum: 1 }, gross: { $sum: '$amount' }, net: { $sum: { $ifNull: ['$trainerEarning', { $multiply: ['$amount', 0.95] }] } } } },
      { $sort: { '_id.y': -1, '_id.m': -1 } },
      { $limit: 12 }
    ]),
    Payment.aggregate([
      { $match: { trainer: t._id, status: 'successful', planTier: { $ne: 'platform_subscription' }, createdAt: { $gte: monthStart() } } },
      { $group: { _id: null, net: { $sum: { $ifNull: ['$trainerEarning', { $multiply: ['$amount', 0.95] }] } } } }
    ]),
    Payout.aggregate([{ $match: { trainer: t._id, status: 'pending' } }, { $group: { _id: null, sum: { $sum: '$amount' } } }])
  ])
  const expiresAt = t.subscriptionExpiresAt
  res.json({
    success: true,
    earningsData: {
      thisMonth: Math.round((month?.net || 0) * 100) / 100,
      totalEarned: t.earnings?.totalEarned || 0,
      available: t.earnings?.balance || 0,
      withdrawn: t.earnings?.withdrawn || 0,
      pendingPayout: pending?.sum || 0,
      commissionRate: 0.05,
      history: history.map(h => ({
        month: new Date(Date.UTC(h._id.y, h._id.m - 1, 1)).toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
        sales: h.sales, gross: h.gross, net: Math.round(h.net * 100) / 100
      }))
    },
    subscription: { isActive: !expiresAt || new Date(expiresAt) > new Date(), expiresAt: expiresAt || null, status: t.status }
  })
}

// ── Reviews ──────────────────────────────────────────────────────────────

/**
 * POST /api/trainers/:id/review — { rating 1-5, comment }
 * Only a client who is (or was, through a paid plan) coached by this coach, once.
 */
export const addReview = async (req, res) => {
  const trainer = await Trainer.findOne({ _id: req.params.id, status: 'approved' }).select('_id').lean()
  if (!trainer) throw notFound('Coach not found')

  const coached = String(req.user.assignedTrainer) === String(trainer._id)
    || await Payment.exists({ user: req.user._id, trainer: trainer._id, status: 'successful' })
  if (!coached) throw forbidden('You can review a coach after training with them')

  const { rating, comment } = req.body
  // Atomic "add if this client has no review yet", then recompute the average in the same document.
  const updated = await Trainer.findOneAndUpdate(
    { _id: trainer._id, 'reviews.client': T({ $ne: req.user._id }) },
    [{ $set: { reviews: { $concatArrays: [{ $ifNull: ['$reviews', []] }, [{ _id: new mongoose.Types.ObjectId(), client: req.user._id, rating, comment, date: '$$NOW' }]] } } },
      { $set: { reviewCount: { $size: '$reviews' }, rating: { $round: [{ $avg: '$reviews.rating' }, 2] } } }],
    { returnDocument: 'after', updatePipeline: true }
  )
  if (!updated) throw conflict('You have already reviewed this coach')
  res.status(201).json({ success: true, message: 'Thanks for your review', rating: updated.rating, reviewCount: updated.reviewCount })
}

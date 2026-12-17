import mongoose from 'mongoose'
import { Conversation, Message } from './chat.model.js'
import User from '../users/user.model.js'
import Trainer from '../trainers/trainer.model.js'
import { findConversationBetween, findOrCreateConversation } from './chat.service.js'
import { canMessage, coachingPair } from '../../shared/security/relationships.js'
import { AppError, forbidden } from '../../shared/http/errors.js'

const T = mongoose.trusted

const contactCard = async (userId) => {
  const u = await User.findById(userId).select('name role avatar').lean()
  if (!u) return null
  const card = { _id: u._id, name: u.name, role: u.role, avatar: u.avatar || '' }
  if (['trainer', 'wellness_coach'].includes(u.role)) {
    const t = await Trainer.findOne({ userId }).select('profilePhoto').lean()
    if (t?.profilePhoto) card.profilePhoto = t.profilePhoto
  }
  return card
}

/** POST /api/chat/send — saves the message, then the server notifies the receiver. */
export const sendMessage = async (req, res) => {
  const { receiverId, text } = req.body
  const check = await canMessage(req.user, receiverId)
  if (!check.ok) throw new AppError(check.status, check.message, check.status === 402 ? { code: 'PLAN_REQUIRED' } : undefined)

  const conversation = await findOrCreateConversation(req.user._id, receiverId)
  const message = await Message.create({ conversationId: conversation._id, senderId: req.user._id, text })
  conversation.lastMessage = message._id
  await conversation.save()

  const payload = { ...message.toObject(), senderName: req.user.name, receiverId: String(receiverId) }
  req.io.to(String(receiverId)).emit('receive_message', payload)
  // Other open tabs of the sender stay in sync.
  req.io.to(String(req.user._id)).emit('message_sent', payload)

  res.status(201).json({ success: true, data: message })
}

/** GET /api/chat/conversations — only conversations the caller is part of. */
export const getConversations = async (req, res) => {
  const conversations = await Conversation.find({ participants: req.user._id })
    .populate('participants', 'name role avatar')
    .populate('lastMessage')
    .sort({ updatedAt: -1 })
    .limit(100)
    .lean()

  const coachIds = conversations.flatMap(c => (c.participants || []).filter(p => ['trainer', 'wellness_coach'].includes(p.role)).map(p => p._id))
  if (coachIds.length) {
    const trainers = await Trainer.find({ userId: T({ $in: coachIds }) }).select('userId profilePhoto').lean()
    const photos = new Map(trainers.map(t => [String(t.userId), t.profilePhoto]))
    for (const c of conversations) for (const p of c.participants || []) if (photos.get(String(p._id))) p.profilePhoto = photos.get(String(p._id))
  }

  const unread = await Message.aggregate([
    { $match: { conversationId: { $in: conversations.map(c => c._id) }, senderId: { $ne: req.user._id }, isRead: false } },
    { $group: { _id: '$conversationId', n: { $sum: 1 } } }
  ])
  const unreadMap = new Map(unread.map(u => [String(u._id), u.n]))
  for (const c of conversations) c.unreadCount = unreadMap.get(String(c._id)) || 0

  res.json({ success: true, data: conversations })
}

/**
 * GET /api/chat/history/:otherUserId — messages with someone the caller has a
 * coaching relationship or an existing conversation with. Never returns email.
 */
export const getMessages = async (req, res) => {
  const { otherUserId } = req.params
  const { page, limit } = req.query
  const conversation = await findConversationBetween(req.user._id, otherUserId)
  if (!conversation && !(await coachingPair(req.user._id, otherUserId))) {
    throw forbidden('You can only view conversations with your own coach or clients.')
  }

  const contact = await contactCard(otherUserId)
  if (!conversation) return res.json({ success: true, data: [], contact, hasMore: false })

  const messages = await Message.find({ conversationId: conversation._id })
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit + 1)
    .lean()
  const hasMore = messages.length > limit
  res.json({ success: true, data: messages.slice(0, limit).reverse(), contact, hasMore })
}

/** PUT /api/chat/mark-read/:senderId — marks messages from that person as read. */
export const markChatAsRead = async (req, res) => {
  const conversation = await findConversationBetween(req.params.senderId, req.user._id)
  if (conversation) {
    const r = await Message.updateMany(
      { conversationId: conversation._id, senderId: req.params.senderId, isRead: false },
      { $set: { isRead: true, status: 'read' } }
    )
    if (r.modifiedCount) {
      req.io.to(String(req.params.senderId)).emit('messages_read_by_receiver', { conversationId: String(conversation._id), readerId: String(req.user._id) })
    }
  }
  res.json({ success: true, message: 'Messages marked as read' })
}

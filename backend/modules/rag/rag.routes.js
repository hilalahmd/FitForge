import express from 'express'
import { askRAGChatbot } from './rag.service.js'
import { protect, restrictTo } from '../../middleware/authenticate.js'
import { requireFeature } from '../../shared/security/plans.js'
import { consumeQuota, refundQuota } from '../../shared/security/quota.js'
import { validate, z, objectId, text } from '../../middleware/validate.js'
import { aiLimiter } from '../../middleware/rateLimits.js'
import { AppError, notFound } from '../../shared/http/errors.js'
import AIChat, { MAX_MESSAGES } from './aichat.model.js'

const router = express.Router()
router.use(protect, restrictTo('user'), requireFeature('ai_assistant'))

const chatParam = validate({ params: z.object({ chatId: objectId }) })
const titleFrom = (message) => message.slice(0, 40) + (message.length > 40 ? '…' : '')

// GET /api/ai/chat/history — the user's conversations, newest first
router.get('/chat/history', async (req, res) => {
  const chats = await AIChat.find({ userId: req.user._id }).select('title createdAt updatedAt').sort({ updatedAt: -1 }).limit(100).lean()
  res.json({ success: true, data: chats })
})

router.get('/chat/history/:chatId', chatParam, async (req, res) => {
  const chat = await AIChat.findOne({ _id: req.params.chatId, userId: req.user._id }).lean()
  if (!chat) throw notFound('Chat not found')
  res.json({ success: true, data: chat })
})

router.delete('/chat/history/:chatId', chatParam, async (req, res) => {
  const chat = await AIChat.findOneAndDelete({ _id: req.params.chatId, userId: req.user._id })
  if (!chat) throw notFound('Chat not found')
  res.json({ success: true, message: 'Chat deleted' })
})

// POST /api/ai/chat — { message, chatId? }
router.post('/chat', aiLimiter, validate({ body: z.object({ message: text(1000, 1), chatId: objectId.optional() }) }), async (req, res) => {
  const { message, chatId } = req.body
  let chat = null
  if (chatId) {
    chat = await AIChat.findOne({ _id: chatId, userId: req.user._id })
    if (!chat) throw notFound('Chat not found')
  }

  const quota = await consumeQuota(req.user, 'ai_chat')
  let answer
  try {
    answer = await askRAGChatbot(message)
  } catch (err) {
    console.error('[ai-chat] answer failed:', err?.message)
    await refundQuota(req.user, 'ai_chat')
    throw new AppError(503, 'The assistant is not available right now. Please try again in a moment.')
  }

  const turn = [{ role: 'user', text: message }, { role: 'ai', text: answer }]
  if (chat) {
    await AIChat.updateOne({ _id: chat._id }, { $push: { messages: { $each: turn, $slice: -MAX_MESSAGES } } })
  } else {
    chat = await AIChat.create({ userId: req.user._id, title: titleFrom(message), messages: turn })
  }
  res.json({ success: true, answer, chatId: chat._id, remainingToday: quota.remaining })
})

export default router

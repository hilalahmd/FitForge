import express from 'express'
import { sendMessage, getConversations, getMessages, markChatAsRead } from './chat.controller.js'
import { protect } from '../../middleware/authenticate.js'
import { validate, z, objectId, text } from '../../middleware/validate.js'
import { chatLimiter } from '../../middleware/rateLimits.js'

const router = express.Router()
router.use(protect)

router.post('/send', chatLimiter, validate({
  body: z.object({ receiverId: objectId, text: text(2000, 1) })
}), sendMessage)

router.get('/conversations', getConversations)

router.get('/history/:otherUserId', validate({
  params: z.object({ otherUserId: objectId }),
  query: z.object({
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(30)
  })
}), getMessages)

router.put('/mark-read/:senderId', validate({ params: z.object({ senderId: objectId }) }), markChatAsRead)

export default router

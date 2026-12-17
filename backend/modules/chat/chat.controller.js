import { Conversation, Message } from './chat.model.js'
import User from '../users/user.model.js'

/**
 * sendMessage — saves a new chat message and links it to a conversation.
 * Validates receiverId and text before writing to DB.
 * Enforces coaching relationship and subscription check.
 */
export const sendMessage = async (req, res) => {
  try {
    const { receiverId, text } = req.body
    const senderId = req.user._id

    if (!receiverId) {
      return res.status(400).json({ success: false, message: 'receiverId is required.' })
    }
    if (!text || text.trim() === '') {
      return res.status(400).json({ success: false, message: 'Message text cannot be empty.' })
    }
    if (text.length > 2000) {
      return res.status(400).json({ success: false, message: 'Message cannot exceed 2000 characters.' })
    }
    // Prevent sending a message to yourself
    if (senderId.toString() === receiverId.toString()) {
      return res.status(400).json({ success: false, message: 'Cannot send a message to yourself.' })
    }

    // Role-based coaching relationship & subscription enforcement
    const Trainer = (await import('../trainers/trainer.model.js')).default

    if (req.user.role === 'user') {
      if (req.user.subscriptionTier === 'free' || !req.user.assignedTrainer) {
        return res.status(403).json({
          success: false,
          message: 'Direct messaging requires an active coaching subscription and an assigned coach.'
        })
      }

      const assignedTrainer = await Trainer.findOne({
        _id: req.user.assignedTrainer,
        userId: receiverId
      }).lean()

      if (!assignedTrainer) {
        return res.status(403).json({
          success: false,
          message: 'You can only message your assigned coach.'
        })
      }
    } else if (req.user.role === 'trainer' || req.user.role === 'wellness_coach') {
      const trainerDoc = await Trainer.findOne({ userId: req.user._id }).lean()
      if (trainerDoc) {
        const clientUser = await User.findOne({
          _id: receiverId,
          assignedTrainer: trainerDoc._id
        }).lean()

        if (!clientUser) {
          return res.status(403).json({
            success: false,
            message: 'You can only message your assigned clients.'
          })
        }
      }
    }

    let conversation = await Conversation.findOne({
      participants: { $all: [senderId, receiverId], $size: 2 }
    })

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [senderId, receiverId]
      })
    }

    const newMessage = await Message.create({
      conversationId: conversation._id,
      senderId,
      text: text.trim()
    })

    conversation.lastMessage = newMessage._id
    await conversation.save()

    res.status(201).json({ success: true, data: newMessage })
  } catch (error) {
    console.error('Error in sendMessage:', error)
    res.status(500).json({ success: false, message: 'Internal server error while sending message.' })
  }
}

// 2. Oru User-nte muzhuvan Chat List edukkaan ulla API (WhatsApp Home Screen pole)
export const getConversations = async (req, res) => {
  try {
    const userId = req.user._id

    const conversations = await Conversation.find({ participants: userId })
      .populate('participants', 'name email role avatar')
      .populate('lastMessage')
      .sort({ updatedAt: -1 })
      .lean()

    const Trainer = (await import('../trainers/trainer.model.js')).default

    // Batch fetch trainer profile photos to prevent N+1 query loop
    const trainerUserIds = []
    for (const conv of conversations) {
      for (const p of conv.participants || []) {
        if ((p.role === 'trainer' || p.role === 'wellness_coach') && p._id) {
          trainerUserIds.push(p._id)
        }
      }
    }

    if (trainerUserIds.length > 0) {
      const trainers = await Trainer.find({ userId: { $in: trainerUserIds } }).select('userId profilePhoto').lean()
      const trainerMap = new Map(trainers.map(t => [t.userId.toString(), t.profilePhoto]))

      for (const conv of conversations) {
        for (const p of conv.participants || []) {
          if (p._id && trainerMap.has(p._id.toString())) {
            p.profilePhoto = trainerMap.get(p._id.toString())
          }
        }
      }
    }

    res.status(200).json({ success: true, data: conversations })
  } catch (error) {
    console.error('Error in getConversations:', error)
    res.status(500).json({ success: false, message: 'Failed to retrieve conversations.' })
  }
}

// 3. Randu per thammilulla muzhuvan message history edukkaan (Chat Room)
export const getMessages = async (req, res) => {
  try {
    const { otherUserId } = req.params
    const myId = req.user._id

    const page = parseInt(req.query.page) || 1
    const limit = parseInt(req.query.limit) || 20
    const skip = (page - 1) * limit

    const conversation = await Conversation.findOne({
      participants: { $all: [myId, otherUserId], $size: 2 }
    })

    let contactInfo = await User.findById(otherUserId).select('name email role avatar').lean()

    if (contactInfo && (contactInfo.role === 'trainer' || contactInfo.role === 'wellness_coach')) {
      const Trainer = (await import('../trainers/trainer.model.js')).default
      const trainerRecord = await Trainer.findOne({ userId: otherUserId }).select('profilePhoto')
      if (trainerRecord && trainerRecord.profilePhoto) {
        contactInfo.profilePhoto = trainerRecord.profilePhoto
      }
    }

    if (!conversation) {
      return res.status(200).json({ success: true, data: [], contact: contactInfo }) 
    }

    const messages = await Message.find({ conversationId: conversation._id })
      .sort({ createdAt: -1 }) 
      .skip(skip)
      .limit(limit)

    res.status(200).json({ success: true, data: messages.reverse(), contact: contactInfo }) 
  } catch (error) {
    console.error('Error in getMessages:', error)
    res.status(500).json({ success: false, message: 'Failed to retrieve messages.' })
  }
}

// 4. Log missed or declined video calls as chat messages
export const logCall = async (req, res) => {
  try {
    const { receiverId, type } = req.body
    const senderId = req.user._id

    if (!['call_declined', 'call_missed'].includes(type)) {
      return res.status(400).json({ success: false, message: 'Invalid call log type' })
    }

    let conversation = await Conversation.findOne({
      participants: { $all: [senderId, receiverId], $size: 2 }
    })

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [senderId, receiverId]
      })
    }

    const text = type === 'call_declined' ? 'Call Declined' : 'Missed Call'

    const newMessage = await Message.create({
      conversationId: conversation._id,
      senderId,
      text,
      type
    })

    conversation.lastMessage = newMessage._id
    await conversation.save()

    res.status(201).json({ success: true, data: newMessage })
  } catch (error) {
    console.error('Error in logCall:', error)
    res.status(500).json({ success: false, message: 'Failed to log call.' })
  }
}

// 5. Oru chat open aakumbol athile messages 'Read' aakki mattunna API
export const markChatAsRead = async (req, res) => {
  try {
    const senderId = req.params.senderId
    const myId = req.user._id

    const conversation = await Conversation.findOne({
      participants: { $all: [senderId, myId], $size: 2 }
    })

    if (conversation) {
      await Message.updateMany(
        { conversationId: conversation._id, senderId: senderId, isRead: false },
        { $set: { isRead: true, status: 'read' } }
      )
    }
    res.status(200).json({ success: true, message: 'Messages marked as read' })
  } catch (error) {
    console.error('Error in markChatAsRead:', error)
    res.status(500).json({ success: false, message: 'Failed to mark messages as read.' })
  }
}

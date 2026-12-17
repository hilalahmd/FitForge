import mongoose from 'mongoose'
import { Conversation } from './chat.model.js'

const T = mongoose.trusted

/** The 1:1 conversation between two user ids, or null. */
export const findConversationBetween = (aId, bId) => {
  if (!mongoose.isValidObjectId(aId) || !mongoose.isValidObjectId(bId)) return null
  return Conversation.findOne({ participants: T({ $all: [aId, bId], $size: 2 }) })
}

export const findOrCreateConversation = async (aId, bId) => {
  const existing = await findConversationBetween(aId, bId)
  if (existing) return existing
  return Conversation.create({ participants: [aId, bId] })
}

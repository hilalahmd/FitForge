import Notification from '../../modules/notifications/notification.model.js'

/**
 * Saves an in-app notification and pushes it live to the recipient's open tabs
 * (socket event `receive_notification`). Never throws: a failed notification must
 * not undo the action that caused it.
 */
let realtime = null
export const setRealtime = (io) => { realtime = io || null }

export const pushNotification = async ({ user, title, message, type = 'general', link = '' }) => {
  if (!user) return null
  try {
    const n = await Notification.create({ user, title, message, type, link })
    realtime?.to?.(String(user))?.emit?.('receive_notification', n.toObject())
    return n
  } catch (err) {
    console.error('[notify] failed:', err?.message)
    return null
  }
}

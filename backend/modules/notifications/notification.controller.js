import Notification from './notification.model.js'
import { notFound } from '../../shared/http/errors.js'

export const getMyNotifications = async (req, res) => {
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(req.query.limit).lean(),
    Notification.countDocuments({ user: req.user._id, isRead: false })
  ])
  res.json({ success: true, notifications, unreadCount })
}

export const markAllAsRead = async (req, res) => {
  await Notification.updateMany({ user: req.user._id, isRead: false }, { $set: { isRead: true } })
  res.json({ success: true, message: 'All notifications marked as read' })
}

export const markAsRead = async (req, res) => {
  const notification = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { $set: { isRead: true } }, { returnDocument: 'after' })
  if (!notification) throw notFound('Notification not found')
  res.json({ success: true, notification })
}

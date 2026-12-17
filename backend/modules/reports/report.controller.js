import mongoose from 'mongoose'
import Report from './report.model.js'
import Trainer from '../trainers/trainer.model.js'
import Payment from '../payment/payment.model.js'
import { audit } from '../../shared/utils/audit.logger.js'
import { conflict, forbidden, notFound } from '../../shared/http/errors.js'

const T = mongoose.trusted

/** POST /api/reports — a client reports a coach they train (or trained) with. */
export const createReport = async (req, res) => {
  const { reportedTrainer, reason, details } = req.body
  const trainer = await Trainer.findById(reportedTrainer).select('_id').lean()
  if (!trainer) throw notFound('Coach not found')
  const related = String(req.user.assignedTrainer) === String(trainer._id)
    || await Payment.exists({ user: req.user._id, trainer: trainer._id, status: 'successful' })
  if (!related) throw forbidden('You can report a coach you have trained with')
  if (await Report.exists({ reporter: req.user._id, reportedTrainer: trainer._id, status: 'pending' })) {
    throw conflict('You already have an open report about this coach. Our team will review it.')
  }
  const report = await Report.create({ reporter: req.user._id, reportedTrainer: trainer._id, reason, details })
  res.status(201).json({ success: true, message: 'Report sent. Our team will review it.', data: { _id: report._id, status: report.status } })
}

/** GET /api/reports?status= — staff queue. */
export const getAllReports = async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {}
  const reports = await Report.find(filter)
    .populate('reporter', 'name email avatar')
    .populate({ path: 'reportedTrainer', select: 'userId role status', populate: { path: 'userId', select: 'name email avatar status' } })
    .sort({ createdAt: -1 })
    .limit(500)
    .lean()
  res.json({ success: true, data: reports })
}

/** PUT /api/reports/:id/resolve — { status: resolved|dismissed, note } */
export const resolveReport = async (req, res) => {
  const { status, note } = req.body
  const report = await Report.findOneAndUpdate(
    { _id: req.params.id, status: 'pending' },
    { $set: { status, resolutionNote: note, resolvedAt: new Date(), resolvedByName: req.user.name } },
    { returnDocument: 'after' }
  )
  if (!report) throw (await Report.exists({ _id: req.params.id })) ? conflict('This report has already been closed') : notFound('Report not found')
  await audit(req, status === 'resolved' ? 'RESOLVE_REPORT' : 'DISMISS_REPORT', { model: 'Report', id: report._id, label: report.reason }, `${status === 'resolved' ? 'Resolved' : 'Dismissed'} report. Note: ${note}`)
  res.json({ success: true, message: status === 'resolved' ? 'Report resolved' : 'Report dismissed', data: report })
}
export { T }

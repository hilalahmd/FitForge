/**
 * One error model for the whole API.
 * - Throw `new AppError(status, message)` (or the helpers) for expected failures:
 *   the message is shown to the user, so write it for them.
 * - Anything else is unexpected: it is logged on the server with the request id,
 *   and the client gets a generic message. Internal error text never leaves the server.
 */

export class AppError extends Error {
  constructor(status, message, extra = undefined) {
    super(message)
    this.status = status
    this.expose = true
    this.extra = extra
  }
}

export const badRequest = (message = 'Invalid request', extra) => new AppError(400, message, extra)
export const unauthorized = (message = 'Please log in to continue') => new AppError(401, message)
export const forbidden = (message = 'You do not have permission to do this') => new AppError(403, message)
export const notFound = (message = 'Not found') => new AppError(404, message)
export const conflict = (message = 'This conflicts with existing data') => new AppError(409, message)
export const tooMany = (message = 'Too many requests. Please wait and try again.') => new AppError(429, message)
export const paymentRequired = (message = 'This feature needs an active plan', extra) => new AppError(402, message, extra)

export const GENERIC_MESSAGE = 'Something went wrong. Please try again.'

/** Map well-known library errors to safe client responses. Returns null when unknown. */
const translate = (err) => {
  if (err instanceof AppError || err?.expose === true && err.status < 500) {
    return { status: err.status, message: err.message, extra: err.extra }
  }
  if (err?.type === 'entity.parse.failed') return { status: 400, message: 'Request body is not valid JSON' }
  if (err?.type === 'entity.too.large') return { status: 413, message: 'Request is too large' }
  if (err?.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') return { status: 413, message: 'File is too large' }
    return { status: 400, message: 'Invalid file upload' }
  }
  if (err?.name === 'CastError') return { status: 400, message: `Invalid value for ${err.path}` }
  if (err?.name === 'ValidationError' && err.errors) {
    const errors = {}
    for (const [field, e] of Object.entries(err.errors)) errors[field] = e.kind === 'enum' ? 'Invalid option' : 'Invalid value'
    return { status: 400, message: 'Validation failed', extra: { errors } }
  }
  if (err?.code === 11000) return { status: 409, message: 'This record already exists' }
  if (err?.message === 'Not allowed by CORS') return { status: 403, message: 'Origin not allowed' }
  return null
}

/** Log an unexpected error with enough context to find it, without request bodies (they can hold passwords). */
export const logError = (err, req, context = '') => {
  const where = req ? `${req.method} ${req.originalUrl?.split('?')[0]}` : ''
  const who = req?.user?._id ? ` user=${req.user._id}` : ''
  console.error(`[error]${context ? ' ' + context : ''} ${where}${who} id=${req?.id || '-'}:`, err?.stack || err)
}

export const sendError = (res, err, req) => {
  const known = translate(err)
  if (known) {
    return res.status(known.status).json({ success: false, message: known.message, ...(known.extra || {}) })
  }
  logError(err, req)
  return res.status(500).json({ success: false, message: GENERIC_MESSAGE, ...(req?.id ? { requestId: req.id } : {}) })
}

/**
 * For existing controllers that catch errors themselves:
 *   catch (error) { return serverError(res, error, req) }
 */
export const serverError = (res, err, req) => sendError(res, err, req)

/** Express error-handling middleware (must be registered last). */
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return
  sendError(res, err, req)
}

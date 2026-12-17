import multer from 'multer'
import { fileTypeFromBuffer } from 'file-type'

/**
 * Uploads (multer 2, memory storage).
 * The client's file name and Content-Type are not trusted: after multer reads
 * the file, `checkFileTypes` detects the real type from the bytes and rejects
 * anything outside the allow-list for that field.
 */

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const DOCUMENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']

const MAX_BYTES = 5 * 1024 * 1024

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 6, fields: 40, fieldSize: 16 * 1024, parts: 50 },
  // Cheap early reject on the declared type; the real check is checkFileTypes.
  fileFilter: (req, file, cb) => {
    if (DOCUMENT_TYPES.includes(file.mimetype)) return cb(null, true)
    const err = new Error('Only JPEG, PNG, WebP or PDF files are allowed')
    err.status = 400
    err.expose = true
    cb(err)
  }
})

/**
 * checkFileTypes({ profilePhoto: IMAGE_TYPES, certifications: DOCUMENT_TYPES })
 * Sets file.detectedMime on every accepted file.
 */
export const checkFileTypes = (allowedByField) => async (req, res, next) => {
  try {
    const files = req.file ? [req.file] : Array.isArray(req.files) ? req.files : Object.values(req.files || {}).flat()
    for (const file of files) {
      const allowed = allowedByField[file.fieldname]
      if (!allowed) return res.status(400).json({ success: false, message: `Unexpected file field: ${file.fieldname}` })
      const detected = await fileTypeFromBuffer(file.buffer)
      if (!detected || !allowed.includes(detected.mime)) {
        return res.status(400).json({ success: false, message: `${file.fieldname}: the file content is not an allowed type (${allowed.map(m => m.split('/')[1].toUpperCase()).join(', ')})` })
      }
      file.detectedMime = detected.mime
      file.originalname = `${file.fieldname}.${detected.ext}`
    }
    next()
  } catch (err) {
    next(err)
  }
}

/**
 * Decodes a base64 data URI image, checks its real type and size.
 * Returns { buffer, mime } or throws a 400 error.
 */
export const decodeImageDataUri = async (dataUri, { maxBytes = 4 * 1024 * 1024 } = {}) => {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(String(dataUri || ''))
  const bad = (msg) => Object.assign(new Error(msg), { status: 400, expose: true })
  if (!m) throw bad('Send a JPEG, PNG or WebP image')
  const buffer = Buffer.from(m[2], 'base64')
  if (!buffer.length) throw bad('The image is empty')
  if (buffer.length > maxBytes) throw Object.assign(new Error(`The image must be under ${Math.round(maxBytes / 1024 / 1024)} MB`), { status: 413, expose: true })
  const detected = await fileTypeFromBuffer(buffer)
  if (!detected || !IMAGE_TYPES.includes(detected.mime)) throw bad('The file is not a JPEG, PNG or WebP image')
  return { buffer, mime: detected.mime }
}

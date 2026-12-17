import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { fileURLToPath } from 'url'
import { v2 as cloudinary } from 'cloudinary'
import { AppError } from '../http/errors.js'

/**
 * File storage.
 * - Cloudinary when CLOUDINARY_* is configured.
 * - Otherwise, outside production only, files go to backend/uploads and are
 *   served at /uploads/<name> (local development and tests).
 * Callers pass buffers that middleware/upload.js has already type-checked from
 * their bytes; the stored name is random, never the client's file name.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const UPLOAD_DIR = path.resolve(__dirname, '../../uploads')

const cloudinaryReady = () => Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET)
let configured = false
const ensureCloudinary = () => {
  if (!configured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true
    })
    configured = true
  }
}

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }

/**
 * @param {{ buffer: Buffer, detectedMime?: string, mimetype?: string }|Buffer} file
 * @param {string} folder e.g. 'profiles', 'certifications', 'meals'
 * @returns {Promise<{ url: string, public_id: string }>}
 */
export const uploadFile = async (file, folder = 'misc') => {
  const buffer = Buffer.isBuffer(file) ? file : file?.buffer
  const mime = file?.detectedMime || file?.mimetype || 'application/octet-stream'
  if (!buffer?.length) throw new AppError(400, 'The file is empty')

  if (cloudinaryReady()) {
    ensureCloudinary()
    try {
      return await new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream(
          { folder: `fitforge/${folder}`, resource_type: mime === 'application/pdf' ? 'raw' : 'image', format: EXT[mime] },
          (error, result) => (error ? reject(error) : resolve({ url: result.secure_url, public_id: result.public_id }))
        ).end(buffer)
      })
    } catch (err) {
      console.error('[storage] Cloudinary upload failed:', err?.message)
      throw new AppError(502, 'Upload failed. Please try again.')
    }
  }

  if (process.env.NODE_ENV === 'production') throw new AppError(503, 'File uploads are not available right now')
  fs.mkdirSync(UPLOAD_DIR, { recursive: true })
  const name = `${folder}-${crypto.randomBytes(12).toString('hex')}.${EXT[mime] || 'bin'}`
  await fs.promises.writeFile(path.join(UPLOAD_DIR, name), buffer)
  const base = (process.env.PUBLIC_API_URL || `http://localhost:${process.env.PORT || 5001}`).replace(/\/$/, '')
  return { url: `${base}/uploads/${name}`, public_id: name }
}

export const deleteFile = async (publicId) => {
  if (!publicId) return false
  try {
    if (cloudinaryReady()) {
      ensureCloudinary()
      const r = await cloudinary.uploader.destroy(publicId)
      return r.result === 'ok'
    }
    const target = path.resolve(UPLOAD_DIR, path.basename(publicId))
    if (target.startsWith(UPLOAD_DIR) && fs.existsSync(target)) {
      await fs.promises.unlink(target)
      return true
    }
  } catch (err) {
    console.error('[storage] delete failed:', err?.message)
  }
  return false
}

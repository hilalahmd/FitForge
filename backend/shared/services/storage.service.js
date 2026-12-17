import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { v2 as cloudinary } from 'cloudinary'
import dotenv from 'dotenv'

dotenv.config()

// Cloudinary config
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const UPLOAD_DIR = path.resolve(__dirname, '../../uploads')

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true })
}

/**
 * Uploads a file buffer or Multer file to Cloudinary
 * @param {Object} file - The file object from Multer (with buffer)
 * @param {String} folder - The folder name (e.g. 'certifications')
 * @returns {Promise<Object>} - Contains secure URL and publicId
 */
export const uploadFile = async (file, folder = 'misc') => {
  try {
    const fileBuffer = Buffer.isBuffer(file) ? file : file?.buffer;
    if (!fileBuffer) {
      throw new Error('Invalid file buffer provided for upload')
    }

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        { folder: folder, resource_type: 'auto' },
        (error, result) => {
          if (error) return reject(error);
          
          resolve({
            url: result.secure_url,
            public_id: result.public_id,
            format: result.format,
            bytes: result.bytes
          });
        }
      );
      
      uploadStream.end(fileBuffer);
    });
  } catch (error) {
    console.error('Cloudinary Upload Error:', error)
    throw new Error('Failed to upload file to Cloudinary')
  }
}

/**
 * Deletes a file from Cloudinary (or local storage fallback)
 * @param {String} publicId - The public ID in Cloudinary or filename
 */
export const deleteFile = async (publicId) => {
  try {
    if (!publicId) return false;

    // Attempt deletion from Cloudinary first
    try {
      const result = await cloudinary.uploader.destroy(publicId)
      if (result.result === 'ok') return true
    } catch (cErr) {
      // Fallback to local check if not a Cloudinary publicId
    }

    // Path traversal guard for local files
    const safeFilename = path.basename(publicId)
    const targetPath = path.resolve(UPLOAD_DIR, safeFilename)

    if (targetPath.startsWith(UPLOAD_DIR) && fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath)
      return true
    }
    return false
  } catch (error) {
    console.error('Storage Delete Error:', error)
    return false
  }
}

/**
 * Securely streams a file back if authorized with strict Path Traversal prevention
 */
export const getSecureFileStream = (filename) => {
  if (!filename) throw new Error('Filename required');
  const safeFilename = path.basename(filename)
  const targetPath = path.resolve(UPLOAD_DIR, safeFilename)

  if (!targetPath.startsWith(UPLOAD_DIR) || !fs.existsSync(targetPath)) {
    throw new Error('File not found or access denied')
  }
  return fs.createReadStream(targetPath)
}

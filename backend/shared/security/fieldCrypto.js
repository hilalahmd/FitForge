import crypto from 'crypto'

/**
 * AES-256-GCM encryption for sensitive fields (bank account numbers).
 * Key: BANK_ENCRYPTION_KEY, 32 bytes as hex (64 chars) or base64. Stored format:
 *   v1:<iv b64>:<tag b64>:<ciphertext b64>
 * Rotating the key needs a re-encryption script; keep the old key until it has run.
 */

const key = () => {
  const raw = process.env.BANK_ENCRYPTION_KEY || ''
  const buf = Buffer.from(raw, /^[0-9a-f]{64}$/i.test(raw) ? 'hex' : 'base64')
  if (buf.length !== 32) throw new Error('BANK_ENCRYPTION_KEY must be 32 bytes')
  return buf
}

export const encryptField = (plain) => {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv)
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()])
  return `v1:${iv.toString('base64')}:${cipher.getAuthTag().toString('base64')}:${enc.toString('base64')}`
}

export const decryptField = (stored) => {
  if (typeof stored !== 'string' || !stored.startsWith('v1:')) return null
  const [, iv, tag, data] = stored.split(':')
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'))
  decipher.setAuthTag(Buffer.from(tag, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8')
}

export const last4 = (s) => String(s || '').slice(-4)

import { z } from 'zod'
import { homePathFor, safeRedirect } from '../../../shared/utils/navigation'

/** main.jsx falls back to a dummy client id, so only offer Google when a real one is configured. */
export const GOOGLE_ENABLED = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID)

/** The server's rule for new passwords (8–128 characters, upper-case, lower-case, digit). */
export const PASSWORD_RULES = [
  { id: 'length', label: '8 to 128 characters', test: (pw) => pw.length >= 8 && pw.length <= 128 },
  { id: 'upper', label: 'An upper-case letter', test: (pw) => /[A-Z]/.test(pw) },
  { id: 'lower', label: 'A lower-case letter', test: (pw) => /[a-z]/.test(pw) },
  { id: 'digit', label: 'A number', test: (pw) => /\d/.test(pw) }
]

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(128, 'Password must be 128 characters or fewer.')
  .regex(/[A-Z]/, 'Add at least one upper-case letter.')
  .regex(/[a-z]/, 'Add at least one lower-case letter.')
  .regex(/\d/, 'Add at least one number.')

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email is required.')
  .max(254, 'Email is too long.')
  .email('Enter a valid email address.')

export const nameSchema = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters.')
  .max(60, 'Name must be 60 characters or fewer.')

/** zod issues -> { field: firstMessage } */
export const zodFieldErrors = (error) => {
  const errs = {}
  for (const issue of error?.issues || []) {
    const field = issue.path[0]
    if (field && !errs[field]) errs[field] = issue.message
  }
  return errs
}

/** The API's `errors` map ({ 'body.email': msg } or { email: msg }) -> { email: msg } */
export const serverFieldErrors = (result) => {
  const out = {}
  if (!result?.errors || typeof result.errors !== 'object') return out
  for (const [path, msg] of Object.entries(result.errors)) {
    const key = path.split('.').pop()
    if (key && !out[key]) out[key] = msg
  }
  return out
}

/** A sentence for a failed login / Google sign-in result. */
export const signInFailureMessage = (result) => {
  switch (result?.code) {
    case 'ACCOUNT_SUSPENDED':
      return result.message || 'This account has been suspended. Contact support for help.'
    case 'TRAINER_SUSPENDED':
      return result.message || 'Your coach account has been suspended. Contact support for help.'
    default:
      return result?.message || 'Sign-in failed. Please try again.'
  }
}

/** `?redirect=` from the URL, only if it is a safe in-app path. */
export const redirectFrom = (search) => safeRedirect(new URLSearchParams(search).get('redirect'))

/** Where to go after a successful sign-in. */
export const destinationAfterSignIn = (search, user) => redirectFrom(search) || homePathFor(user)

/** Navigation target for an EMAIL_UNVERIFIED login result. */
export const verifyEmailTarget = (result, typedEmail, search) => ({
  to: '/auth/verify-email',
  state: {
    userId: result?.userId || '',
    email: result?.email || typedEmail || '',
    codeSent: false,
    redirect: redirectFrom(search) || ''
  }
})

export const browserTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined
  } catch {
    return undefined
  }
}

/** Accepts a File, FileList, File[] or a change/drop event and returns File[]. */
export const toFileArray = (input) => {
  if (!input) return []
  if (typeof File !== 'undefined' && input instanceof File) return [input]
  const list = input?.target?.files || input?.dataTransfer?.files || input
  if (typeof list?.length === 'number') return Array.from(list).filter(Boolean)
  return []
}

const DOCUMENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
export const MAX_CERTIFICATES = 5

/** Same checks the server makes on declared type and size (5 MB). Returns an error sentence or ''. */
export const checkUpload = (file, kind = 'document') => {
  const allowed = kind === 'image' ? IMAGE_TYPES : DOCUMENT_TYPES
  if (!allowed.includes(file.type)) {
    return `${file.name}: use ${kind === 'image' ? 'a JPG, PNG or WebP image' : 'a PDF, JPG, PNG or WebP file'}.`
  }
  if (file.size > MAX_UPLOAD_BYTES) return `${file.name} is larger than 5 MB.`
  return ''
}

export const PLAN_MINIMUM_INR = { wellness: 999, personal_training: 2499 }

export const COACH_SPECIALTIES = [
  'Weight Loss', 'Muscle Building', 'HIIT', 'Yoga',
  'Nutrition', 'Rehab', 'Sports', 'Flexibility'
]
export const COACH_LANGUAGES = ['English', 'Hindi', 'Malayalam', 'Tamil', 'Kannada', 'Telugu']

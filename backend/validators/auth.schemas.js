import { z, email, password, text, objectId, timeZone } from '../middleware/validate.js'

export const registerSchema = z.object({
  name: text(60, 2),
  email,
  password,
  timezone: timeZone.optional()
})

/** Coach sign-up can only ever create a pending trainer or wellness coach. */
export const registerCoachSchema = registerSchema.extend({
  role: z.enum(['trainer', 'wellness_coach'])
})

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(128)
})

export const verifyOtpSchema = z.object({
  userId: objectId.optional(),
  email: email.optional(),
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code')
}).refine(v => v.userId || v.email, { message: 'userId or email is required', path: ['email'] })

export const resendOtpSchema = z.object({
  userId: objectId.optional(),
  email: email.optional()
}).refine(v => v.userId || v.email, { message: 'userId or email is required', path: ['email'] })

export const forgotPasswordSchema = z.object({ email })

export const resetPasswordSchema = z.object({
  token: z.string().regex(/^[0-9a-f]{64}$/i, 'Invalid or expired reset link'),
  password
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password').max(128),
  newPassword: password
}).refine(v => v.currentPassword !== v.newPassword, { message: 'Choose a password you have not used here', path: ['newPassword'] })

export const reauthSchema = z.object({
  password: z.string().min(1, 'Enter your password').max(128)
})

export const googleSchema = z.object({
  credential: z.string().min(20).max(4096)
})

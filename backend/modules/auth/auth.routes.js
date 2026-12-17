import express from 'express'
import {
  register, registerCoach, verifyOTP, resendOTP, login, logout, logoutAll, getMe,
  forgotPassword, resetPassword, changePassword, reauth, googleLogin
} from './auth.controller.js'
import { protect } from '../../middleware/authenticate.js'
import { validate } from '../../middleware/validate.js'
import { authLimiter, loginLimiter, passwordLimiter, otpLimiter } from '../../middleware/rateLimits.js'
import {
  registerSchema, registerCoachSchema, loginSchema, verifyOtpSchema, resendOtpSchema,
  forgotPasswordSchema, resetPasswordSchema, changePasswordSchema, reauthSchema, googleSchema
} from '../../validators/auth.schemas.js'

const router = express.Router()

router.post('/register', authLimiter, validate({ body: registerSchema }), register)
router.post('/register-coach', authLimiter, validate({ body: registerCoachSchema }), registerCoach)
router.post('/verify-otp', otpLimiter, validate({ body: verifyOtpSchema }), verifyOTP)
router.post('/resend-otp', otpLimiter, validate({ body: resendOtpSchema }), resendOTP)
router.post('/login', loginLimiter, validate({ body: loginSchema }), login)
router.post('/google', loginLimiter, validate({ body: googleSchema }), googleLogin)
router.post('/logout', logout)
router.post('/logout-all', protect, logoutAll)
router.get('/me', protect, getMe)
router.post('/forgot-password', passwordLimiter, validate({ body: forgotPasswordSchema }), forgotPassword)
router.post('/reset-password', passwordLimiter, validate({ body: resetPasswordSchema }), resetPassword)
router.post('/change-password', protect, passwordLimiter, validate({ body: changePasswordSchema }), changePassword)
router.post('/reauth', protect, passwordLimiter, validate({ body: reauthSchema }), reauth)

export default router

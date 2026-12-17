import User from '../users/user.model.js'
import Trainer from '../trainers/trainer.model.js'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import { OAuth2Client } from 'google-auth-library'
import { generateOTP, sendOTPEmail, sendPasswordResetEmail } from './auth.service.js'

/**
 * register — creates a new user account and sends an OTP email for verification.
 * Validates required fields and email format before touching the DB.
 */
export const register = async (req, res) => {
  try {
    const { name, email, password } = req.body

    // Validate required fields with clean 400 errors
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'name, email, and password are required.' })
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Invalid email format.' })
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' })
    }

    // SECURITY: Public registration always creates a 'user' role.
    const role = 'user'

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() })
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Email already exists' })
    }

    const otp = generateOTP()
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000)

    const hashedPassword = await bcrypt.hash(password, 10)

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role,
      otp,
      otpExpiry
    })

    try {
      await sendOTPEmail(user.email, otp)
    } catch (emailErr) {
      console.error('Failed to send verification email:', emailErr)
      // Clean up newly created unverified user so they are not permanently locked out
      await User.findByIdAndDelete(user._id)
      return res.status(500).json({ success: false, message: 'Failed to send OTP verification email. Please try again.' })
    }

    res.status(201).json({ 
      success: true,
      message: 'OTP sent to your email',
      userId: user._id
    })

  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Internal server error' })
  }
}

export const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body

    if (!token || !password) {
      return res.status(400).json({ success: false, message: 'Token and new password are required' })
    }

    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' })
    }

    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpiry: { $gt: new Date() }
    })

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset token' })
    }

    user.password = await bcrypt.hash(password, 10)
    user.resetPasswordToken = undefined
    user.resetPasswordExpiry = undefined
    await user.save()

    res.json({ success: true, message: 'Password reset successful' })

  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Internal server error' })
  }
}

export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' })
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() })
    if (!user) {
      return res.status(404).json({ success: false, message: 'No account found with this email' })
    }

    const resetToken = crypto.randomBytes(32).toString('hex')
    user.resetPasswordToken = resetToken
    user.resetPasswordExpiry = new Date(Date.now() + 30 * 60 * 1000) // 30 mins
    await user.save()

    const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth/reset-password?token=${resetToken}`

    await sendPasswordResetEmail(user.email, resetLink)

    res.json({ success: true, message: 'Password reset link sent to your email' })

  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Internal server error' })
  }
}

export const verifyOTP = async (req, res) => {
  try {
    const { userId, otp } = req.body

    if (!userId || !otp) {
      return res.status(400).json({ success: false, message: 'userId and otp are required' })
    }

    const user = await User.findById(userId)
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }

    if (user.otpLockUntil && user.otpLockUntil > new Date()) {
      const waitMinutes = Math.ceil((user.otpLockUntil - new Date()) / (60 * 1000))
      return res.status(429).json({ success: false, message: `Too many failed attempts. Please try again in ${waitMinutes} minute(s).` })
    }

    if (user.otp !== otp) {
      user.otpAttempts = (user.otpAttempts || 0) + 1
      if (user.otpAttempts >= 5) {
        user.otpLockUntil = new Date(Date.now() + 15 * 60 * 1000) // Lock for 15 mins
        user.otpAttempts = 0
        await user.save()
        return res.status(429).json({ success: false, message: 'Too many incorrect attempts. Account locked for 15 minutes.' })
      }
      await user.save()
      const remaining = 5 - user.otpAttempts
      return res.status(400).json({ success: false, message: `Invalid OTP. ${remaining} attempt(s) remaining.` })
    }

    if (user.otpExpiry < new Date()) {
      return res.status(400).json({ success: false, message: 'OTP expired' })
    }

    user.isVerified = true
    user.otp = undefined
    user.otpExpiry = undefined
    user.otpAttempts = 0
    user.otpLockUntil = undefined
    await user.save()

    res.json({ success: true, message: 'Email verified successfully' })

  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Internal server error' })
  }
}

export const login = async (req, res) => {
  try {
    const { email, password } = req.body

    const normalizedEmail = (email || '').toLowerCase().trim()
    let user = await User.findOne({ email: normalizedEmail })
    let isManagerUser = false
    
    if (!user) {
      const Manager = (await import('../manager/manager.model.js')).default
      user = await Manager.findOne({ email: normalizedEmail })
      if (!user) {
        return res.status(401).json({ success: false, message: 'Invalid credentials' })
      }
      isManagerUser = true
    }

    if (!isManagerUser && !user.isVerified) {
      return res.status(401).json({ success: false, message: 'Please verify your email first' })
    }

    const isMatch = await bcrypt.compare(password, user.password)
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' })
    }

    let trainerData = null
    // --- Trainer Approval Status Check ---
    if (user.role === 'trainer' || user.role === 'wellness_coach') {
      const trainer = await Trainer.findOne({ userId: user._id }).sort({ createdAt: -1 })
      trainerData = trainer

      if (trainer && trainer.status === 'pending') {
        return res.status(403).json({ success: false, message: 'Admin approval is pending', status: 'pending' })
      }
      
      if (trainer && trainer.status === 'suspended') {
        return res.status(403).json({ success: false, message: 'Your trainer account has been suspended.', status: 'suspended' })
      }
    }

    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    )

    res.cookie('jwt', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000
    })

    // Build assignedTrainer data if exists
    let assignedTrainerData = null
    if (user.assignedTrainer) {
      const trainer = await Trainer.findById(user.assignedTrainer).populate('userId', 'name email avatar')
      if (trainer) {
        assignedTrainerData = {
          _id: trainer._id,
          name: trainer.userId?.name || 'Coach',
          trainerUserId: trainer.userId?._id,
          profilePhoto: trainer.profilePhoto || trainer.userId?.avatar || null
        }
      }
    }

    res.json({ 
      success: true,
      message: 'Login successful',
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        subscriptionTier: user.subscriptionTier,
        assignedTrainer: assignedTrainerData,
        trainerStatus: trainerData ? trainerData.status : null,
        rejectionReason: trainerData ? trainerData.rejectionReason : null
      } 
    })

  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Internal server error' })
  }
}

export const logout = (req, res) => {
  res.clearCookie('jwt', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/'
  })
  res.json({ success: true, message: 'Logged out successfully' })
}

export const getMe = async (req, res) => {
  try {
    let user = await User.findById(req.user._id).select('-password -otp -otpExpiry -resetPasswordToken -resetPasswordExpiry')
    
    if (!user) {
      const Manager = (await import('../manager/manager.model.js')).default
      user = await Manager.findById(req.user._id).select('-password')
      if (!user) return res.status(404).json({ success: false, message: 'User not found' })
    }
    
    const userObj = user.toObject()

    if (user.role && user.role !== 'manager' && user.role !== 'admin') {
      user.lastActive = new Date()
      await user.save({ validateModifiedOnly: true }).catch(err => console.error('Failed to update lastActive:', err))
    }

    // BUG-FE-02 FIX: Rehydrate trainerStatus on every refresh so ProtectedRoute
    // approval check is consistent whether user just logged in or refreshed.
    if (user.role === 'trainer' || user.role === 'wellness_coach') {
      const trainerDoc = await Trainer.findOne({ userId: user._id }).select('status rejectionReason').lean()
      userObj.trainerStatus = trainerDoc?.status || null
      userObj.rejectionReason = trainerDoc?.rejectionReason || null
    }

    if (user.assignedTrainer) {
      const trainer = await Trainer.findById(user.assignedTrainer).populate('userId', 'name email avatar')
      if (trainer) {
        userObj.assignedTrainer = {
          _id: trainer._id,
          name: trainer.userId?.name || 'Coach',
          trainerUserId: trainer.userId?._id,
          profilePhoto: trainer.profilePhoto || trainer.userId?.avatar || null
        }
      }
    }

    res.json(userObj)
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Internal server error' })
  }
}

// Module-level Google OAuth2Client
const googleOAuthClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID)

// ==========================================
// GOOGLE OAUTH 2.0 LOGIN / REGISTER
// ==========================================
export const googleLogin = async (req, res) => {
  try {
    const { credential } = req.body
    if (!credential) {
      return res.status(400).json({ success: false, message: 'Google credential token is required' })
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(500).json({ success: false, message: 'Google OAuth is not configured on the server' })
    }

    let payload
    try {
      const ticket = await googleOAuthClient.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID
      })
      payload = ticket.getPayload()
      if (!payload || !payload.email || !payload.email_verified) {
        return res.status(401).json({ success: false, message: 'Google account email not verified' })
      }
    } catch (verifyError) {
      console.error('Google token verification error:', verifyError.message)
      return res.status(401).json({ success: false, message: 'Google token verification failed' })
    }

    const { email, name, picture } = payload

    // Check if user already exists
    let user = await User.findOne({ email: email.toLowerCase() })

    if (!user) {
      // Create user with a secure random password since auth is handled by Google
      const randomPassword = crypto.randomBytes(32).toString('hex')
      const hashedPassword = await bcrypt.hash(randomPassword, 10)

      user = await User.create({
        name: name || 'Google User',
        email: email.toLowerCase(),
        password: hashedPassword,
        avatar: picture || '',
        role: 'user',
        isVerified: true
      })
    } else {
      if (!user.isVerified) {
        user.isVerified = true
        await user.save()
      }
      if (!user.avatar && picture) {
        user.avatar = picture
        await user.save()
      }
    }

    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    )

    res.cookie('jwt', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000
    })

    let assignedTrainerData = null
    if (user.assignedTrainer) {
      const trainer = await Trainer.findById(user.assignedTrainer).populate('userId', 'name email avatar')
      if (trainer) {
        assignedTrainerData = {
          _id: trainer._id,
          name: trainer.userId?.name || 'Coach',
          trainerUserId: trainer.userId?._id,
          profilePhoto: trainer.profilePhoto || trainer.userId?.avatar || null
        }
      }
    }

    res.json({
      success: true,
      message: 'Google login successful',
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        role: user.role,
        subscriptionTier: user.subscriptionTier,
        assignedTrainer: assignedTrainerData,
        trainerStatus: null
      }
    })
  } catch (error) {
    console.error('Google login error:', error)
    res.status(500).json({ success: false, message: error.message || 'Google authentication failed' })
  }
}

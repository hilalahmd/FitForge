import User from './user.model.js'
import Trainer from '../trainers/trainer.model.js'
import { Conversation } from '../chat/chat.model.js'
import { uploadFile } from '../../shared/services/storage.service.js'

// ─── Assign a trainer to the user + update subscription ─────────────────────
export const assignTrainer = async (req, res) => {
  try {
    const { trainerId, plan } = req.body

    if (!trainerId || !plan) {
      return res.status(400).json({ success: false, message: 'trainerId and plan are required' })
    }

    // SECURITY: Paid plans must be purchased and verified via Razorpay verification/webhook
    if (plan !== 'free') {
      return res.status(403).json({ 
        success: false,
        message: 'Paid subscription plans must be purchased through the checkout gateway.' 
      })
    }

    // Validate trainer exists and is approved
    const trainer = await Trainer.findOne({ _id: trainerId, status: 'approved' }).populate('userId', 'name email avatar')
    if (!trainer) {
      return res.status(404).json({ success: false, message: 'Approved trainer not found' })
    }

    // Update user: set assignedTrainer + subscriptionTier
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { assignedTrainer: trainerId, subscriptionTier: 'free' },
      { new: true }
    ).select('-password -otp -otpExpiry -resetPasswordToken -resetPasswordExpiry')
      .populate({ path: 'assignedTrainer', populate: { path: 'userId', select: 'name email avatar' } })

    // Auto-create a chat conversation between client and trainer (if not exists)
    if (trainer.userId && trainer.userId._id) {
      const participants = [req.user._id, trainer.userId._id]
      const existingChat = await Conversation.findOne({ participants: { $all: participants } })
      if (!existingChat) {
        await Conversation.create({ participants })
      }
    }

    res.json({
      success: true,
      message: 'Trainer assigned successfully',
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        subscriptionTier: user.subscriptionTier,
        assignedTrainer: {
          _id: trainer._id,
          name: trainer.userId?.name || 'Coach',
          trainerUserId: trainer.userId?._id
        }
      }
    })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' })
  }
}

export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select('-password -otp -otpExpiry -resetPasswordToken -resetPasswordExpiry')
      .populate({
        path: 'assignedTrainer',
        populate: {
          path: 'userId',
          select: 'name email avatar'
        }
      })
    
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }

    res.json(user)
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' })
  }
}

export const updateProfile = async (req, res) => {
  try {
    const { name, preferredLanguage, languagesSpoken } = req.body

    const updateFields = {}
    if (name) updateFields.name = name.trim()
    if (preferredLanguage) updateFields.preferredLanguage = preferredLanguage
    if (languagesSpoken) updateFields.languagesSpoken = languagesSpoken

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updateFields,
      { new: true }
    ).select('-password -otp -otpExpiry -resetPasswordToken -resetPasswordExpiry')

    res.json({ success: true, message: 'Profile updated', user })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' })
  }
}

export const uploadAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image provided' })
    }

    // Upload to Cloudinary
    const result = await uploadFile(req.file.buffer, 'avatars')
    
    // Update user document
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { avatar: result.url },
      { new: true }
    ).select('-password -otp -otpExpiry -resetPasswordToken -resetPasswordExpiry')

    res.json({ success: true, message: 'Avatar updated successfully', user })
  } catch (error) {
    console.error('Avatar upload error:', error)
    res.status(500).json({ success: false, message: error.message || 'Failed to upload avatar' })
  }
}

export const updateBodyMetrics = async (req, res) => {
  try {
    const { height, weight, goalWeight, age, gender, activityLevel, goal, calorieTarget } = req.body

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { 
        bodyMetrics: { 
          height: Number(height) || undefined, 
          weight: Number(weight) || undefined, 
          goalWeight: Number(goalWeight) || undefined,
          age: Number(age) || undefined, 
          gender, 
          activityLevel, 
          goal, 
          calorieTarget: Number(calorieTarget) || undefined 
        } 
      },
      { new: true }
    ).select('-password -otp -otpExpiry -resetPasswordToken -resetPasswordExpiry')

    res.json({ success: true, message: 'Body metrics updated', user })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' })
  }
}

export const logWeight = async (req, res) => {
  try {
    const { weight } = req.body
    const numericWeight = Number(weight)
    if (!numericWeight || numericWeight <= 0 || numericWeight > 500) {
      return res.status(400).json({ success: false, message: 'A valid positive weight is required' })
    }

    const user = await User.findById(req.user._id)
    if (!user) return res.status(404).json({ success: false, message: 'User not found' })

    if (!user.bodyMetrics) user.bodyMetrics = {}
    user.bodyMetrics.weight = numericWeight

    user.weightHistory.push({ weight: numericWeight, date: new Date() })
    await user.save()

    res.json({ success: true, message: 'Weight logged successfully', weightHistory: user.weightHistory })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' })
  }
}

export const getUserById = async (req, res) => {
  try {
    const targetId = req.params.id
    const caller = req.user

    const isSelf = caller._id.toString() === targetId
    const isAdminOrManager = ['admin', 'manager'].includes(caller.role)

    let isAssignedTrainer = false
    if (caller.role === 'trainer' || caller.role === 'wellness_coach') {
      const trainerDoc = await Trainer.findOne({ userId: caller._id }).select('_id').lean()
      if (trainerDoc) {
        const clientDoc = await User.findOne({ _id: targetId, assignedTrainer: trainerDoc._id }).select('_id').lean()
        isAssignedTrainer = Boolean(clientDoc)
      }
    }

    if (!isSelf && !isAdminOrManager && !isAssignedTrainer) {
      return res.status(403).json({ success: false, message: 'Access denied: insufficient permissions to view this user.' })
    }

    // Admins / self get full biometric data; trainers get limited view
    const selectFields = isSelf || isAdminOrManager
      ? 'name email avatar subscriptionTier bodyMetrics'
      : 'name avatar bodyMetrics'

    const user = await User.findById(targetId).select(selectFields).lean()

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }

    res.json({ success: true, data: user })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' })
  }
}


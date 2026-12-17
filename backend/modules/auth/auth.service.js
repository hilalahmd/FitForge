import nodemailer from 'nodemailer'
import crypto from 'crypto'

// ── Singleton transporter — created once, reused for every email send ─────────
// WHY: Creating a new transport per-send opens a new connection pool each time.
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  }
})

// Cryptographically secure 6-digit OTP generation
export const generateOTP = () => {
  return crypto.randomInt(100000, 1000000).toString()
}

export const sendOTPEmail = async (email, otp) => {
  await transporter.sendMail({
    from: `"FitForge" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: 'FitForge — Your Verification Code',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; background: #f9f9f9; padding: 32px; border-radius: 12px;">
        <h2 style="color: #111; margin-bottom: 8px;">FitForge Verification</h2>
        <p style="color: #555; font-size: 15px;">Use the code below to verify your email. It expires in <strong>10 minutes</strong>.</p>
        <div style="background: #111; color: #fff; font-size: 32px; font-weight: 900; letter-spacing: 8px; text-align: center; padding: 20px 0; border-radius: 8px; margin: 24px 0;">${otp}</div>
        <p style="color: #999; font-size: 12px;">If you didn't create a FitForge account, you can safely ignore this email.</p>
      </div>
    `
  })
}

export const sendPasswordResetEmail = async (email, resetLink) => {
  await transporter.sendMail({
    from: `"FitForge" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: 'FitForge — Reset Your Password',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; background: #f9f9f9; padding: 32px; border-radius: 12px;">
        <h2 style="color: #111; margin-bottom: 8px;">Reset Your Password</h2>
        <p style="color: #555; font-size: 15px;">We received a request to reset your FitForge password. Click the button below to choose a new password. This link expires in <strong>30 minutes</strong>.</p>
        <div style="text-align: center; margin: 32px 0;">
          <a href="${resetLink}" style="background: #111; color: #fff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 700; font-size: 15px; display: inline-block;">Reset Password</a>
        </div>
        <p style="color: #999; font-size: 12px;">If the button doesn't work, copy and paste this link into your browser:</p>
        <p style="color: #555; font-size: 12px; word-break: break-all;">${resetLink}</p>
        <p style="color: #999; font-size: 12px; margin-top: 24px;">If you didn't request a password reset, you can safely ignore this email.</p>
      </div>
    `
  })
}

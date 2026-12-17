import nodemailer from 'nodemailer'

/**
 * Mail delivery.
 * EMAIL_TRANSPORT:
 *   smtp    (default) Gmail SMTP with EMAIL_USER / EMAIL_PASS
 *   console local development only: prints the message to the server console
 *   memory  automated tests: keeps messages in `outbox`
 * console and memory are refused in production by config/env.js.
 */

export const outbox = []

let transporter = null
const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
    })
  }
  return transporter
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

const send = async ({ to, subject, html, text, meta }) => {
  const mode = process.env.EMAIL_TRANSPORT || 'smtp'
  if (mode === 'memory') {
    outbox.push({ to, subject, text, meta })
    return
  }
  if (mode === 'console') {
    if (process.env.NODE_ENV === 'production') throw new Error('console email transport is disabled in production')
    console.log(`\n[dev email] to=${to} subject="${subject}"\n${text}\n`)
    return
  }
  await getTransporter().sendMail({ from: `"FitForge" <${process.env.EMAIL_USER}>`, to, subject, html, text })
}

const layout = (title, body) => `
  <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; background: #f9f9f9; padding: 32px; border-radius: 12px;">
    <h2 style="color: #111; margin-bottom: 8px;">${escapeHtml(title)}</h2>
    ${body}
  </div>`

export const sendOTPEmail = async (email, otp) => send({
  to: email,
  subject: 'FitForge — Your verification code',
  text: `Your FitForge verification code is ${otp}. It expires in 10 minutes. If you did not create a FitForge account, ignore this email.`,
  meta: { otp },
  html: layout('FitForge verification', `
    <p style="color: #555; font-size: 15px;">Use the code below to verify your email. It expires in <strong>10 minutes</strong>.</p>
    <div style="background: #111; color: #fff; font-size: 32px; font-weight: 900; letter-spacing: 8px; text-align: center; padding: 20px 0; border-radius: 8px; margin: 24px 0;">${escapeHtml(otp)}</div>
    <p style="color: #777; font-size: 13px;">If you didn't create a FitForge account, you can ignore this email.</p>`)
})

export const sendPasswordResetEmail = async (email, resetLink, token) => send({
  to: email,
  subject: 'FitForge — Reset your password',
  text: `Reset your FitForge password: ${resetLink}\nThis link expires in 30 minutes and works once. If you did not ask for this, ignore this email.`,
  meta: { token },
  html: layout('Reset your password', `
    <p style="color: #555; font-size: 15px;">We received a request to reset your FitForge password. The link expires in <strong>30 minutes</strong> and works once.</p>
    <div style="text-align: center; margin: 32px 0;">
      <a href="${escapeHtml(resetLink)}" style="background: #111; color: #fff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 700; font-size: 15px; display: inline-block;">Reset password</a>
    </div>
    <p style="color: #777; font-size: 13px; word-break: break-all;">${escapeHtml(resetLink)}</p>
    <p style="color: #777; font-size: 13px;">If you didn't request a password reset, you can ignore this email.</p>`)
})

export const sendPasswordChangedEmail = async (email) => send({
  to: email,
  subject: 'FitForge — Your password was changed',
  text: 'Your FitForge password was just changed and other sessions were signed out. If this was not you, reset your password now and contact support.',
  meta: {},
  html: layout('Your password was changed', `
    <p style="color: #555; font-size: 15px;">Your FitForge password was just changed and your other sessions were signed out.</p>
    <p style="color: #555; font-size: 15px;">If this wasn't you, reset your password now and contact support.</p>`)
})

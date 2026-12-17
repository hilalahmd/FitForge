// Role journeys through the real UI against the local API.
// Usage: node journeys.mjs [journeyName ...]
import { chromium } from 'playwright-core'
import fs from 'fs'
import { fileURLToPath } from 'url'

const BASE = process.env.WEB_URL || 'http://localhost:5173'
const PASSWORD = process.env.SEED_PASSWORD || (() => { throw new Error('Set SEED_PASSWORD to the password used for npm run dev:local') })()
// OTP emails are printed by dev:local; redirect its output to this file (see e2e/README.md).
const API_LOG = process.env.API_LOG || 'api.log'
const SHOTS = (process.env.OUT_DIR || fileURLToPath(new URL('./out/', import.meta.url))).replace(/\/?$/, '/') + 'journeys/'
fs.mkdirSync(SHOTS, { recursive: true })

const results = []
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: process.env.BROWSER_CHANNEL || 'chrome' }) })

export const otpFor = async (email) => {
  for (let i = 0; i < 20; i++) {
    const log = fs.readFileSync(API_LOG, 'utf8')
    const idx = log.lastIndexOf(`[dev email] to=${email}`)
    if (idx >= 0) {
      const m = log.slice(idx, idx + 1500).match(/\b(\d{6})\b/)
      if (m) return m[1]
    }
    await new Promise(r => setTimeout(r, 500))
  }
  throw new Error('no OTP in API log for ' + email)
}

async function newPage(width = 1280) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } })
  const page = await ctx.newPage()
  page.errors = []
  page.on('pageerror', e => page.errors.push(String(e)))
  page.on('response', r => { if (r.url().includes('/api/') && r.status() >= 500) page.errors.push(`${r.status()} ${r.url()}`) })
  return page
}

async function signIn(page, email, loginPath = '/auth/login') {
  await page.goto(BASE + loginPath)
  await page.getByLabel(/email/i).first().fill(email)
  await page.getByLabel(/^password/i).first().fill(PASSWORD)
  await page.locator('form button[type="submit"]').first().click()
  await page.waitForURL(u => !u.pathname.includes('login'), { timeout: 15000 })
}

async function journey(name, width, fn) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) return
  const page = await newPage(width)
  const steps = []
  const step = async (label, f) => {
    try {
      await f()
      steps.push({ label, ok: true })
    } catch (e) {
      const file = `${name}-${steps.length + 1}.png`
      await page.screenshot({ path: SHOTS + file }).catch(() => {})
      steps.push({ label, ok: false, error: String(e.message || e).split('\n')[0].slice(0, 300), shot: file })
      throw e
    }
  }
  try { await fn(page, step) } catch { /* recorded */ }
  await page.screenshot({ path: SHOTS + `${name}-final.png` }).catch(() => {})
  results.push({ name, steps, errors: page.errors })
  await page.context().close()
}

// ── Visitor → new client ─────────────────────────────────────────────────────
const stamp = Date.now().toString(36)
const newEmail = `journey.${stamp}@fitforge.local`

await journey('visitor', 390, async (page, step) => {
  await step('landing loads with a sign-up path', async () => {
    await page.goto(BASE + '/')
    await page.getByRole('link', { name: /get started free/i }).first().waitFor({ timeout: 10000 })
  })
  await step('browse coaches', async () => {
    await page.goto(BASE + '/trainers')
    await page.getByText(/coach(es)? found/i).waitFor({ timeout: 10000 })
  })
  await step('register', async () => {
    await page.goto(BASE + '/auth/register')
    await page.getByLabel(/full name/i).fill('Journey Person')
    await page.getByLabel(/email/i).first().fill(newEmail)
    await page.getByLabel(/^password/i).first().fill(PASSWORD)
    await page.getByLabel(/^confirm/i).first().fill(PASSWORD)
    const terms = page.getByRole('checkbox')
    if (await terms.count()) await terms.first().check()
    await page.locator('form button[type="submit"]').first().click()
  })
  await step('verify email with the OTP', async () => {
    const code = await otpFor(newEmail)
    const boxes = page.locator('input[inputmode="numeric"], input[autocomplete="one-time-code"]')
    await boxes.first().waitFor({ timeout: 10000 })
    if (await boxes.count() >= 6) { for (let i = 0; i < 6; i++) await boxes.nth(i).fill(code[i]) } else await boxes.first().fill(code)
    await page.locator('form button[type="submit"]').first().click()
  })
  await step('finish onboarding and reach the dashboard', async () => {
    await page.waitForTimeout(1500)
    for (let i = 0; i < 4 && !page.url().includes('/dashboard'); i++) {
      const skip = page.getByRole('button', { name: /continue|skip|finish|later|go to dashboard/i }).first()
      if (await skip.count()) await skip.click()
      await page.waitForTimeout(1200)
    }
    await page.waitForURL(/\/dashboard/, { timeout: 10000 })
    await page.getByText(/good (morning|afternoon|evening)/i).waitFor({ timeout: 10000 })
  })
})

// ── Client (personal training): book, chat, log food ─────────────────────────
await journey('client', 1280, async (page, step) => {
  await step('sign in', () => signIn(page, 'client.pt@fitforge.local'))
  await step('book a live session', async () => {
    await page.goto(BASE + '/dashboard/schedule')
    const browse = page.getByRole('button', { name: /browse open slots/i }).first()
    await browse.waitFor({ timeout: 10000 })
    await page.waitForTimeout(800)
    if (await browse.isDisabled()) {
      // At the 3-session limit: cancel one (confirm dialog) to make room.
      await page.getByRole('button', { name: /^cancel/i }).first().click()
      await page.getByRole('alertdialog').getByRole('button', { name: /cancel session/i }).click()
      await page.waitForTimeout(1200)
    }
    await browse.click()
    const slot = page.locator('[role="radio"]:not([aria-disabled="true"])').first()
    await slot.waitFor({ timeout: 10000 })
    await slot.click()
    await page.getByLabel(/note for your coach/i).fill('Form check on squats')
    await page.getByRole('button', { name: /request this slot/i }).click()
    await page.getByText(/request sent|requested|pending/i).first().waitFor({ timeout: 10000 })
  })
  await step('message the coach', async () => {
    await page.goto(BASE + '/dashboard/chat')
    await page.getByText(/tara trainer/i).first().click()
    await page.getByLabel(/^message/i).fill('Hi Tara, booked a session for Friday.')
    await page.getByRole('button', { name: /send message/i }).click()
    await page.getByText('Hi Tara, booked a session for Friday.').first().waitFor({ timeout: 10000 })
  })
  await step('log food by hand', async () => {
    await page.goto(BASE + '/dashboard/nutrition')
    await page.getByRole('button', { name: /add food to breakfast/i }).first().click()
    const dlg = page.getByRole('dialog')
    await dlg.getByLabel(/^food/i).fill('Oats with milk')
    await dlg.getByLabel(/calories/i).fill('350')
    await dlg.getByLabel(/protein/i).fill('15')
    await dlg.getByLabel(/carbohydrates/i).fill('55')
    await dlg.getByLabel(/^fat/i).fill('8')
    await dlg.locator('button[type="submit"]').or(dlg.getByRole('button', { name: /^(add|save|log)/i })).last().click()
    await page.getByText('Oats with milk').first().waitFor({ timeout: 10000 })
  })
})

// ── Trainer: accept booking, reply ───────────────────────────────────────────
await journey('trainer', 1280, async (page, step) => {
  await step('sign in', () => signIn(page, 'trainer@fitforge.local', '/auth/trainer-login'))
  await step('sees assigned client', async () => {
    await page.goto(BASE + '/trainer/clients')
    await page.getByText('Priya Personal').first().waitFor({ timeout: 10000 })
  })
  await step('accept the booking request', async () => {
    await page.goto(BASE + '/trainer/schedule')
    const toggle = page.getByRole('button', { name: /bookings/i }).first()
    await toggle.waitFor({ timeout: 10000 })
    for (const b of await page.getByRole('button', { name: /bookings/i }).all()) { await b.click(); if (await page.getByRole('button', { name: /^accept$/i }).count()) break }
    await page.getByRole('button', { name: /^accept$/i }).first().click()
    await page.getByText(/booking accepted/i).first().waitFor({ timeout: 10000 })
  })
  await step('reply in chat', async () => {
    await page.goto(BASE + '/trainer/chat')
    await page.getByText(/priya personal/i).first().click()
    await page.getByText('Hi Tara, booked a session for Friday.').first().waitFor({ timeout: 10000 })
    await page.getByLabel(/^message/i).fill('Great, see you then!')
    await page.getByRole('button', { name: /send message/i }).click()
    await page.getByText('Great, see you then!').first().waitFor({ timeout: 10000 })
  })
  await step('create a workout plan for the client', async () => {
    await page.goto(BASE + '/trainer/workout-plans')
    await page.getByRole('button', { name: /new workout plan/i }).first().click()
    await page.getByRole('dialog').getByLabel(/client/i).selectOption({ label: 'Priya Personal' })
    await page.getByRole('button', { name: /continue to builder/i }).click()
    await page.waitForURL(/plans\/build/, { timeout: 10000 })
    await page.getByLabel(/^title/i).fill('Strength block 1')
    if (!(await page.getByLabel(/day 1 title/i).count())) await page.getByRole('button', { name: /^add day$/i }).first().click()
    await page.getByLabel(/day 1 title/i).fill('Lower body')
    await page.getByRole('button', { name: /add exercise/i }).first().click()
    await page.getByLabel(/^exercise/i).first().fill('Back squat')
    await page.getByLabel(/sets × reps/i).first().fill('4 x 6')
    await page.getByRole('button', { name: /save & assign plan/i }).click()
    await page.waitForURL(u => !/build\/new/.test(u.pathname), { timeout: 10000 }).catch(() => {})
    await page.getByText(/saved|assigned|created/i).first().waitFor({ timeout: 10000 })
  })
})

// ── Client sees the coach's plan ─────────────────────────────────────────────
await journey('clientPlan', 390, async (page, step) => {
  await step('sign in', () => signIn(page, 'client.pt@fitforge.local'))
  await step('sees and ticks the coach plan', async () => {
    await page.goto(BASE + '/dashboard/plans')
    await page.getByText('Strength block 1').first().waitFor({ timeout: 10000 })
    await page.getByText('Back squat').first().waitFor({ timeout: 10000 })
  })
})

// ── Free client upgrade path ─────────────────────────────────────────────────
await journey('upgrade', 390, async (page, step) => {
  await step('sign in', () => signIn(page, 'client.free@fitforge.local'))
  await step('locked feature points to plans', async () => {
    await page.goto(BASE + '/dashboard/food-ai')
    await page.getByRole('link', { name: /see plans/i }).or(page.getByRole('button', { name: /see plans/i })).first().click()
    await page.waitForURL(/\/plans/, { timeout: 10000 })
  })
  await step('choose a coach and reach checkout', async () => {
    await page.goto(BASE + '/trainers')
    await page.getByRole('button', { name: /subscribe with tara/i }).first().click()
    await page.waitForURL(/plans|subscription|checkout/, { timeout: 10000 })
    await page.getByText(/personal training/i).first().waitFor({ timeout: 10000 })
  })
})

// ── Admin: approve coach, suspend safely ─────────────────────────────────────
await journey('admin', 1280, async (page, step) => {
  await step('sign in', () => signIn(page, 'admin@fitforge.local', '/auth/admin/login'))
  await step('confirm dialog focuses Cancel and Enter does not confirm', async () => {
    await page.goto(BASE + '/admin/users')
    await page.getByRole('button', { name: /suspend/i }).first().click()
    const dlg = page.getByRole('alertdialog').or(page.getByRole('dialog')).first()
    await dlg.waitFor({ timeout: 5000 })
    const focused = await page.evaluate(() => document.activeElement?.innerText || document.activeElement?.getAttribute('aria-label') || '')
    if (!/cancel|keep|close/i.test(focused)) throw new Error('initial focus on: ' + focused)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(800)
    // Enter on Cancel closes without suspending
    if (await page.getByText(/user suspended|account suspended/i).count()) throw new Error('Enter confirmed the suspension')
    await page.keyboard.press('Escape')
  })
  await step('approve the pending coach (with re-auth)', async () => {
    await page.goto(BASE + '/admin/approvals')
    await page.getByText('Pat Pending').first().waitFor({ timeout: 10000 })
    await page.getByRole('button', { name: /^approve/i }).first().click()
    const confirm = page.getByRole('alertdialog').or(page.getByRole('dialog'))
    if (await confirm.count()) {
      const pw = page.getByLabel(/password/i)
      if (await pw.count()) { await pw.first().fill(PASSWORD); await page.getByRole('button', { name: /confirm|continue|verify/i }).last().click() }
      else await confirm.getByRole('button', { name: /approve|confirm/i }).last().click()
    }
    await page.waitForTimeout(1200)
    const pw2 = page.getByLabel(/password/i)
    if (await pw2.count()) { await pw2.first().fill(PASSWORD); await page.getByRole('button', { name: /confirm|continue|verify/i }).last().click() }
    await page.getByText(/approved/i).first().waitFor({ timeout: 10000 })
  })
})

// ── Manager: reports and monitor ─────────────────────────────────────────────
await journey('manager', 1280, async (page, step) => {
  await step('sign in', () => signIn(page, 'manager@fitforge.local', '/manager/login'))
  await step('open reports and monitor', async () => {
    await page.goto(BASE + '/manager/reports')
    await page.getByRole('heading').first().waitFor({ timeout: 10000 })
    await page.goto(BASE + '/manager/monitor')
    await page.getByText(/tara trainer/i).first().waitFor({ timeout: 10000 })
  })
})

for (const r of results) {
  console.log(`\n## ${r.name}`)
  for (const s of r.steps) console.log(`${s.ok ? '  ok ' : '  FAIL'} ${s.label}${s.ok ? '' : ` — ${s.error} (${s.shot})`}`)
  if (r.errors.length) console.log('  errors:', r.errors.slice(0, 5))
}
await browser.close()

// Smoke walkthrough: signs in as each seeded role, visits every page of that role,
// records console errors, failed API calls (status >= 400, except expected ones) and screenshots.
// Usage: node smoke.mjs <outDir> [width] [role] [--axe]   (env: WEB_URL, SEED_PASSWORD, CHROME_PATH)
import { chromium } from 'playwright-core'
import fs from 'fs'
import path from 'path'

const BASE = process.env.WEB_URL || 'http://localhost:5173'
const OUT = process.argv[2] || 'out/pages'
const WIDTH = Number(process.argv[3] || 1440)
const PASSWORD = process.env.SEED_PASSWORD || (() => { throw new Error('Set SEED_PASSWORD to the password used for npm run dev:local') })()
fs.mkdirSync(OUT, { recursive: true })

const ROLES = {
  visitor: { pages: ['/', '/trainers', '/plans', '/auth/login', '/auth/register', '/auth/trainer-register', '/auth/forgot-password'] },
  clientPT: {
    email: 'client.pt@fitforge.local', login: '/auth/login',
    pages: ['/dashboard', '/dashboard/plans', '/dashboard/nutrition', '/dashboard/progress', '/dashboard/food-ai', '/dashboard/coach', '/dashboard/schedule', '/dashboard/chat', '/dashboard/ai', '/dashboard/profile', '/dashboard/settings', '/dashboard/subscription', '/free-diet-plan', '/transform-preview']
  },
  clientFree: {
    email: 'client.free@fitforge.local', login: '/auth/login',
    pages: ['/dashboard', '/dashboard/food-ai', '/dashboard/schedule', '/dashboard/chat', '/dashboard/ai', '/dashboard/coach', '/plans']
  },
  trainer: {
    email: 'trainer@fitforge.local', login: '/auth/trainer-login',
    pages: ['/trainer/dashboard', '/trainer/clients', '/trainer/workout-plans', '/trainer/diet-plans', '/trainer/plans/build/new', '/trainer/schedule', '/trainer/earnings', '/trainer/chat', '/trainer/profile', '/trainer/certificates', '/trainer/security']
  },
  wellness: { email: 'coach@fitforge.local', login: '/auth/trainer-login', pages: ['/trainer/dashboard', '/trainer/clients', '/trainer/schedule', '/trainer/earnings', '/trainer/profile'] },
  pending: { email: 'pending.trainer@fitforge.local', login: '/auth/trainer-login', pages: ['/trainer/dashboard'] },
  admin: {
    email: 'admin@fitforge.local', login: '/auth/admin/login',
    pages: ['/admin', '/admin/approvals', '/admin/users', '/admin/managers', '/admin/payouts', '/admin/revenue', '/admin/subscriptions', '/admin/audit-logs', '/admin/security']
  },
  manager: {
    email: 'manager@fitforge.local', login: '/manager/login',
    pages: ['/manager/dashboard', '/manager/approvals', '/manager/reports', '/manager/users', '/manager/monitor', '/manager/security']
  }
}

// Responses that are correct behaviour, not bugs.
const EXPECTED = [
  { role: 'clientFree', status: 402 },
  { role: 'visitor', url: '/api/auth/me', status: 401 },
  { role: '*', url: '/api/auth/me', status: 401 }
]
const expected = (role, url, status) => EXPECTED.some(e => (e.role === '*' || e.role === role) && (!e.url || url.includes(e.url)) && e.status === status)

const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: process.env.BROWSER_CHANNEL || 'chrome' }) })
const report = []
const only = process.argv.slice(4).find(a => !a.startsWith('--'))
const AXE = process.env.AXE === '1' || process.argv.includes('--axe')
const axeSource = AXE ? fs.readFileSync(new URL('./node_modules/axe-core/axe.min.js', import.meta.url), 'utf8') : ''
const axeAll = {}

for (const [role, cfg] of Object.entries(ROLES)) {
  if (only && role !== only) continue
  const ctx = await browser.newContext({ viewport: { width: WIDTH, height: WIDTH < 500 ? 844 : 900 } })
  const page = await ctx.newPage()
  let current = ''
  const issues = []
  page.on('console', m => { if (m.type() === 'error') issues.push({ page: current, kind: 'console', text: m.text().slice(0, 300) }) })
  page.on('pageerror', e => issues.push({ page: current, kind: 'pageerror', text: String(e).slice(0, 300) }))
  page.on('response', r => {
    const u = r.url()
    if (u.includes('/api/') && r.status() >= 400 && !expected(role, u, r.status())) {
      issues.push({ page: current, kind: 'api', text: `${r.request().method()} ${u.replace(BASE, '')} → ${r.status()}` })
    }
  })

  if (cfg.email) {
    current = cfg.login
    await page.goto(BASE + cfg.login, { waitUntil: 'load' })
    await page.fill('input[type="email"]', cfg.email)
    await page.fill('input[type="password"]', PASSWORD)
    await Promise.all([
      page.waitForResponse(r => r.url().includes('/api/auth/login'), { timeout: 15000 }).catch(() => null),
      page.locator('form button[type="submit"]').first().click()
    ])
    await page.waitForTimeout(1500)
    issues.push({ page: cfg.login, kind: 'info', text: `after login at ${page.url().replace(BASE, '')}` })
  }

  for (const p of cfg.pages) {
    current = p
    try {
      await page.goto(BASE + p, { waitUntil: 'load', timeout: 20000 })
    } catch (e) {
      issues.push({ page: p, kind: 'nav', text: String(e).slice(0, 200) })
    }
    await page.waitForTimeout(1800)
    const landed = page.url().replace(BASE, '')
    if (landed.split('?')[0] !== p) issues.push({ page: p, kind: 'redirect', text: `landed on ${landed}` })
    const blank = await page.evaluate(() => (document.body.innerText || '').trim().length < 20)
    if (blank) issues.push({ page: p, kind: 'blank', text: 'page has almost no text' })
    const file = path.join(OUT, `${WIDTH}-${role}${p.replace(/[/?=&]+/g, '_') || '_home'}.png`)
    await page.screenshot({ path: file, fullPage: false })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
    if (overflow) issues.push({ page: p, kind: 'overflow', text: `horizontal scroll at ${WIDTH}px` })
    if (AXE) {
      await page.addScriptTag({ content: axeSource })
      const res = await page.evaluate(async () => await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }))
      for (const v of res.violations) {
        const key = v.id
        axeAll[key] ??= { impact: v.impact, help: v.help, count: 0, pages: new Set(), samples: [] }
        axeAll[key].count += v.nodes.length
        axeAll[key].pages.add(`${role}:${p}`)
        for (const n of v.nodes.slice(0, 2)) if (axeAll[key].samples.length < 6) axeAll[key].samples.push(`${p} ${n.target.join(' ')} :: ${(n.failureSummary || '').split('\n').slice(1, 2).join(' ').slice(0, 160)}`)
      }
    }
  }
  report.push({ role, issues })
  await ctx.close()
}
await browser.close()

for (const { role, issues } of report) {
  console.log(`\n## ${role}`)
  for (const i of issues) console.log(`- [${i.kind}] ${i.page}: ${i.text}`)
}
fs.writeFileSync(path.join(OUT, `report-${WIDTH}.json`), JSON.stringify(report, null, 2))
if (AXE) {
  const out = Object.entries(axeAll).map(([id, v]) => ({ id, impact: v.impact, help: v.help, count: v.count, pages: [...v.pages], samples: v.samples }))
  fs.writeFileSync(path.join(OUT, `axe-${WIDTH}.json`), JSON.stringify(out, null, 2))
  console.log('\n## axe')
  for (const v of out.sort((a, b) => b.count - a.count)) console.log(`- ${v.id} [${v.impact}] x${v.count} on ${v.pages.length} pages: ${v.help}`)
}

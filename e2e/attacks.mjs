// Replays the Phase 1 attacks against the running local API (dev:local on :5001).
// Every attack must be refused; prints PASS/FAIL per attack. No secrets printed.
import fs from 'fs'
import { io } from 'socket.io-client'

const API_ORIGIN = process.env.API_URL || 'http://localhost:5001'
const API = API_ORIGIN + '/api'
const ORIGIN = process.env.WEB_URL || 'http://localhost:5173'
const PASSWORD = process.env.SEED_PASSWORD || (() => { throw new Error('Set SEED_PASSWORD to the password used for npm run dev:local') })()
const results = []

class Client {
  constructor() { this.cookie = '' }
  async req(method, path, body, { csrf = true, headers = {} } = {}) {
    const h = { ...headers }
    if (body !== undefined) h['content-type'] = 'application/json'
    if (csrf) h['x-requested-with'] = 'fetch'
    if (this.cookie) h.cookie = this.cookie
    const r = await fetch(API + path, { method, headers: h, body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)) })
    const set = r.headers.getSetCookie?.() || []
    for (const c of set) {
      const [kv] = c.split(';'); const [k] = kv.split('=')
      const rest = this.cookie.split('; ').filter(x => x && !x.startsWith(k + '='))
      this.cookie = [...rest, kv].join('; ')
    }
    let json = null; const text = await r.text(); try { json = JSON.parse(text) } catch { /* not json */ }
    return { status: r.status, json, text }
  }
}
const login = async (email) => { const c = new Client(); const r = await c.req('POST', '/auth/login', { email, password: PASSWORD }); if (r.status !== 200) throw new Error(`login ${email} ${r.status}`); c.user = r.json.user; return c }
const check = (id, name, ok, detail = '') => results.push({ id, name, ok: Boolean(ok), detail })

const anon = new Client()
const admin = await login('admin@fitforge.local')
const manager = await login('manager@fitforge.local')
const trainer = await login('trainer@fitforge.local')
const pending = await login('pending.trainer@fitforge.local')
const free = await login('client.free@fitforge.local')
const pt = await login('client.pt@fitforge.local')
const wellnessCoach = await login('coach@fitforge.local')

// #1 reset-token operator injection
let r = await anon.req('POST', '/auth/reset-password', { token: { $ne: null }, password: 'Hacked123A' })
check('#1', 'reset-password with {"$ne":null} token', r.status === 400, r.status)
r = await anon.req('POST', '/auth/login', { email: { $gt: '' }, password: { $gt: '' } })
check('#1/N4', 'login with operator objects', r.status === 400, r.status)
r = await anon.req('POST', '/auth/login', '{"email":"admin@fitforge.local","password":"x","__proto__":{"isAdmin":true}}')
check('N19', 'prototype pollution key in body', [400, 401].includes(r.status), r.status)

// #29 CSRF
r = await pt.req('PUT', '/users/profile', { name: 'CSRF' }, { csrf: false })
check('#29', 'state change without X-Requested-With', r.status === 403, r.status)
r = await pt.req('PUT', '/users/profile', { name: 'CSRF' }, { headers: { origin: 'https://evil.example' } })
check('#29', 'state change from a foreign Origin', r.status === 403, r.status)

// #17 alg:none and forged token
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const forged = new Client(); forged.cookie = `token=${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: admin.user._id, kind: 'user', role: 'admin', tv: 0 })}.`
r = await forged.req('GET', '/auth/me')
check('#17', 'alg:none token for the admin', r.status === 401, r.status)

// N19 mass assignment
r = await free.req('PUT', '/users/profile', { name: 'Free Client', role: 'admin', subscriptionTier: 'personal_training', status: 'active' })
const me = await free.req('GET', '/auth/me')
check('N19', 'profile update cannot set role/plan', me.json?.user?.role === 'user' && me.json?.user?.subscriptionTier === 'free', `${me.json?.user?.role}/${me.json?.user?.subscriptionTier}`)

// #13 / N2 / N5 manager least privilege and hash leaks
r = await manager.req('GET', '/admin/users?role=admin')
check('N2', 'manager listing admins', r.status === 200 ? (r.json.data || []).length === 0 : r.status === 403, `${r.status} n=${r.json?.data?.length}`)
r = await admin.req('GET', '/admin/users?limit=100')
check('N5', 'no password/otp/reset fields in user lists', !/"password":|"otp":|resetPasswordToken/.test(r.text), r.status)
r = await manager.req('GET', '/managers')
check('#13', 'manager listing other managers', r.status === 403, r.status)
r = await manager.req('GET', '/payment/admin/subscriptions')
check('#13', 'manager reading revenue/subscriptions', r.status === 403, r.status)

// #20 re-auth before destructive admin actions
r = await admin.req('PUT', `/admin/users/${free.user._id}/suspend`, { reason: 'test' })
check('#20', 'suspend a user without re-auth', r.status === 401 && r.json?.code === 'REAUTH_REQUIRED', `${r.status} ${r.json?.code}`)
r = await admin.req('DELETE', `/admin/users/${admin.user._id}`)
check('#7', 'admin deleting own account', [400, 401, 403].includes(r.status), r.status)

// Role matrix
r = await free.req('GET', '/admin/users'); check('role', 'client on admin API', r.status === 403, r.status)
r = await trainer.req('GET', '/managers/dashboard'); check('role', 'trainer on manager API', r.status === 403, r.status)
r = await anon.req('GET', '/trainers/clients'); check('role', 'anonymous on trainer API', r.status === 401, r.status)

// #3 pending coach
r = await pending.req('GET', '/trainers/clients'); check('#3', 'pending coach reading clients', r.status === 403, r.status)
r = await pending.req('POST', '/schedule/slots', { date: '2027-01-05', workStart: 9, workEnd: 10, capacity: 1 })
check('#3', 'pending coach creating slots', r.status === 403, r.status)

// #6 plans only for own clients
r = await wellnessCoach.req('POST', '/workouts/plan', { clientId: pt.user._id, title: 'Hijack', startDate: '2027-01-01', type: 'workout', workouts: [] })
check('#6', 'coach creating a plan for another coach\'s client', [403, 400].includes(r.status), r.status)
r = await wellnessCoach.req('GET', `/workouts/plan/${pt.user._id}`)
check('#6', 'coach reading another coach\'s client plan', [403, 404].includes(r.status), r.status)
r = await wellnessCoach.req('GET', `/progress/client/${pt.user._id}`)
check('#6', 'coach reading another coach\'s client progress', [403, 404].includes(r.status), r.status)

// #8 public trainer profile
const list = await anon.req('GET', '/trainers?limit=5')
const tid = list.json?.data?.[0]?._id
r = await anon.req('GET', `/trainers/${tid}`)
check('#8', 'public trainer profile hides private fields', r.status === 200 && !/bankDetails|accountNumber|"email"|certificates|"password"/.test(r.text), r.status)

// #9 chat
r = await free.req('GET', `/chat/history/${trainer.user._id}`)
check('#9', 'unrelated client reading a coach chat', [402, 403].includes(r.status), r.status)
r = await free.req('POST', '/chat/send', { receiverId: trainer.user._id, text: 'spam' })
check('#9', 'unrelated client messaging a coach', [402, 403].includes(r.status), r.status)

// #10 reviews
r = await free.req('POST', `/trainers/${tid}/review`, { rating: 5, comment: 'great' })
check('#10', 'review without a coaching relationship', [403, 400].includes(r.status), r.status)
r = await pt.req('POST', `/trainers/${tid}/review`, { rating: 50, comment: 'x' })
check('#10', 'rating outside 1–5', r.status === 400, r.status)

// #12 paid features
r = await free.req('POST', '/food-ai/analyze-image', { image: 'data:image/png;base64,iVBORw0KGgo=' })
check('#12', 'free client using Food AI', r.status === 402, r.status)
r = await free.req('POST', '/ai/chat', { message: 'hi' })
check('#12', 'free client using AI assistant', r.status === 402, r.status)
r = await free.req('POST', '/schedule/bookings', { slotId: '0123456789abcdef01234567' })
check('#12', 'free client booking a live session', [402, 403, 404].includes(r.status), r.status)

// #15 client-set price
r = await free.req('POST', '/payment/create-order', { trainerId: tid, plan: 'personal_training', amount: 1 })
check('#15', 'client-set order amount ignored/refused', r.status === 400 || (r.json?.amount ?? r.json?.order?.amount ?? 0) > 100, `${r.status} amount=${r.json?.amount ?? r.json?.order?.amount}`)

// #21 upload content checks
r = await pt.req('POST', '/food-ai/analyze-image', { image: 'data:image/png;base64,' + Buffer.from('<?php echo 1; ?>').toString('base64') })
check('#21', 'non-image disguised as PNG', r.status === 400, r.status)
const fd = new FormData(); fd.append('avatar', new Blob(['MZ fake exe'], { type: 'image/png' }), 'a.png')
const up = await fetch(API + '/users/avatar', { method: 'POST', headers: { cookie: pt.cookie, 'x-requested-with': 'fetch' }, body: fd })
check('#21', 'executable uploaded as avatar', up.status === 400, up.status)
r = await pt.req('PUT', '/users/profile', { bio: 'x'.repeat(200000) })
check('#21', 'oversized JSON body', [400, 413].includes(r.status), r.status)

// #22 regex
r = await pt.req('POST', '/progress/exercises/custom', { name: '(a+)+$', muscleGroup: 'Chest', equipment: 'None' })
check('#22', 'regex metacharacters in custom exercise', r.status < 500, r.status)

// #16 payouts
r = await trainer.req('POST', '/payouts/request', { amount: 99999999 })
check('#16', 'payout above balance', [400, 409, 422].includes(r.status), r.status)

// #24 / #25
r = await anon.req('GET', '/health')
check('#25', 'health reveals nothing extra', r.status === 200 && Object.keys(r.json || {}).join() === 'status', Object.keys(r.json || {}).join())
r = await anon.req('GET', '/trainers/not-an-id')
check('#24', 'bad id gives a clean error', [400, 404].includes(r.status) && !/stack|CastError|at /.test(r.text), r.status)

// #4 sockets
const sock = (cookie) => new Promise((resolve) => {
  const s = io(API_ORIGIN, { transports: ['websocket'], extraHeaders: cookie ? { cookie, origin: ORIGIN } : { origin: ORIGIN }, reconnection: false, timeout: 4000 })
  s.on('connect', () => resolve({ s, ok: true }))
  s.on('connect_error', (e) => resolve({ s, ok: false, err: e.message }))
})
let t = await sock('')
check('#4', 'socket without a session', !t.ok, t.err || 'connected'); t.s.close()
t = await sock(free.cookie)
if (t.ok) {
  const got = await new Promise((resolve) => {
    t.s.timeout(3000).emit('join_video_room', { slotId: '0123456789abcdef01234567' }, (err, res) => resolve(err ? 'timeout' : res))
    t.s.once('video_error', (e) => resolve(e)); t.s.once('error', (e) => resolve(e))
  })
  check('#4', 'joining a video room without a booking', !got || got === 'timeout' || got.ok === false || got.error || got.message, JSON.stringify(got).slice(0, 80))
  const before = (await trainer.req('GET', `/chat/history/${free.user._id}`)).json
  t.s.emit('send_message', { receiverId: trainer.user._id, text: 'forged over socket' })
  t.s.emit('send_message', null); t.s.emit('send_message', { receiverId: { $ne: null } })
  await new Promise(r => setTimeout(r, 1200))
  const after = await trainer.req('GET', `/chat/history/${free.user._id}`)
  check('#4', 'unrelated client messaging over socket', !/forged over socket/.test(after.text), `${after.status}`)
  void before
  t.s.close()
} else check('#4', 'client socket connects', false, t.err)
r = await anon.req('GET', '/health')
check('N3', 'API still up after malformed socket payloads', r.status === 200, r.status)

let pass = 0
for (const x of results) { if (x.ok) pass++; console.log(`${x.ok ? 'PASS' : 'FAIL'}  ${x.id.padEnd(6)} ${x.name}  (${x.detail})`) }
console.log(`\n${pass}/${results.length} attacks refused`)

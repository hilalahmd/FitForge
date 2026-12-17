import { describe, it, expect, afterAll } from 'vitest'
import { agent, makeUser, PASSWORD } from './helpers.js'

// Rate limiting is off for the other suites (tests/setup.js); this file turns it on.
// The limiter's skip() reads the env per request, and each test file gets fresh modules.
process.env.DISABLE_RATE_LIMIT = 'false'
afterAll(() => { process.env.DISABLE_RATE_LIMIT = 'true' })

describe('sign-in rate limit', () => {
  it('does not count successful sign-ins (many people behind one IP)', async () => {
    const users = await Promise.all(Array.from({ length: 25 }, () => makeUser()))
    for (const u of users) {
      await agent().post('/api/auth/login').send({ email: u.email, password: PASSWORD }).expect(200)
    }
  })

  it('blocks the network after 20 failed attempts in 15 minutes', async () => {
    const statuses = []
    for (let i = 0; i < 21; i++) {
      const res = await agent().post('/api/auth/login').send({ email: `nobody${i}@test.dev`, password: 'WrongPass1' })
      statuses.push(res.status)
    }
    expect(statuses.slice(0, 20).every((s) => s === 401)).toBe(true)
    expect(statuses[20]).toBe(429)
  })
})

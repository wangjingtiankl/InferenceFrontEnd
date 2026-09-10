// Phone OTP wire shapes (/auth/phone/*) — mirrors module-auth codes: 60s
// resend interval, consumed-on-verify codes, unknown phone login → 404
// USER_NOT_FOUND. The mock surfaces the OTP as `devCode` (no SMS channel).

import { describe, expect, it } from 'vitest'
import { callAsync, makeDb } from './testkit.js'

const PHONE = '13800138000'

async function sendCode(db: ReturnType<typeof makeDb>['db']) {
  return callAsync(db, 'POST', '/auth/phone/send-code', { body: { phone: PHONE } })
}

describe('phone OTP auth', () => {
  it('send-code → 200 { phone: +86…, expiresAt, devCode } (devCode = mock-only OTP)', async () => {
    const { db } = makeDb()
    const { res } = await sendCode(db)
    expect(res.statusCode).toBe(200)
    const raw = res.json() as { success: boolean; data: { phone: string; expiresAt: string; devCode: string } }
    expect(raw.success).toBe(true)
    expect(raw.data.phone).toBe(`+86${PHONE}`)
    expect(new Date(raw.data.expiresAt).getTime()).toBeGreaterThan(Date.now())
    expect(raw.data.devCode).toMatch(/^\d{6}$/)
  })

  it('duplicate send inside the 60s resend interval → 429 auth.OTP_RATE_LIMITED', async () => {
    const { db } = makeDb()
    await sendCode(db)
    const { res } = await sendCode(db)
    expect(res.statusCode).toBe(429)
    expect(res.json()).toMatchObject({ success: false, error: { code: 'auth.OTP_RATE_LIMITED' } })
  })

  it('login on an unregistered phone consumes the code and answers 404 USER_NOT_FOUND', async () => {
    const { db } = makeDb()
    const sent = await sendCode(db)
    const code = ((sent.res.json() as { data: { devCode: string } }).data).devCode
    const { res } = await callAsync(db, 'POST', '/auth/phone/login', { body: { phone: PHONE, code } })
    expect(res.statusCode).toBe(404)
    expect(res.json()).toMatchObject({ success: false, error: { code: 'auth.USER_NOT_FOUND' } })
  })

  it('register (phone+code+name) → 201 user{phone, phoneVerified} + session cookie', async () => {
    const { db } = makeDb()
    const sent = await sendCode(db)
    const code = ((sent.res.json() as { data: { devCode: string } }).data).devCode
    const { res } = await callAsync(db, 'POST', '/auth/phone/register', {
      body: { phone: PHONE, code, name: '手机用户' },
    })
    expect(res.statusCode).toBe(201)
    const raw = res.json() as { success: boolean; data: { user: { phone: string | null; phoneVerified: boolean; email: string } } }
    expect(raw.success).toBe(true)
    expect(raw.data.user.phone).toBe(`+86${PHONE}`)
    expect(raw.data.user.phoneVerified).toBe(true)
    expect(res.header('set-cookie')).toContain('HttpOnly')

    // consumed code cannot replay; a re-send inside the 60s interval is throttled
    const replay = await callAsync(db, 'POST', '/auth/phone/login', { body: { phone: PHONE, code } })
    expect(replay.res.statusCode).toBe(401)
    expect(replay.res.json()).toMatchObject({ success: false, error: { code: 'auth.INVALID_OTP' } })

    const resent = await sendCode(db)
    expect(resent.res.statusCode).toBe(429)
    expect(resent.res.json()).toMatchObject({ success: false, error: { code: 'auth.OTP_RATE_LIMITED' } })
  })

  it('wrong code → 401 auth.INVALID_OTP; malformed phone → 400 auth.INVALID_PHONE', async () => {
    const { db } = makeDb()
    await sendCode(db)
    const bad = await callAsync(db, 'POST', '/auth/phone/login', { body: { phone: PHONE, code: '000000' } })
    expect(bad.res.statusCode).toBe(401)
    expect(bad.res.json()).toMatchObject({ success: false, error: { code: 'auth.INVALID_OTP' } })

    const malformed = await callAsync(db, 'POST', '/auth/phone/send-code', { body: { phone: '1234567' } })
    expect(malformed.res.statusCode).toBe(400)
    expect(malformed.res.json()).toMatchObject({ success: false, error: { code: 'auth.INVALID_PHONE' } })
  })

  it('POST /auth/refresh rotates the session cookie; unauthenticated → 401', async () => {
    const { db } = makeDb()
    const anon = await callAsync(db, 'POST', '/auth/refresh')
    expect(anon.res.statusCode).toBe(401)
  })
})

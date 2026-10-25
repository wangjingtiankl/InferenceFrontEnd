// Gateway /v1/* tests — bearer auth, Appendix-C errors, cold-start 503 flow,
// rate-limit trigger, SSE framing, non-stream shapes.

import { describe, expect, it } from 'vitest'
import { tick } from './machines'
import { callAsync, makeDb, DEMO } from './testkit'

const KEY = `Bearer ${DEMO.apiKey}`

function sseData(chunks: string[]): string[] {
  const out: string[] = []
  for (const chunk of chunks) {
    for (const line of chunk.split('\n')) {
      if (line.startsWith('data: ')) out.push(line.slice(6))
    }
  }
  return out
}

describe('gateway auth & routing', () => {
  it('missing key → 401 api-keys.KEY_MISSING in the SaasKit envelope; bad key → 401 KEY_INVALID', async () => {
    const db = makeDb().db
    const noKey = await callAsync(db, 'POST', '/v1/chat/completions', { body: { model: 'qwen-test', messages: [{ role: 'user', content: 'hi' }] } })
    expect(noKey.res.statusCode).toBe(401)
    // requireApiKey throws into the framework onError — the 401 leaves in the
    // {success:false,error:{code}} envelope, NOT the Appendix-C gateway shape.
    const raw = noKey.res.json() as { success: boolean; error: { code: string } }
    expect(raw.success).toBe(false)
    expect(raw.error.code).toBe('api-keys.KEY_MISSING')

    const badKey = await callAsync(db, 'POST', '/v1/chat/completions', {
      auth: 'Bearer sk-not-a-real-key',
      body: { model: 'qwen-test', messages: [{ role: 'user', content: 'hi' }] },
    })
    expect(badKey.res.statusCode).toBe(401)
    expect((badKey.res.json() as { success: boolean; error: { code: string } }).error.code).toBe('api-keys.KEY_INVALID')
  })

  it('missing model → 400 MODEL_FIELD_MISSING; unknown deployment → 404', async () => {
    const db = makeDb().db
    const missing = await callAsync(db, 'POST', '/v1/chat/completions', { auth: KEY, body: { messages: [] } })
    expect(missing.res.statusCode).toBe(400)
    expect((missing.res.json() as { error: { code: string } }).error.code).toBe('api-gateway.MODEL_FIELD_MISSING')

    const unknown = await callAsync(db, 'POST', '/v1/chat/completions', { auth: KEY, body: { model: 'nope', messages: [] } })
    expect(unknown.res.statusCode).toBe(404)
    expect((unknown.res.json() as { error: { code: string; param: string } }).error.param).toBe('model')
  })

  it('a key from another org cannot invoke acme deployments (org-scoped 404)', async () => {
    const db = makeDb().db
    const reg = await callAsync(db, 'POST', '/auth/register', { body: { email: 'gw@example.com', password: 'Password1!', name: 'GW' } })
    const otherCookie = { session: /session=([^;]+)/.exec(reg.res.header('set-cookie') ?? '')?.[1] ?? '' }
    const { res: orgsRes } = await callAsync(db, 'GET', '/orgs', { cookie: otherCookie })
    const otherOrg = (orgsRes.json() as { data: { orgs: { id: string }[] } }).data.orgs[0]!.id
    const keyRes = await callAsync(db, 'POST', `/api-keys?orgId=${otherOrg}`, { cookie: otherCookie, body: { name: 'other-org-key' } })
    const otherKey = (keyRes.res.json() as { data: { key: string } }).data.key

    const { res } = await callAsync(db, 'POST', '/v1/chat/completions', {
      auth: `Bearer ${otherKey}`,
      body: { model: 'qwen-test', messages: [{ role: 'user', content: 'hi' }] }, // exists only in acme
    })
    expect(res.statusCode).toBe(404)
    expect((res.json() as { error: { code: string } }).error.code).toBe('api-gateway.DEPLOYMENT_NOT_FOUND')
  })
  it('a key whose scopes do not admit an inference read → 403 permission_error (gh #106 scope gate)', async () => {
    const db = makeDb().db
    // The scope vocabulary is `inference:read` / `inference:*` / `**` — and an
    // EMPTY list means DENY-ALL (the backend's requireInferenceScope fails
    // closed). The mock used to resolve a key by value alone, so a scope that
    // prod would refuse worked here.
    const row = db.apiKeys.find((k) => k.key === DEMO.apiKey)!
    row.scopes = ['inference:write']
    const { res } = await callAsync(db, 'POST', '/v1/chat/completions', {
      auth: KEY,
      body: { model: 'qwen-test', messages: [{ role: 'user', content: 'hi' }] },
    })
    expect(res.statusCode).toBe(403)
    const err = (res.json() as { error: { type: string; code: string } }).error
    expect(err.type).toBe('permission_error')
    expect(err.code).toBe('auth.FORBIDDEN')
  })
})

describe('cold start & rate limit', () => {
  it('scaled_to_zero deployment → 503 COLD_START_IN_PROGRESS + Retry-After 5, then ready after tick', async () => {
    const db = makeDb().db
    const first = await callAsync(db, 'POST', '/v1/chat/completions', {
      auth: KEY,
      body: { model: 'llama-cold', messages: [{ role: 'user', content: 'wake up' }], stream: false },
    })
    expect(first.res.statusCode).toBe(503)
    const err = (first.res.json() as { error: { code: string; type: string; retry_after: number } }).error
    expect(err.code).toBe('api-gateway.COLD_START_IN_PROGRESS')
    expect(err.type).toBe('overloaded_error')
    expect(err.retry_after).toBe(5)
    expect(first.res.header('retry-after')).toBe('5')

    // deployment entered cold_starting; after Retry-After window it is ready
    tick(db, db.now() + 5000)
    const second = await callAsync(db, 'POST', '/v1/chat/completions', {
      auth: KEY,
      body: { model: 'llama-cold', messages: [{ role: 'user', content: 'wake up' }], stream: false },
    })
    expect(second.res.statusCode).toBe(200)
  })

  it('prompt containing /429 → 429 TOKEN_RATE_LIMITED + Retry-After 8', async () => {
    const db = makeDb().db
    const { res } = await callAsync(db, 'POST', '/v1/chat/completions', {
      auth: KEY,
      body: { model: 'qwen-test', messages: [{ role: 'user', content: 'hello /429' }], stream: false },
    })
    expect(res.statusCode).toBe(429)
    expect((res.json() as { error: { code: string } }).error.code).toBe('api-gateway.TOKEN_RATE_LIMITED')
    expect(res.header('retry-after')).toBe('8')
  })
})

describe('completions surface', () => {
  it('non-stream chat completion is OpenAI-shaped JSON with usage', async () => {
    const db = makeDb().db
    const { res } = await callAsync(db, 'POST', '/v1/chat/completions', {
      auth: KEY,
      body: { model: 'qwen-test', messages: [{ role: 'user', content: 'hello mock' }], stream: false },
    })
    expect(res.statusCode).toBe(200)
    expect(res.header('content-type')).toContain('application/json')
    const body = res.json() as { object: string; model: string; choices: { message: { role: string; content: string } }[]; usage: { total_tokens: number } }
    expect(body.object).toBe('chat.completion')
    expect(body.model).toBe('qwen-test')
    expect(body.choices[0]!.message.content).toContain('hello mock')
    expect(body.usage.total_tokens).toBeGreaterThan(0)
  })

  it('stream chat emits SSE frames: role → deltas → finish → usage → [DONE]', async () => {
    const db = makeDb().db
    const { res } = await callAsync(db, 'POST', '/v1/chat/completions', {
      auth: KEY,
      body: { model: 'qwen-test', messages: [{ role: 'user', content: 'stream please' }], stream: true },
    })
    expect(res.statusCode).toBe(200)
    expect(res.header('content-type')).toContain('text/event-stream')
    const frames = sseData(res.chunks)
    expect(frames[frames.length - 1]).toBe('[DONE]')
    const parsed = frames.slice(0, -1).map((f) => JSON.parse(f) as { object?: string; choices?: { delta?: { content?: string; role?: string }; finish_reason?: string | null }[]; usage?: { total_tokens: number } })
    expect(parsed[0]!.choices?.[0]?.delta?.role).toBe('assistant')
    const text = parsed.filter((p) => p.choices?.[0]?.delta?.content).map((p) => p.choices![0]!.delta!.content).join('')
    expect(text).toContain('stream please')
    expect(parsed[parsed.length - 2]!.choices?.[0]?.finish_reason).toBe('stop')
    expect(parsed[parsed.length - 1]!.usage?.total_tokens).toBeGreaterThan(0)
  })

  it('embeddings return a deterministic vector list', async () => {
    const db = makeDb().db
    const a = await callAsync(db, 'POST', '/v1/embeddings', { auth: KEY, body: { model: 'qwen-test', input: 'semantic search' } })
    const b = await callAsync(db, 'POST', '/v1/embeddings', { auth: KEY, body: { model: 'qwen-test', input: 'semantic search' } })
    expect(a.res.statusCode).toBe(200)
    const ja = a.res.json() as { object: string; data: { embedding: number[] }[] }
    const jb = b.res.json() as typeof ja
    expect(ja.object).toBe('list')
    expect(ja.data[0]!.embedding.length).toBe(64)
    expect(ja.data[0]!.embedding).toEqual(jb.data[0]!.embedding)
  })

  it('anthropic /v1/messages: non-stream is Anthropic-shaped; the stream leg forwards OpenAI chunks like the backend', async () => {
    const db = makeDb().db
    const nonStream = await callAsync(db, 'POST', '/v1/messages', {
      auth: KEY,
      body: { model: 'qwen-test', messages: [{ role: 'user', content: 'anthropic' }], stream: false },
    })
    const body = nonStream.res.json() as { type: string; role: string; content: { type: string; text: string }[]; stop_reason: string }
    expect(body.type).toBe('message')
    expect(body.stop_reason).toBe('end_turn')
    expect(body.content[0]!.text).toContain('anthropic')

    // Backend parity: the streaming leg pipes the runtime's OpenAI-compatible
    // chat.chunk frames verbatim (translateResponse only runs non-stream), so
    // no message_start/content_block_delta event names exist on the wire.
    const stream = await callAsync(db, 'POST', '/v1/messages', {
      auth: KEY,
      body: { model: 'qwen-test', messages: [{ role: 'user', content: 'anthropic stream' }], stream: true },
    })
    expect(stream.res.header('content-type')).toContain('text/event-stream')
    const joined = stream.res.chunks.join('')
    expect(joined).not.toContain('event: message_start')
    expect(joined).not.toContain('content_block_delta')
    const frames = sseData(stream.res.chunks)
    expect(frames[frames.length - 1]).toBe('[DONE]')
    const text = frames
      .slice(0, -1)
      .map((f) => JSON.parse(f) as { choices?: { delta?: { content?: string } }[] })
      .filter((p) => p.choices?.[0]?.delta?.content)
      .map((p) => p.choices![0]!.delta!.content)
      .join('')
    expect(text).toContain('anthropic stream')
  })

  it('inference bills into the hourly usage rollup Billing reads', async () => {
    const db = makeDb().db
    const before = db.usage.reduce((s, r) => s + r.qty, 0)
    await callAsync(db, 'POST', '/v1/chat/completions', {
      auth: KEY,
      body: { model: 'qwen-test', messages: [{ role: 'user', content: 'bill me' }], stream: false },
    })
    const after = db.usage.reduce((s, r) => s + r.qty, 0)
    expect(after).toBeGreaterThan(before)
  })
})

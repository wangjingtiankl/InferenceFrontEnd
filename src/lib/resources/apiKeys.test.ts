// gh #78 — the one-time secret dig. The console used to demand an `sk-` prefix,
// while the platform's own prefix is configuration (`@saaskit/module-api-keys`
// defaults it to `sk_`), so every real secret was dropped and the page still
// toasted success. The dig asserts no prefix; it only asks whether the response
// carries something the row does not already show.
import { describe, expect, it } from 'vitest'
import { apiKeysKeys, createdSecret } from './apiKeys'
import type { CreatedApiKey } from '@/types/api'

function created(overrides: Partial<CreatedApiKey> = {}): CreatedApiKey {
  return { key: 'sk_AbCdEfGhIjKlMnOpQrStUvWx', keyId: 'key_1', keyPrefix: 'sk_AbCd', ...overrides }
}

describe('createdSecret', () => {
  it('keeps a minted key of either prefix — the prefix is never the point', () => {
    expect(createdSecret(created())).toBe('sk_AbCdEfGhIjKlMnOpQrStUvWx')
    expect(createdSecret(created({ key: 'sk-AbCdEfGhIjKlMnOp', keyPrefix: 'sk-AbC' }))).toBe('sk-AbCdEfGhIjKlMnOp')
  })

  it('drops a response that carries only the public prefix — nothing usable arrived', () => {
    expect(createdSecret(created({ key: 'sk_AbCd', keyPrefix: 'sk_AbCd' }))).toBeNull()
    expect(createdSecret(created({ key: '' }))).toBeNull()
    expect(createdSecret(created({ key: undefined as unknown as string }))).toBeNull()
    expect(createdSecret(null)).toBeNull()
    expect(createdSecret(undefined)).toBeNull()
  })

  it('treats a missing keyPrefix as no prefix, not as a reason to drop the secret', () => {
    expect(createdSecret(created({ keyPrefix: undefined as unknown as string }))).toBe('sk_AbCdEfGhIjKlMnOpQrStUvWx')
  })
})

describe('apiKeysKeys', () => {
  it('puts orgId at index 1 of every tuple', () => {
    expect(apiKeysKeys.all('org-9')).toEqual(['api-keys', 'org-9'])
    expect(apiKeysKeys.list('org-9')).toEqual(['api-keys', 'org-9', 'list'])
    expect(apiKeysKeys.list(null)).toEqual(['api-keys', null, 'list'])
  })
})

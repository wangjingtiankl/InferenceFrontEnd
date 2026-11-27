// Resource module — API keys (/api-keys). React-free.
// Post-envelope wire shapes (@saaskit/module-api-keys): list → { keys } with
// keyPrefix rows; create → flat { key, keyId, keyPrefix } (plaintext read at
// the call site); revoke → { revoked }.
import { apiFetch } from '@/lib/api'
import type { ApiKey, CreatedApiKey } from '@/types/api'

// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
export const apiKeysKeys = {
  all: (orgId: string | null) => ['api-keys', orgId] as const,
  list: (orgId: string | null) => ['api-keys', orgId, 'list'] as const,
}

export async function fetchApiKeys(orgId: string): Promise<ApiKey[]> {
  return (await apiFetch<{ keys: ApiKey[] }>('/api-keys', { orgId })).keys
}

export function createApiKey(orgId: string, name: string): Promise<CreatedApiKey> {
  return apiFetch<CreatedApiKey>('/api-keys', {
    method: 'POST',
    orgId,
    body: JSON.stringify({ name }),
  })
}

/**
 * The create response's one-time plaintext, or `null` when it did not arrive.
 *
 * `key` is the ONLY place the secret exists — the row keeps a hash and a public
 * `keyPrefix`, so a value lost here is lost for good (gh #78: the console used
 * to demand an `sk-` prefix, while the platform's own prefix is configuration
 * (`@saaskit/module-api-keys` defaults it to `sk_`), so every real secret was
 * silently dropped and the page still toasted success). The dig therefore
 * asserts nothing about the prefix: it asks whether the response carries a
 * secret at all — something longer than the prefix the row already shows.
 */
export function createdSecret(data: CreatedApiKey | null | undefined): string | null {
  const key = data?.key
  if (typeof key !== 'string' || key.length === 0) return null
  const prefix = typeof data?.keyPrefix === 'string' ? data.keyPrefix : ''
  return key.length > prefix.length ? key : null
}

export function revokeApiKey(orgId: string, id: string): Promise<unknown> {
  return apiFetch(`/api-keys/${id}`, { method: 'DELETE', orgId })
}

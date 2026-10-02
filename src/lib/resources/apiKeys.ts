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

export function revokeApiKey(orgId: string, id: string): Promise<unknown> {
  return apiFetch(`/api-keys/${id}`, { method: 'DELETE', orgId })
}

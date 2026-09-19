// Resource module — API keys (/api-keys). React-free.
// Post-envelope wire shapes: list → { keys }; create → flat
// { key, keyId, keyPrefix, id, name, prefix, … } (plaintext read at the call
// site); revoke → { revoked, deleted }.
import { apiFetch } from '@/lib/api'
import type { ApiKey, CreatedApiKey } from '@/types/api'

export const apiKeysKeys = {
  list: ['api-keys'] as unknown[],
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

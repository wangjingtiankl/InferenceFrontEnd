// Resource module — API keys (/api-keys). React-free.
// Shapes: list → { keys }; create → flat { key, keyId, keyPrefix, id, name, prefix, … }
// ('key' is a STRING so the peeler's guarded 'key' singleton skips it — the flat object
// passes through, plaintext read at the call site); revoke → { revoked, deleted }.
import { apiFetch } from '@/lib/api'
import type { ApiKey, CreatedApiKey } from '@/types/api'

export const apiKeysKeys = {
  list: ['api-keys'] as unknown[],
}

export function fetchApiKeys(orgId: string): Promise<ApiKey[]> {
  return apiFetch<ApiKey[]>('/api-keys', { orgId })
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

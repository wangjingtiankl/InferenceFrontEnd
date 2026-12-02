import { apiFetch } from '@/lib/api'
import type { ApiKey, CreatedApiKey } from '@/types/api'

export type ApiKeyRevokeWire = {
  revoked: true
}

export type ApiKeyRotateWire = {
  key: string
  keyId: string
  keyPrefix: string
  oldKeyId: string
}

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

export function createdSecret(data: CreatedApiKey | null | undefined): string | null {
  const key = data?.key
  if (typeof key !== 'string' || key.length === 0) return null
  const prefix = typeof data?.keyPrefix === 'string' ? data.keyPrefix : ''
  return key.length > prefix.length ? key : null
}

export function revokeApiKey(orgId: string, id: string): Promise<ApiKeyRevokeWire> {
  return apiFetch<ApiKeyRevokeWire>(`/api-keys/${id}`, { method: 'DELETE', orgId })
}

export function rotateApiKey(orgId: string, id: string): Promise<ApiKeyRotateWire> {
  return apiFetch<ApiKeyRotateWire>(`/api-keys/${id}/rotate`, { method: 'POST', orgId })
}

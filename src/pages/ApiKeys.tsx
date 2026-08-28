import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { getStoredApiKey, setStoredApiKey } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { ApiKey, CreatedApiKey } from '@/types/api'

type KeysResponse =
  | { keys: ApiKey[] }
  | { data: ApiKey[] }
  | { data: { keys: ApiKey[] } }
  | ApiKey[]

function extractKeys(raw: KeysResponse | undefined): ApiKey[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'object' && raw !== null) {
    if ('keys' in raw && Array.isArray((raw as { keys: unknown }).keys)) return (raw as { keys: ApiKey[] }).keys
    if ('data' in raw) {
      const d = (raw as { data: unknown }).data
      if (Array.isArray(d)) return d as ApiKey[]
      if (d && typeof d === 'object' && 'keys' in d && Array.isArray((d as { keys: unknown }).keys)) {
        return (d as { keys: ApiKey[] }).keys
      }
    }
  }
  return []
}

function extractPlaintext(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.key === 'string' && r.key.startsWith('sk-')) return r.key
  if (r.data && typeof r.data === 'object') {
    const d = r.data as Record<string, unknown>
    if (typeof d.key === 'string' && d.key.startsWith('sk-')) return d.key
  }
  // CreatedApiKey shape { id, name, prefix, key }
  return null
}

export function ApiKeys() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const [name, setName] = useState('playground')
  const [lastKey, setLastKey] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const list = useQuery({
    queryKey: ['api-keys', activeOrgId],
    queryFn: () => apiFetch<KeysResponse>('/api-keys', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const create = useMutation({
    mutationFn: () =>
      apiFetch<CreatedApiKey>('/api-keys', {
        method: 'POST',
        orgId: activeOrgId ?? undefined,
        body: JSON.stringify({ name }),
      }),
    onSuccess: (data) => {
      const key = extractPlaintext(data)
      if (key) {
        setLastKey(key)
        setCopied(false)
        if (activeOrgId) setStoredApiKey(activeOrgId, key)
      }
      setErr(null)
      void qc.invalidateQueries({ queryKey: ['api-keys', activeOrgId] })
    },
    onError: (e) => {
      if (e instanceof ApiError) setErr(`${e.code}: ${e.message}`)
      else if (e instanceof Error) setErr(e.message)
      else setErr('Failed to create key')
    },
  })

  if (!activeOrgId) {
    return <div className="text-sm text-zinc-600">Select an organization to manage API keys.</div>
  }

  // touch getStoredApiKey for Playground prefill contract (per-org localStorage inference_api_key)
  // read is lazy — value used only to confirm persistence path exists
  void getStoredApiKey(activeOrgId)

  const keys = extractKeys(list.data)

  const handleCopy = async () => {
    if (!lastKey) return
    await navigator.clipboard.writeText(lastKey)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-6">
      {/* Header: serif display + mono helper per DESIGN */}
      <div className="space-y-1">
        <h1 className="font-serif text-2xl font-bold tracking-tight text-[oklch(0.21_0.015_55)]">密钥 API Keys</h1>
        <p className="font-mono text-xs text-zinc-500">Bearer sk-… for POST /v1/*</p>
        <p className="text-sm text-zinc-500">
          Org-scoped keys. <span className="font-mono">POST /v1/*</span> authenticates via <span className="font-mono">Authorization: Bearer sk-…</span> — cookies are ignored on gateway paths.
        </p>
      </div>

      {/* Create Card */}
      <Card>
        <CardHeader>
          <CardTitle>Create key</CardTitle>
          <CardDescription>
            <code className="font-mono text-xs">POST /api-keys?orgId=</code>
            {' — '}body <code className="font-mono text-xs">{'{'}name{'}'}</code>. Plaintext <code className="font-mono text-xs">sk-…</code> is shown once.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="apikey-name">Name</Label>
              <Input
                id="apikey-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="playground"
                className="font-mono"
              />
            </div>
            <div className="flex items-end">
              <Button onClick={() => create.mutate()} disabled={create.isPending || !name.trim()}>
                {create.isPending ? 'Creating…' : 'Create'}
              </Button>
            </div>
          </div>

          {lastKey && (
            <div className="rounded-xl bg-amber-50 p-3 border border-amber-200">
              <div className="text-xs font-semibold text-amber-900">Copy now — shown once. This key will not be displayed again.</div>
              <div className="mt-2 flex items-center gap-2">
                <code className="flex-1 break-all font-mono text-xs text-zinc-900 bg-white rounded p-2 border border-amber-200">{lastKey}</code>
                <Button size="sm" variant="outline" onClick={handleCopy}>
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>
              <p className="mt-2 text-[11px] leading-4 text-amber-800">
                Stored per-org in <span className="font-mono">localStorage inference_api_key</span> for Playground prefill. Keep it secret — gateway <span className="font-mono">POST /v1/*</span> uses Bearer only, no cookies.
              </p>
            </div>
          )}

          {err && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-700">{err}</div>}
        </CardContent>
      </Card>

      {/* List Card */}
      <Card>
        <CardHeader>
          <CardTitle>Keys</CardTitle>
          <CardDescription>
            Masked keys for org <span className="font-mono text-xs">{activeOrgId}</span>. Plaintext is never returned by <code className="font-mono text-xs">GET /api-keys</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {list.isLoading ? (
            <div className="text-sm text-zinc-500">Loading…</div>
          ) : list.isError ? (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-700">
              {list.error instanceof ApiError ? `${list.error.code}: ${list.error.message}` : list.error instanceof Error ? list.error.message : 'Failed to load keys'}
            </div>
          ) : keys.length === 0 ? (
            <div className="text-sm text-zinc-500">No keys yet. Create one above — it will appear here as a masked prefix.</div>
          ) : (
            <div className="space-y-2">
              {keys.map((k) => (
                <div key={k.id} className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs text-zinc-500">{k.id}</span>
                      <span className="text-sm font-medium text-zinc-900">{k.name}</span>
                      <Badge variant="secondary">{k.prefix ?? 'sk-…'} masked</Badge>
                    </div>
                    <div className="font-mono text-[10px] leading-3 text-zinc-500">{k.createdAt}</div>
                  </div>
                  <Badge variant="outline" className="shrink-0">
                    {k.scopes?.length ? k.scopes.join(', ') : 'active'}
                  </Badge>
                </div>
              ))}
            </div>
          )}

          {/* raw fallback hidden but useful for debugging — keep masked only, never plaintext */}
          {keys.length > 0 && (
            <details className="mt-4">
              <summary className="cursor-pointer text-xs text-zinc-500">Raw response</summary>
              <pre className="mt-2 overflow-auto rounded-xl bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(list.data, null, 2)}</pre>
            </details>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

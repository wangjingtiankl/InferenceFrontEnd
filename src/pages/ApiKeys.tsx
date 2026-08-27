import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { setStoredApiKey } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import type { CreatedApiKey } from '@/types/api'

export function ApiKeys() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const [name, setName] = useState('playground')
  const [lastKey, setLastKey] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const list = useQuery({
    queryKey: ['api-keys', activeOrgId],
    queryFn: () => apiFetch<{ keys: unknown[] } | unknown[]>('/api-keys', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const create = useMutation({
    mutationFn: () => apiFetch<CreatedApiKey | { key: string } | { data: CreatedApiKey }>('/api-keys', { method: 'POST', orgId: activeOrgId ?? undefined, body: JSON.stringify({ name, scopes: ['inference'] }) }),
    onSuccess: (data) => {
      const key = (data as CreatedApiKey)?.key ?? (data as { key: string })?.key ?? (data as { data: CreatedApiKey })?.data?.key
      if (key) {
        setLastKey(key)
        if (activeOrgId) setStoredApiKey(activeOrgId, key)
      }
      setErr(null)
      void qc.invalidateQueries({ queryKey: ['api-keys', activeOrgId] })
    },
    onError: (e) => setErr(e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Failed'),
  })

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>

  const keys: unknown[] = Array.isArray(list.data) ? list.data : (list.data as { keys: unknown[] })?.keys ?? []

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">API Keys</h1>
      <Card>
        <CardHeader><CardTitle>Create key</CardTitle><CardDescription><code>POST /api-keys?orgId= {'{'}name, scopes{'}'}</code> — plaintext <code>sk-…</code> shown once. Org-scoped; <code>POST /v1/*</code> uses <code>Authorization: Bearer sk-…</code> (cookie ignored).</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2"><div className="flex-1"><Label>Name</Label><Input value={name} onChange={e=>setName(e.target.value)} /></div><div className="flex items-end"><Button onClick={()=> create.mutate()} disabled={create.isPending || !name}>{create.isPending ? 'Creating…' : 'Create'}</Button></div></div>
          {lastKey && <div className="rounded bg-amber-50 p-3 text-sm break-all"><div className="font-medium">Copy now — shown once:</div><code className="font-mono text-xs">{lastKey}</code><Button size="sm" variant="outline" className="ml-2" onClick={()=> navigator.clipboard.writeText(lastKey)}>Copy</Button></div>}
          {err && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{err}</div>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Keys</CardTitle></CardHeader>
        <CardContent>
          {list.isLoading ? <div className="text-sm text-zinc-500">Loading…</div>
            : list.isError ? <div className="text-sm text-red-600">{list.error instanceof Error ? list.error.message : 'Failed'}</div>
            : keys.length===0 ? <div className="text-sm text-zinc-500">No keys. Create one above.</div>
            : <pre className="overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(list.data, null, 2)}</pre>}
        </CardContent>
      </Card>
    </div>
  )
}

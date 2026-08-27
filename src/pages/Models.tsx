import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { sha256Hex } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input, Label, Textarea } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import type { Model, ModelVersion } from '@/types/api'

export function Models() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [err, setErr] = useState<string | null>(null)

  const list = useQuery({
    queryKey: ['models', activeOrgId],
    queryFn: () => apiFetch<{ models: Model[] }>('/models', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const create = useMutation({
    mutationFn: () => apiFetch<{ model: Model }>('/models', { method: 'POST', orgId: activeOrgId ?? undefined, body: JSON.stringify({ name, description: desc || undefined }) }),
    onSuccess: () => { setName(''); setDesc(''); setErr(null); void qc.invalidateQueries({ queryKey: ['models', activeOrgId] }) },
    onError: (e) => setErr(e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Failed'),
  })

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select an org first.</div>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold">Models</h1><Badge variant="outline">{list.data?.models.length ?? 0} models</Badge></div>

      <Card>
        <CardHeader><CardTitle>Create model</CardTitle><CardDescription><code>POST /models?orgId=</code> — container for versions (lineage <code>upload|fine_tune|quantize</code>).</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={e=>{e.preventDefault(); create.mutate()}} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-2"><Label>Name</Label><Input value={name} onChange={e=>setName(e.target.value)} placeholder="qwen-2.5-7b" required maxLength={200} /></div>
            <div className="flex-1 space-y-2"><Label>Description</Label><Input value={desc} onChange={e=>setDesc(e.target.value)} placeholder="Optional" /></div>
            <Button type="submit" disabled={create.isPending || !name.trim()}>{create.isPending ? 'Creating…' : 'Create'}</Button>
          </form>
          {err && <div className="mt-3 rounded bg-red-50 p-3 text-sm text-red-700">{err}</div>}
          {create.isError && !err && <div className="mt-3 text-sm text-red-600">Failed to create.</div>}
        </CardContent>
      </Card>

      {list.isLoading ? <div className="text-sm text-zinc-500">Loading…</div>
        : list.isError ? <div className="rounded bg-red-50 p-3 text-sm text-red-700">{list.error instanceof Error ? list.error.message : 'Failed to load'}</div>
        : <div className="grid gap-4 md:grid-cols-2">
          {list.data?.models.map(m=> <ModelCard key={m.id} model={m} />)}
          {list.data?.models.length===0 && <Card><CardContent className="p-6 text-sm text-zinc-500">No models yet. Create one, then upload weights (3-step presigned).</CardContent></Card>}
        </div>}
    </div>
  )
}

function ModelCard({ model }: { model: Model }) {
  const { activeOrgId } = useOrg()
  const versions = useQuery({
    queryKey: ['versions', model.id, activeOrgId],
    queryFn: async () => {
      // No list-versions endpoint — we fetch per-model via known versions? Instead we probe via model detail + manifest? Use deployments link.
      // Fallback: try GET /models/:id?orgId= to show versions count via query? Contract has no list versions — we show link to detail.
      return apiFetch<{ model: Model & { versions?: ModelVersion[] } }>(`/models/${model.id}`, { orgId: activeOrgId ?? undefined })
    },
    enabled: false,
  })

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">{model.name} <Badge variant={stateBadge(model.lifecycleState) as never}>{model.lifecycleState}</Badge></CardTitle>
            <CardDescription className="font-mono text-xs mt-1">{model.id}</CardDescription>
          </div>
          <Link to={`/models/${model.id}`}><Button size="sm" variant="outline">Open</Button></Link>
        </div>
      </CardHeader>
      <CardContent className="text-sm space-y-2">
        {model.description && <div className="text-zinc-600">{model.description}</div>}
        <div className="flex gap-2 text-xs text-zinc-500"><span>Created {new Date(model.createdAt).toLocaleString()}</span><span>·</span><span>defaultVersion {model.defaultVersionId ? model.defaultVersionId.slice(0,8) : '—'}</span></div>
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={()=>void versions.refetch()}>Refresh</Button>
          <span className="text-xs text-zinc-400 self-center">Use “Open” for upload + versions + detection.</span>
        </div>
      </CardContent>
    </Card>
  )
}

// Inline upload helper exported for detail page
export async function uploadBlobFlow(file: File, orgId: string): Promise<{ blobKey: string; sha256: string }> {
  const sha256 = await sha256Hex(file)
  const init = await apiFetch<{ uploadUrl: string; blobKey: string }>('/artifacts/blobs/init-upload', {
    method: 'POST', orgId, body: JSON.stringify({ sha256, sizeBytes: file.size, contentType: file.type || 'application/octet-stream' })
  })
  const put = await fetch(init.uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type || 'application/octet-stream' } })
  if (!put.ok) throw new Error(`PUT failed ${put.status}: ${await put.text().catch(()=>put.statusText)}`)
  await apiFetch('/artifacts/blobs/complete', { method: 'POST', orgId, body: JSON.stringify({ sha256, originalPath: file.name }) })
  return { blobKey: init.blobKey, sha256 }
}

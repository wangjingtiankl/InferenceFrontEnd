import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { sha256Hex } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import type { Model } from '@/types/api'

// Strict types derived from openapi - handle both response shapes {models}|{data}|{data:{models}}
type ModelsListResponse =
  | { models: Model[] }
  | { data: Model[] }
  | { data: { models: Model[] } }
  | Model[]

function extractModels(raw: ModelsListResponse | undefined): Model[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'object' && raw !== null && 'models' in raw) {
    const v = raw.models
    if (Array.isArray(v)) return v
  }
  if (typeof raw === 'object' && raw !== null && 'data' in raw) {
    const d = raw.data
    if (Array.isArray(d)) return d
    if (d && typeof d === 'object' && 'models' in d) {
      const nested = d.models
      if (Array.isArray(nested)) return nested
    }
  }
  return []
}

export function Models() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [err, setErr] = useState<string | null>(null)

  const list = useQuery({
    queryKey: ['models', activeOrgId],
    queryFn: async (): Promise<Model[]> => {
      const raw = await apiFetch<ModelsListResponse>('/models', {
        orgId: activeOrgId ?? undefined,
      })
      return extractModels(raw)
    },
    enabled: !!activeOrgId,
  })

  const create = useMutation({
    mutationFn: async () => {
      const payload: { name: string; description?: string } = { name: name.trim() }
      const trimmedDesc = desc.trim()
      if (trimmedDesc) payload.description = trimmedDesc
      return apiFetch<{ model: Model } | { data: Model } | { data: { model: Model } }>('/models', {
        method: 'POST',
        orgId: activeOrgId ?? undefined,
        body: JSON.stringify(payload),
      })
    },
    onSuccess: () => {
      setName('')
      setDesc('')
      setErr(null)
      void qc.invalidateQueries({ queryKey: ['models', activeOrgId] })
    },
    onError: (e: unknown) => {
      if (e instanceof ApiError) setErr(`${e.code}: ${e.message}`)
      else if (e instanceof Error) setErr(e.message)
      else setErr('Failed to create model')
    },
  })

  const models = extractModels(list.data as unknown as ModelsListResponse | undefined)
  const count = models.length

  if (!activeOrgId) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-[oklch(0.21_0.015_55)]">
            模型 Models
          </h1>
          <Badge variant="outline">0 models</Badge>
        </div>
        <Card className="border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] shadow-none">
          <CardContent className="p-8 text-center">
            <p className="font-serif text-sm font-medium text-[oklch(0.21_0.015_55)]">No organization selected</p>
            <p className="mt-1 font-mono text-xs text-[oklch(0.50_0.02_55)]">Select an org to list and create models — every request is scoped by ?orgId=</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header: serif Display '模型 Models' with count Badge outline */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-[oklch(0.21_0.015_55)] text-balance">
          模型 Models
        </h1>
        <Badge variant="outline" className="shrink-0 font-mono text-xs">
          {count} models
        </Badge>
      </div>

      {/* Card Create: rounded-2xl shadow paper-lift, mono hints, clay primary */}
      <Card>
        <CardHeader>
          <CardTitle>Create model</CardTitle>
          <CardDescription>
            <span className="font-mono text-xs">POST /models?orgId=</span>
            <span className="mx-1">—</span>container for versions · lineage <span className="font-mono text-xs">upload | fine_tune | quantize</span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!name.trim()) return
              create.mutate()
            }}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="model-name">Name</Label>
              <Input
                id="model-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="qwen-2.5-7b"
                required
                maxLength={200}
              />
              <span className="block font-mono text-xs leading-none text-[oklch(0.50_0.02_55)]">
                required · max 200 · name is mono · POST {'{'} orgId, name {'}'}
              </span>
            </div>
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="model-desc">Description</Label>
              <Input
                id="model-desc"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Optional — paper note for this container"
              />
              <span className="block font-mono text-xs leading-none text-[oklch(0.50_0.02_55)]">
                optional · muted 11px · stored as description
              </span>
            </div>
            <Button
              type="submit"
              disabled={create.isPending || !name.trim()}
              className="shrink-0 sm:mb-[18px]"
            >
              {create.isPending ? 'Creating…' : 'Create'}
            </Button>
          </form>
          {err && (
            <div className="mt-3 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{err}</div>
          )}
          {create.isError && !err && (
            <div className="mt-3 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">Failed to create model.</div>
          )}
        </CardContent>
      </Card>

      {/* List: Card with rows flex justify-between rounded border p-4 hover bg-paper-warm */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Models
            <span className="font-mono text-xs font-normal text-[oklch(0.50_0.02_55)]">?orgId={activeOrgId.slice(0, 8)}…</span>
          </CardTitle>
          <CardDescription>Org-scoped containers — lifecycleState via stateBadge, createdAt mono 10px, View opens /models/:id</CardDescription>
        </CardHeader>
        <CardContent>
          {list.isLoading ? (
            <div className="py-6 text-center text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
          ) : list.isError ? (
            <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {list.error instanceof Error ? list.error.message : 'Failed to load models'}
            </div>
          ) : models.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-6 text-center">
              <p className="font-serif text-sm font-medium text-[oklch(0.50_0.02_55)]">暂无模型 · No models yet</p>
              <Button
                variant="default"
                className="mt-3 h-9 rounded-xl bg-[oklch(0.58_0.14_35)]"
                onClick={() => {
                  const el = document.getElementById('model-name') as HTMLInputElement | null
                  el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                  // focus after scroll
                  window.setTimeout(() => el?.focus(), 250)
                }}
              >
                Create first model
              </Button>
              <p className="mx-auto mt-2 max-w-[60ch] font-mono text-xs leading-relaxed text-[oklch(0.50_0.02_55)]">
                presigned 3-step: sha256 → init → PUT → complete
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {models.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-4 rounded border border-[oklch(0.92_0.01_75)] p-4 transition-colors hover:bg-[oklch(0.98_0.012_75)]"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium text-sm text-[oklch(0.21_0.015_55)]">{m.name}</span>
                      <Badge variant={stateBadge(m.lifecycleState)}>{m.lifecycleState}</Badge>
                    </div>
                    <div className="truncate font-mono text-xs text-[oklch(0.50_0.02_55)]">{m.id}</div>
                    {m.description ? (
                      <div className="line-clamp-2 text-xs leading-4 text-[oklch(0.50_0.02_55)]">{m.description}</div>
                    ) : null}
                    <div className="font-mono text-xs leading-none text-[oklch(0.50_0.02_55)]">
                      {new Date(m.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <Link to={`/models/${m.id}`} className="shrink-0">
                    <Button variant="outline" size="sm">
                      View
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// Presigned upload helper — openapi never edited in place, uses sha256Hex(File) WebCrypto
export async function uploadBlobFlow(file: File, orgId: string): Promise<{ blobKey: string; sha256: string }> {
  const sha256 = await sha256Hex(file)
  const init = await apiFetch<{ uploadUrl: string; blobKey: string }>('/artifacts/blobs/init-upload', {
    method: 'POST',
    orgId,
    body: JSON.stringify({ sha256, sizeBytes: file.size, contentType: file.type || 'application/octet-stream' }),
  })
  const put = await fetch(init.uploadUrl, {
    method: 'PUT',
    body: file,
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
  })
  if (!put.ok) throw new Error(`PUT failed ${put.status}: ${await put.text().catch(() => put.statusText)}`)
  await apiFetch('/artifacts/blobs/complete', {
    method: 'POST',
    orgId,
    body: JSON.stringify({ sha256, originalPath: file.name }),
  })
  return { blobKey: init.blobKey, sha256 }
}

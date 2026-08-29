import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { sha256Hex } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { Copy } from 'lucide-react'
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

function formatDate(iso: string): { label: string; title: string } {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return { label: '—', title: iso }
  return {
    label: d.toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' }),
    title: iso,
  }
}

function extractCreateError(error: unknown): string | null {
  if (error instanceof ApiError) return `${error.code}: ${error.message}`
  if (error instanceof Error) return error.message
  if (error) return 'Failed to create model'
  return null
}

export function Models() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const handleCopy = (id: string) => {
    void navigator.clipboard.writeText(id)
    setCopiedId(id)
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500)
  }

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

  const createErrorFromMutation = create.isError ? extractCreateError(create.error) : null
  const errorMessage = err ?? createErrorFromMutation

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
            <p className="mt-1 text-xs text-[oklch(0.50_0.02_55)]">Select an organization to manage your models.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header: serif Display '模型 Models' with count Badge outline */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-[oklch(0.21_0.015_55)] text-balance">
            模型 Models
          </h1>
          <p className="mt-1 text-xs tracking-wide text-[oklch(0.50_0.02_55)]">Models <span aria-hidden="true">·</span> Model registry</p>
        </div>
        <Badge variant="outline" className="shrink-0 font-mono text-xs">
          {count} models
        </Badge>
      </div>

      {/* Card Create: rounded-2xl shadow paper-lift, mono hints, clay primary */}
      <Card>
        <CardHeader>
          <CardTitle>Create model</CardTitle>
          <CardDescription>
            Create a container for model versions. Supports training and optimization.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!name.trim()) return
              create.mutate()
            }}
            className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          >
            <div className="space-y-1.5">
              <Label htmlFor="model-name">Name</Label>
              <Input
                id="model-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="qwen-2.5-7b"
                required
                maxLength={200}
              />
              <span className="block text-xs leading-none text-[oklch(0.50_0.02_55)]">
                Required <span aria-hidden="true">·</span> Maximum 200 characters
              </span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="model-desc">Description</Label>
              <Input
                id="model-desc"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Optional description"
              />
              <span className="block text-xs leading-none text-[oklch(0.50_0.02_55)]">Optional</span>
            </div>
            <Button type="submit" disabled={create.isPending || !name.trim()} className="self-end h-9">
              {create.isPending ? 'Creating…' : 'Create'}
            </Button>
          </form>
          {errorMessage && (
            <div className="mt-3 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{errorMessage}</div>
          )}
        </CardContent>
      </Card>

      {/* List: Card with rows flex justify-between rounded border p-4 hover bg-paper-warm */}
      <Card>
        <CardHeader>
          <CardTitle>Your models</CardTitle>
          <CardDescription>Manage versions and deployments for each model.</CardDescription>
        </CardHeader>
        <CardContent>
          {list.isLoading ? (
            <div className="space-y-2" aria-busy="true" aria-label="Loading models">
              <div className="animate-pulse bg-[oklch(0.98_0.012_75)] h-[72px] rounded border border-[oklch(0.92_0.01_75)]" />
              <div className="animate-pulse bg-[oklch(0.98_0.012_75)] h-[72px] rounded border border-[oklch(0.92_0.01_75)]" />
              <div className="animate-pulse bg-[oklch(0.98_0.012_75)] h-[72px] rounded border border-[oklch(0.92_0.01_75)]" />
            </div>
          ) : list.isError ? (
            <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {list.error instanceof Error ? list.error.message : 'Failed to load models'}
            </div>
          ) : models.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-6 text-center">
              <p className="font-serif text-sm font-medium text-[oklch(0.50_0.02_55)]">暂无模型 <span aria-hidden="true">·</span> No models yet</p>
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
              <p className="mx-auto mt-2 max-w-[60ch] text-xs leading-relaxed text-[oklch(0.50_0.02_55)]">
                Upload your model weights to create your first version.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {models.map((m) => {
                const { label: dateLabel, title: dateTitle } = formatDate(m.createdAt)
                const isCopied = copiedId === m.id
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-4 rounded border border-[oklch(0.92_0.01_75)] p-4 transition-colors hover:bg-[oklch(0.98_0.012_75)]"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium text-sm text-[oklch(0.21_0.015_55)]">{m.name}</span>
                        <Badge variant={stateBadge(m.lifecycleState)}>{m.lifecycleState}</Badge>
                      </div>
                      <div className="flex items-center gap-1 font-mono text-xs text-[oklch(0.50_0.02_55)]">
                        <span className="truncate" title={m.id}>
                          {m.id}
                        </span>
                        <IconButton
                          aria-label="Copy ID"
                          onClick={() => handleCopy(m.id)}
                          className="ml-2 h-6 w-6 shrink-0 text-[oklch(0.50_0.02_55)] hover:bg-[oklch(0.98_0.012_75)] hover:text-[oklch(0.21_0.015_55)]"
                          title={m.id}
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        </IconButton>
                        {isCopied && <span className="text-xs text-[oklch(0.62_0.07_145)]">Copied</span>}
                      </div>
                      {m.description ? (
                        <div className="line-clamp-2 text-xs leading-4 text-[oklch(0.50_0.02_55)]">{m.description}</div>
                      ) : null}
                      <div className="font-mono text-xs leading-none text-[oklch(0.50_0.02_55)]" title={dateTitle}>
                        {dateLabel}
                      </div>
                    </div>
                    <Link
                      to={`/models/${m.id}`}
                      className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl border border-[oklch(0.92_0.01_75)] bg-white px-4 text-sm font-medium text-[oklch(0.21_0.015_55)] hover:bg-[oklch(0.98_0.012_75)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)]"
                    >
                      View
                    </Link>
                  </div>
                )
              })}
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

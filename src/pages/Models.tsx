import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { sha256Hex } from '@/lib/utils'
import { unwrapArray } from '@/lib/unwrap'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ListRow, ListSkeleton, ListEmpty, ListError } from '@/components/ui/list-row'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { useToast } from '@/components/ui/toast'
import type { Model } from '@/types/api'

function extractCreateError(error: unknown): string | null {
  if (error instanceof ApiError) return `${error.code}: ${error.message}`
  if (error instanceof Error) return error.message
  if (error) return 'Failed to create model'
  return null
}

export function Models() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [err, setErr] = useState<string | null>(null)

  const list = useQuery({
    queryKey: ['models', activeOrgId],
    queryFn: async (): Promise<Model[]> => {
      const raw = await apiFetch<unknown>('/models', {
        orgId: activeOrgId ?? undefined,
      })
      return unwrapArray<Model>(raw, ['models'])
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
      const createdName = name.trim()
      setName('')
      setDesc('')
      setErr(null)
      void qc.invalidateQueries({ queryKey: ['models', activeOrgId] })
      toast({ variant: 'success', title: 'Model created', description: createdName })
    },
    onError: (e: unknown) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Failed to create model'
      setErr(msg)
      toast({ variant: 'error', title: 'Create failed', description: msg })
    },
  })

  const createErrorFromMutation = create.isError ? extractCreateError(create.error) : null
  const errorMessage = err ?? createErrorFromMutation

  const models = unwrapArray<Model>(list.data as unknown, ['models'])
  const count = models.length

  if (!activeOrgId) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-ink">
            模型 Models
          </h1>
          <Badge variant="outline">0 models</Badge>
        </div>
        <Card className="border-dashed border-line-strong bg-surface-sunken shadow-none">
          <CardContent className="p-8 text-center">
            <p className="font-serif text-sm font-medium text-ink">No organization selected</p>
            <p className="mt-1 text-xs text-ink-muted">Select an organization to manage your models.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-ink text-balance">
            模型 Models
          </h1>
          <p className="mt-1 text-xs tracking-wide text-ink-muted">
            Models <span aria-hidden="true">·</span> Model registry
          </p>
        </div>
        <Badge variant="outline" className="shrink-0 font-mono text-xs">
          {count} models
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create model</CardTitle>
          <CardDescription>Create a container for model versions. Supports training and optimization.</CardDescription>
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
              <span className="block text-xs leading-none text-ink-muted">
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
              <span className="block text-xs leading-none text-ink-muted">Optional</span>
            </div>
            <Button type="submit" loading={create.isPending} disabled={!name.trim()} className="self-end h-9">
              Create
            </Button>
          </form>
          {errorMessage && (
            <div className="mt-3 rounded-row border border-destructive bg-surface p-3 text-sm text-ink">{errorMessage}</div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your models</CardTitle>
          <CardDescription>Manage versions and deployments for each model.</CardDescription>
        </CardHeader>
        <CardContent>
          {list.isLoading ? (
            <ListSkeleton count={3} />
          ) : list.isError ? (
            <ListError
              message={list.error instanceof Error ? list.error.message : 'Failed to load models'}
              onRetry={() => list.refetch()}
            />
          ) : models.length === 0 ? (
            <ListEmpty
              variant="empty"
              illustration="models"
              title="暂无模型 · No models yet"
              description="创建首个模型容器，随后上传权重与版本。首个版本校验为 available 后即可部署与训练。"
              action={
                <Button
                  type="button"
                  variant="default"
                  className="min-h-11 rounded-control px-5 text-sm font-medium"
                  onClick={() => {
                    const el = document.getElementById('model-name') as HTMLInputElement | null
                    el?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                    window.setTimeout(() => el?.focus(), 250)
                  }}
                >
                  创建首个模型 · Create first model
                </Button>
              }
            />
          ) : (
            <div className="space-y-2 motion-list">
              {models.map((m) => (
                <ListRow
                  key={m.id}
                  id={m.id}
                  title={m.name}
                  badgeLabel={m.lifecycleState}
                  createdAt={m.createdAt}
                  description={m.description ?? undefined}
                  href={`/models/${m.id}`}
                  ariaLabel={`${m.name} ${m.lifecycleState}`}
                />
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

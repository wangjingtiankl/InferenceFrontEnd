import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { sha256Hex } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Badge, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { BlueprintShell, BlueprintGrid, BlueprintGridCell } from '@/components/blueprint'
import { AnnouncementPill } from '@/components/blueprint/AnnouncementPill'
import { formatDate } from '@/lib/unwrap'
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
    queryFn: (): Promise<Model[]> => apiFetch<Model[]>('/models', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const create = useMutation({
    mutationFn: async () => {
      const payload: { name: string; description?: string } = { name: name.trim() }
      const trimmedDesc = desc.trim()
      if (trimmedDesc) payload.description = trimmedDesc
      return apiFetch<Model>('/models', {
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

  const models = list.data ?? []
  const count = models.length

  if (!activeOrgId) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-mono text-lg font-bold leading-none tracking-[-0.02em] text-[#FAFAFA]">
            模型 Models
          </h1>
          <Badge variant="outline" className="font-mono text-xs tabular-nums">
            0 models
          </Badge>
        </div>
        <BlueprintShell className="overflow-hidden">
          <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
            <BlueprintGridCell className="border border-dashed border-[#222225] bg-[#000] p-8 text-center">
              <p className="font-mono text-sm font-medium text-[#FAFAFA]">No organization selected</p>
              <p className="mt-1 font-mono text-xs tabular-nums text-[#A1A1AA]">Select an organization to manage your models. Every request is scoped by ?orgId.</p>
              <div className="mt-4 flex justify-center">
                <AnnouncementPill variant="outline" onClick={() => window.location.reload()}>
                  Refresh
                </AnnouncementPill>
              </div>
            </BlueprintGridCell>
          </BlueprintGrid>
        </BlueprintShell>
      </div>
    )
  }

  const detailHref = (id: string) => (activeOrgId ? `/models/${id}?orgId=${activeOrgId}` : `/models/${id}`)

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-mono text-lg font-bold leading-none tracking-[-0.02em] text-[#FAFAFA] text-balance">
            模型 Models
          </h1>
          <p className="mt-1 font-mono text-xs tabular-nums tracking-wide text-[#A1A1AA]">
            Models <span aria-hidden="true">·</span> Model registry <span aria-hidden="true">·</span> ?orgId={activeOrgId ?? '—'}
          </p>
        </div>
        <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
          {count} models
        </Badge>
      </div>

      <BlueprintShell className="overflow-hidden rounded-none sm:rounded-none">
        <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
          <BlueprintGridCell className="bg-[#111113] p-4">
            <div className="space-y-1">
              <h2 className="font-mono text-sm font-semibold tracking-tight text-[#FAFAFA]">Create model</h2>
              <p className="font-mono text-xs tabular-nums text-[#A1A1AA]">Create a container for model versions. Supports training and optimization.</p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!name.trim()) return
                create.mutate()
              }}
              className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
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
                  className="rounded-none"
                />
                <span className="block font-mono text-xs tabular-nums leading-none text-[#A1A1AA]">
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
                  className="rounded-none"
                />
                <span className="block font-mono text-xs tabular-nums leading-none text-[#A1A1AA]">Optional</span>
              </div>
              <Button type="submit" loading={create.isPending} disabled={!name.trim()} className="h-9 self-end rounded-full">
                Create
              </Button>
            </form>
            {errorMessage && (
              <div className="mt-3 rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">{errorMessage}</div>
            )}
          </BlueprintGridCell>

          <BlueprintGridCell className="bg-[#111113] p-0">
            <div className="flex items-center justify-between gap-2 border-b border-[#222225] bg-[#111113] px-4 py-3">
              <div>
                <h2 className="font-mono text-sm font-semibold tracking-tight text-[#FAFAFA]">Your models</h2>
                <p className="font-mono text-xs tabular-nums text-[#A1A1AA]">Manage versions and deployments for each model.</p>
              </div>
              <span className="hidden font-mono text-xs tabular-nums text-[#A1A1AA] sm:inline">{count} total</span>
            </div>

            {list.isLoading ? (
              <div className="space-y-0 divide-y divide-[#222225]">
                <div className="grid grid-cols-[1fr_1.2fr_0.8fr_1fr_auto] gap-px bg-[#222225]">
                  <div className="bg-[#111113] px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-[#A1A1AA]">ID</div>
                  <div className="bg-[#111113] px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-[#A1A1AA]">Name</div>
                  <div className="bg-[#111113] px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-[#A1A1AA]">State</div>
                  <div className="bg-[#111113] px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-[#A1A1AA]">Created</div>
                  <div className="bg-[#111113] px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-[#A1A1AA]">Action</div>
                </div>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex gap-3 px-4 py-3">
                    <div className="h-4 w-20 animate-pulse rounded-none bg-[#111113] motion-reduce:animate-none" />
                    <div className="h-4 w-32 animate-pulse rounded-none bg-[#111113] motion-reduce:animate-none" />
                    <div className="h-4 w-16 animate-pulse rounded-none bg-[#111113] motion-reduce:animate-none" />
                  </div>
                ))}
              </div>
            ) : list.isError ? (
              <div className="border border-dashed border-[#222225] bg-[#000] p-6 text-center">
                <p className="font-mono text-xs tabular-nums text-[#A1A1AA]">
                  {list.error instanceof Error ? list.error.message : 'Failed to load models'}
                </p>
                <div className="mt-3 flex justify-center gap-2">
                  <AnnouncementPill variant="outline" onClick={() => list.refetch()}>
                    Retry
                  </AnnouncementPill>
                  <Button variant="outline" size="sm" className="rounded-full" onClick={() => list.refetch()}>
                    Retry
                  </Button>
                </div>
              </div>
            ) : models.length === 0 ? (
              <div className="border border-dashed border-[#222225] bg-[#000] p-8 text-center">
                <p className="font-mono text-sm font-medium text-[#FAFAFA]">暂无模型 · No models yet</p>
                <p className="mx-auto mt-1 max-w-[48ch] font-mono text-xs tabular-nums leading-5 text-[#A1A1AA]">
                  创建首个模型容器，随后上传权重与版本。首个版本校验为 available 后即可部署与训练。
                </p>
                <div className="mt-4 flex justify-center">
                  <Button
                    type="button"
                    variant="default"
                    className="min-h-11 rounded-full px-5 text-sm font-medium"
                    onClick={() => {
                      const el = document.getElementById('model-name') as HTMLInputElement | null
                      el?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                      window.setTimeout(() => el?.focus(), 250)
                    }}
                  >
                    创建首个模型 · Create first model
                  </Button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-[720px] w-full text-left">
                  <caption className="sr-only">Models</caption>
                  <thead className="bg-[#111113]">
                    <tr className="border-b border-[#222225]">
                      <th scope="col" className="whitespace-nowrap bg-[#111113] px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-[#A1A1AA]">
                        ID
                      </th>
                      <th scope="col" className="whitespace-nowrap bg-[#111113] px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-[#A1A1AA]">
                        Name
                      </th>
                      <th scope="col" className="whitespace-nowrap bg-[#111113] px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-[#A1A1AA]">
                        State
                      </th>
                      <th scope="col" className="whitespace-nowrap bg-[#111113] px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-[#A1A1AA]">
                        Created
                      </th>
                      <th scope="col" className="whitespace-nowrap bg-[#111113] px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-[#A1A1AA]">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#222225] bg-[#111113]">
                    {models.map((m) => (
                      <tr
                        key={m.id}
                        className="bg-[#111113] transition-colors hover:bg-[#0a0a0a] motion-reduce:transition-none"
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs tabular-nums">
                          <CopyableId id={m.id} len={8} monoClassName="tabular-nums" />
                        </td>
                        <td className="max-w-[22ch] truncate px-3 py-2.5 text-sm font-medium text-[#FAFAFA]" title={m.name}>
                          {m.name || '—'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <Badge variant={stateBadge(m.lifecycleState) as never} className="font-mono text-xs tabular-nums">
                            {m.lifecycleState || '—'}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs tabular-nums text-[#A1A1AA]" title={m.createdAt ?? ''}>
                          {formatDate(m.createdAt) ?? '—'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <Link
                            to={detailHref(m.id)}
                            className="inline-flex min-h-8 items-center justify-center rounded-full border border-[#222225] bg-[#111113] px-3 py-1 font-mono text-xs tabular-nums font-medium text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
                          >
                            Open <span aria-hidden="true" className="ml-1">→</span>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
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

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
import { PageHeader } from '@/components/PageHeader'
import { AnnouncementPill } from '@/components/blueprint/AnnouncementPill'
import { formatDateLocale } from '@/lib/unwrap'
import { formatCount } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { useTranslation } from 'react-i18next'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { useToast } from '@/components/ui/toast'
import i18n from '@/i18n'
import type { TFunction } from 'i18next'
import type { Model } from '@/types/api'

function extractCreateError(error: unknown, t: TFunction): string | null {
  if (error instanceof ApiError) return `${error.code}: ${error.message}`
  if (error instanceof Error) return error.message
  if (error) return t('models.create.failed')
  return null
}

export function Models() {
  const { t } = useTranslation()
  const { locale } = useLocale()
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
      toast({ variant: 'success', title: t('models.create.successTitle'), description: createdName })
    },
    onError: (e: unknown) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : t('models.create.failed')
      setErr(msg)
      toast({ variant: 'error', title: t('models.create.failedTitle'), description: msg })
    },
  })

  const createErrorFromMutation = create.isError ? extractCreateError(create.error, t) : null
  const errorMessage = err ?? createErrorFromMutation

  const models = list.data ?? []
  const count = models.length

  if (!activeOrgId) {
    return (
      <div className="space-y-4">
        <PageHeader
          titleKey="models.title"
          actions={
            <Badge variant="outline" className="font-mono text-xs tabular-nums">
              {t('models.count', { count: formatCount(0, locale) })}
            </Badge>
          }
        />
        <BlueprintShell className="overflow-hidden">
          <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
            <BlueprintGridCell className="border border-dashed border-enterprise-border bg-enterprise-bg p-8 text-center">
              <p className="font-mono text-sm font-medium text-enterprise-text">{t('models.noOrg.title')}</p>
              <p className="mt-1 font-mono text-xs tabular-nums text-enterprise-muted">{t('models.noOrg.desc')}</p>
              <div className="mt-4 flex justify-center">
                <AnnouncementPill variant="outline" onClick={() => window.location.reload()}>
                  {t('common.refresh')}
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
      <PageHeader
        titleKey="models.title"
        description={t('models.registryDescription')}
        actions={
          <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
            {t('models.count', { count: formatCount(count, locale) })}
          </Badge>
        }
      />

      <BlueprintShell className="overflow-hidden rounded-none sm:rounded-none">
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="font-mono text-sm font-semibold tracking-tight text-enterprise-text">{t('models.create.title')}</h2>
              <p className="font-mono text-xs tabular-nums text-enterprise-muted">{t('models.create.desc')}</p>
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
                <Label htmlFor="model-name">{t('models.create.nameLabel')}</Label>
                <Input
                  id="model-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('models.create.namePlaceholder')}
                  required
                  maxLength={200}
                  className="rounded-none"
                />
                <span className="block font-mono text-xs tabular-nums leading-none text-enterprise-muted">
                  {t('models.create.nameHint')}
                </span>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="model-desc">{t('models.create.descLabel')}</Label>
                <Input
                  id="model-desc"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder={t('models.create.descPlaceholder')}
                  className="rounded-none"
                />
                <span className="block font-mono text-xs tabular-nums leading-none text-enterprise-muted">{t('models.create.optionalHint')}</span>
              </div>
              <Button type="submit" loading={create.isPending} disabled={!name.trim()} className="h-9 self-end rounded-full">
                {t('models.create.submit')}
              </Button>
            </form>
            {errorMessage && (
              <div className="mt-3 rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">{errorMessage}</div>
            )}
          </BlueprintGridCell>

          <BlueprintGridCell className="bg-enterprise-surface p-0">
            <div className="flex items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
              <div>
                <h2 className="font-mono text-sm font-semibold tracking-tight text-enterprise-text">{t('models.list.title')}</h2>
                <p className="font-mono text-xs tabular-nums text-enterprise-muted">{t('models.list.desc')}</p>
              </div>
              <span className="hidden font-mono text-xs tabular-nums text-enterprise-muted sm:inline">{t('models.list.total', { count: formatCount(count, locale) })}</span>
            </div>

            {list.isLoading ? (
              <div className="space-y-0 divide-y divide-enterprise-border">
                <div className="grid grid-cols-[1fr_1.2fr_0.8fr_1fr_auto] gap-px bg-enterprise-border">
                  <div className="bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-enterprise-muted">{t('models.table.id')}</div>
                  <div className="bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-enterprise-muted">{t('models.table.name')}</div>
                  <div className="bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-enterprise-muted">{t('models.table.state')}</div>
                  <div className="bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-enterprise-muted">{t('models.table.created')}</div>
                  <div className="bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-enterprise-muted">{t('models.table.action')}</div>
                </div>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex gap-3 px-4 py-3">
                    <div className="h-4 w-20 animate-pulse rounded-none bg-enterprise-surface motion-reduce:animate-none" />
                    <div className="h-4 w-32 animate-pulse rounded-none bg-enterprise-surface motion-reduce:animate-none" />
                    <div className="h-4 w-16 animate-pulse rounded-none bg-enterprise-surface motion-reduce:animate-none" />
                  </div>
                ))}
              </div>
            ) : list.isError ? (
              <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
                <p className="font-mono text-xs tabular-nums text-enterprise-muted">
                  {list.error instanceof Error ? list.error.message : t('models.loadFailed')}
                </p>
                <div className="mt-3 flex justify-center gap-2">
                  <AnnouncementPill variant="outline" onClick={() => list.refetch()}>
                    {t('common.retry')}
                  </AnnouncementPill>
                  <Button variant="outline" size="sm" className="rounded-full" onClick={() => list.refetch()}>
                    {t('common.retry')}
                  </Button>
                </div>
              </div>
            ) : models.length === 0 ? (
              <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-8 text-center">
                <p className="font-mono text-sm font-medium text-enterprise-text">{t('models.noModels')}</p>
                <p className="mx-auto mt-1 max-w-[48ch] font-mono text-xs tabular-nums leading-5 text-enterprise-muted">
                  {t('models.noModelsDesc')}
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
                    {t('models.createFirst')}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-[720px] w-full text-left">
                  <caption className="sr-only">{t('models.table.caption')}</caption>
                  <thead className="bg-enterprise-surface">
                    <tr className="border-b border-enterprise-border">
                      <th scope="col" className="whitespace-nowrap bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-enterprise-muted">
                        {t('models.table.id')}
                      </th>
                      <th scope="col" className="whitespace-nowrap bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-enterprise-muted">
                        {t('models.table.name')}
                      </th>
                      <th scope="col" className="whitespace-nowrap bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-enterprise-muted">
                        {t('models.table.state')}
                      </th>
                      <th scope="col" className="whitespace-nowrap bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-enterprise-muted">
                        {t('models.table.created')}
                      </th>
                      <th scope="col" className="whitespace-nowrap bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide text-enterprise-muted">
                        {t('models.table.action')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-enterprise-border bg-enterprise-surface">
                    {models.map((m) => (
                      <tr
                        key={m.id}
                        className="bg-enterprise-surface transition-colors hover:bg-enterprise-raised motion-reduce:transition-none"
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs tabular-nums">
                          <CopyableId id={m.id} len={8} monoClassName="tabular-nums" />
                        </td>
                        <td className="max-w-[22ch] truncate px-3 py-2.5 text-sm font-medium text-enterprise-text" title={m.name}>
                          {m.name || '—'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <Badge variant={stateBadge(m.lifecycleState) as never} className="font-mono text-xs tabular-nums">
                            {m.lifecycleState ? (t(`quantization.state.${m.lifecycleState}`, { defaultValue: m.lifecycleState }) as string) : '—'}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs tabular-nums text-enterprise-muted" title={m.createdAt ?? ''}>
                          {formatDateLocale(m.createdAt, locale)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <Link
                            to={detailHref(m.id)}
                            className="inline-flex min-h-8 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 py-1 font-mono text-xs tabular-nums font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                          >
                            {t('models.action.open')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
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
export async function uploadBlobFlow(file: File, orgId: string, locale?: string): Promise<{ blobKey: string; sha256: string }> {
  const effectiveLocale = locale ?? (i18n.language as string) ?? 'zh'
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
  if (!put.ok) {
    const message = await put.text().catch(() => put.statusText)
    const tr = (i18n.getFixedT(effectiveLocale as string) as unknown as (k: string, o?: Record<string, unknown>) => string) || ((k:string)=>k)
    throw new Error(tr('models.upload.putFailed', { status: put.status, message }))
  }
  await apiFetch('/artifacts/blobs/complete', {
    method: 'POST',
    orgId,
    body: JSON.stringify({ sha256, originalPath: file.name }),
  })
  return { blobKey: init.blobKey, sha256 }
}
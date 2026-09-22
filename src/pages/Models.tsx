import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { modelsKeys, fetchModels, createModel } from '@/lib/resources/models'
import { importFromHub } from '@/lib/resources/hubImport'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Badge, stateBadge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { CopyableId } from '@/components/CopyableId'
import { ChevronDown } from '@/components/ui/icon'
import { BlueprintShell, BlueprintGrid, BlueprintGridCell } from '@/components/blueprint'
import { PageHeader } from '@/components/PageHeader'
import { AnnouncementPill } from '@/components/blueprint/AnnouncementPill'
import { formatDateLocale } from '@/lib/unwrap'
import { formatCount } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { useTranslation } from 'react-i18next'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { useToast } from '@/components/ui/toast'
import type { HubImportResult } from '@/types/api'

export function Models() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [hubSource, setHubSource] = useState('')
  const [hubName, setHubName] = useState('')
  const [hubResult, setHubResult] = useState<HubImportResult | null>(null)
  const [hubErr, setHubErr] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)

  const list = useOrgQuery(modelsKeys.list, (orgId) => fetchModels(orgId))

  const create = useOrgMutation(
    (orgId) => {
      const payload: { name: string; description?: string } = { name: name.trim() }
      const trimmedDesc = desc.trim()
      if (trimmedDesc) payload.description = trimmedDesc
      return createModel(orgId, payload)
    },
    {
      onSuccess: () => {
        const createdName = name.trim()
        setName('')
        setDesc('')
        setErr(null)
        setFormOpen(false)
        void qc.invalidateQueries({ queryKey: modelsKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('models.create.successTitle'), description: createdName })
      },
      onError: (e: unknown) => {
        const msg = formatApiError(e, t('models.create.failed'))
        setErr(msg)
        toast({ variant: 'error', title: t('models.create.failedTitle'), description: msg })
      },
    },
  )

  const createErrorFromMutation = create.isError ? formatApiError(create.error, t('models.create.failed')) : null
  const errorMessage = err ?? createErrorFromMutation

  const hubImport = useOrgMutation(
    (orgId) => {
      const payload: { source: string; name?: string } = { source: hubSource.trim() }
      const trimmedName = hubName.trim()
      if (trimmedName) payload.name = trimmedName
      return importFromHub(orgId, payload)
    },
    {
      onSuccess: (data) => {
        setHubResult(data)
        setHubSource('')
        setHubName('')
        setHubErr(null)
        void qc.invalidateQueries({ queryKey: modelsKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('models.hubImport.successTitle'), description: data.model.name })
      },
      onError: (e: unknown) => {
        const msg = formatApiError(e, t('models.hubImport.failed'))
        setHubErr(msg)
        toast({ variant: 'error', title: t('models.hubImport.failedTitle'), description: msg })
      },
    },
  )

  const models = list.data ?? []
  const count = models.length

  // 列表为主任务：创建表单默认收起；空列表时自动展开给出明显入口
  useEffect(() => {
    if (list.isSuccess && count === 0) setFormOpen(true)
  }, [list.isSuccess, count])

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

  const detailHref = (id: string) => `/models/${id}`

  return (
    <div className="space-y-4">
      <PageHeader
        titleKey="models.title"
        description={t('models.registryDescription')}
        actions={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setFormOpen((v) => !v)}
            aria-expanded={formOpen}
            aria-controls="models-create-panel"
            className="shrink-0 gap-1.5"
          >
            {formOpen ? t('models.create.collapse') : t('models.createModel')}
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${formOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </Button>
        }
      />

      <BlueprintShell className="overflow-hidden rounded-none sm:rounded-none">
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          {formOpen ? (
            <div id="models-create-panel" className="contents">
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
              {/* 隐形占位使按钮与输入框顶/底对齐（label 16px + hint 12px） */}
              <div className="space-y-1.5">
                <span className="hidden h-4 sm:block" aria-hidden="true" />
                <Button type="submit" loading={create.isPending} disabled={!name.trim()} className="h-10 w-full rounded-full sm:w-auto">
                  {t('models.create.submit')}
                </Button>
                <span className="hidden h-3 sm:block" aria-hidden="true" />
              </div>
            </form>
            {errorMessage && (
              <div className="mt-3 rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">{errorMessage}</div>
            )}
          </BlueprintGridCell>

          <BlueprintGridCell className="bg-enterprise-bg px-4 py-2">
            <div className="flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-enterprise-border" />
              <span className="font-mono text-xs text-enterprise-muted">{t('models.create.orDivider')}</span>
              <span className="h-px flex-1 bg-enterprise-border" />
            </div>
          </BlueprintGridCell>

          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="font-mono text-sm font-semibold tracking-tight text-enterprise-text">{t('models.hubImport.title')}</h2>
              <p className="font-mono text-xs tabular-nums text-enterprise-muted">{t('models.hubImport.desc')}</p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!hubSource.trim()) return
                hubImport.mutate()
              }}
              className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
            >
              <div className="space-y-1.5">
                <Label htmlFor="hub-source">{t('models.hubImport.sourceLabel')}</Label>
                <Input
                  id="hub-source"
                  value={hubSource}
                  onChange={(e) => setHubSource(e.target.value)}
                  placeholder={t('models.hubImport.sourcePlaceholder')}
                  required
                  className="rounded-none"
                />
                <span className="block font-mono text-xs tabular-nums leading-none text-enterprise-muted">
                  {t('models.hubImport.sourceHint')}
                </span>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hub-name">{t('models.hubImport.nameLabel')}</Label>
                <Input
                  id="hub-name"
                  value={hubName}
                  onChange={(e) => setHubName(e.target.value)}
                  placeholder={t('models.hubImport.namePlaceholder')}
                  className="rounded-none"
                />
                <span className="block font-mono text-xs tabular-nums leading-none text-enterprise-muted">{t('models.create.optionalHint')}</span>
              </div>
              <div className="space-y-1.5">
                <span className="hidden h-4 sm:block" aria-hidden="true" />
                <Button type="submit" loading={hubImport.isPending} disabled={!hubSource.trim()} className="h-10 w-full rounded-full sm:w-auto">
                  {t('models.hubImport.submit')}
                </Button>
                <span className="hidden h-3 sm:block" aria-hidden="true" />
              </div>
            </form>
            {hubResult && (
              <div className="mt-3 space-y-1.5 rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-3 font-mono text-xs tabular-nums text-enterprise-text">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{hubResult.model.name || '—'}</span>
                  {hubResult.hubRef ? <CopyableId value={hubResult.hubRef} len={16} monoClassName="tabular-nums" /> : null}
                </div>
                <div className="text-enterprise-muted">
                  {t('models.hubImport.summaryStaged', { staged: formatCount(hubResult.stagedFiles, locale), hub: formatCount(hubResult.hubFiles, locale) })}
                </div>
                <div className="text-enterprise-muted">{t('models.hubImport.weightsHint')}</div>
                <Link
                  to={detailHref(hubResult.model.id)}
                  className="inline-flex min-h-8 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 py-1 font-mono text-xs tabular-nums font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                >
                  {t('models.hubImport.openModel')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                </Link>
              </div>
            )}
            {hubErr && (
              <p className="mt-3 font-mono text-xs text-enterprise-danger">{hubErr}</p>
            )}
          </BlueprintGridCell>
            </div>
          ) : null}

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
                    <Skeleton variant="shimmer" className="h-4 w-20" />
                    <Skeleton variant="shimmer" className="h-4 w-32" />
                    <Skeleton variant="shimmer" className="h-4 w-16" />
                  </div>
                ))}
              </div>
            ) : list.isError ? (
              <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
                <p className="font-mono text-xs tabular-nums text-enterprise-muted">
                  {list.error instanceof Error ? list.error.message : t('models.loadFailed')}
                </p>
                <div className="mt-3 flex justify-center gap-2">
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
                      setFormOpen(true)
                      window.setTimeout(() => {
                        const el = document.getElementById('model-name') as HTMLInputElement | null
                        el?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                        el?.focus()
                      }, 60)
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
                  <tbody className="motion-fade-list divide-y divide-enterprise-border bg-enterprise-surface">
                    {models.map((m) => (
                      <tr
                        key={m.id}
                        className="bg-enterprise-surface transition-colors hover:bg-enterprise-raised motion-reduce:transition-none"
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs tabular-nums">
                          <CopyableId id={m.id} len={8} monoClassName="tabular-nums" />
                        </td>
                        <td className="max-w-[22ch] px-3 py-2.5">
                          <Link
                            to={detailHref(m.id)}
                            title={m.name}
                            className="block truncate text-sm font-medium text-enterprise-text underline-offset-4 hover:text-enterprise-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                          >
                            {m.name || '—'}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <Badge variant={m.lifecycleState === 'active' ? 'success' : stateBadge(m.lifecycleState)} className="font-mono text-xs tabular-nums">
                            {m.lifecycleState ? (t(`quantization.state.${m.lifecycleState}`, { defaultValue: m.lifecycleState }) as string) : '—'}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs tabular-nums text-enterprise-muted" title={m.createdAt ?? ''}>
                          {formatDateLocale(m.createdAt, locale)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <Link
                            to={detailHref(m.id)}
                            className="inline-flex min-h-8 items-center justify-center whitespace-nowrap rounded-full border border-enterprise-border px-3 py-1 text-xs font-medium text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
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
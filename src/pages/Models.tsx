import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { modelsKeys, fetchModels, createModel } from '@/lib/resources/models'
import { importFromHub } from '@/lib/resources/hubImport'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { ChevronDown } from '@/components/ui/icon'
import { BlueprintShell, BlueprintGrid, BlueprintGridCell } from '@/components/blueprint'
import { PageHeader } from '@/components/PageHeader'
import { Table, type Column } from '@/components/ui/table'
import { ListSkeleton, ListError, EmptyState } from '@/components/ui/list-row'
import { formatDateLocale } from '@/lib/unwrap'
import { formatCount } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { useTranslation } from 'react-i18next'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { useToast } from '@/components/ui/toast'
import type { HubImportResult, Model } from '@/types/api'

// No-org CTA with zero orgs: create one inline — the header's creation
// control is hidden on mobile (hidden sm:flex), so the picker alone can't
// start setup there.
function OrgCreateAction() {
  const { t } = useTranslation()
  const { createOrg } = useOrg()
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  // Contract: showing the create surface notifies Layout's picker listener
  // (ships via PR #5); the inline form stays the standalone fallback.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('togence:open-org-picker'))
  }, [])
  return (
    <form
      className="flex w-full max-w-sm items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault()
        const trimmed = name.trim()
        if (!trimmed) return
        setCreating(true)
        try {
          await createOrg(trimmed)
        } catch (err) {
          toast({ variant: 'error', title: t('common.failed'), description: formatApiError(err, t('common.failed')) })
        } finally {
          setCreating(false)
        }
      }}
    >
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t('layout.newOrgPlaceholder')}
        aria-label={t('layout.newOrgNameAria')}
        autoFocus
        className="h-11 min-w-0 flex-1"
      />
      <Button
        type="submit"
        variant="outline"
        disabled={!name.trim() || creating}
        className="min-h-11 shrink-0 rounded-full px-5 text-sm font-medium"
      >
        {t('layout.create')}
      </Button>
    </form>
  )
}

export function Models() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId, orgs, loading: orgsLoading, error: orgsError, refresh: refreshOrgs, switchOrg } = useOrg()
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

  // Org list fetch failed with nothing usable cached — retry before any
  // org-scoped content; a stale-but-usable orgs list is not blocked.
  if (!activeOrgId || (orgsError && orgs.length === 0)) {
    return (
      <BlueprintShell>
        <div className="space-y-0">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
            <PageHeader
              titleKey="models.title"
              actions={
                <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
                  {t('models.count', { count: formatCount(0, locale) })}
                </Badge>
              }
            />
          </div>
          {orgsError ? (
            <ListError message={orgsError} onRetry={refreshOrgs} className="m-4" />
          ) : (
          <EmptyState
            illustration="models"
            title={t('models.noOrg.title')}
            description={t('models.noOrg.desc')}
            className="m-4"
            action={
              orgsLoading ? null : orgs.length === 0 ? (
                <OrgCreateAction />
              ) : (
                <Select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) switchOrg(e.target.value)
                  }}
                  aria-label={t('layout.selectOrg')}
                  className="h-11 w-full max-w-sm"
                >
                  <option value="" disabled>
                    {t('layout.selectOrgPlaceholder')}
                  </option>
                  {orgs.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </Select>
              )
            }
          />
          )}
        </div>
      </BlueprintShell>
    )
  }

  const detailHref = (id: string) => `/models/${id}`

  const modelColumns: Array<Column<Model>> = [
    {
      id: 'id',
      header: t('models.table.id'),
      cellClassName: 'whitespace-nowrap',
      cell: (m) => <CopyableId id={m.id} len={8} monoClassName="tabular-nums" />,
    },
    {
      id: 'name',
      header: t('models.table.name'),
      cellClassName: 'min-w-[10rem]',
      cell: (m) => (
        <Link
          to={detailHref(m.id)}
          title={m.name}
          className="block max-w-[22ch] truncate text-sm font-medium text-enterprise-text underline-offset-4 hover:text-enterprise-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
        >
          {m.name || '—'}
        </Link>
      ),
    },
    {
      id: 'state',
      header: t('models.table.state'),
      cellClassName: 'whitespace-nowrap',
      cell: (m) => (
        <Badge
          variant={m.lifecycleState === 'active' ? 'success' : stateBadge(m.lifecycleState)}
          className="font-mono text-xs tabular-nums"
          title={m.lifecycleState}
        >
          {m.lifecycleState === 'active' ? t('models.stateActive') : humanStateLabel(m.lifecycleState, { t }).label}
        </Badge>
      ),
    },
    {
      id: 'created',
      header: t('models.table.created'),
      cellClassName: 'whitespace-nowrap text-enterprise-muted',
      cell: (m) => <span title={m.createdAt ?? ''}>{formatDateLocale(m.createdAt, locale)}</span>,
    },
    {
      id: 'action',
      header: t('models.table.action'),
      cellClassName: 'whitespace-nowrap',
      cell: (m) => (
        <Link
          to={detailHref(m.id)}
          className="inline-flex min-h-8 items-center justify-center whitespace-nowrap rounded-full border border-enterprise-border px-3 py-1 text-xs font-medium text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
        >
          {t('models.action.open')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
        </Link>
      ),
    },
  ]

  return (
    <BlueprintShell>
      <div className="space-y-0">
        {/* header — title + count badge + create toggle */}
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="models.title"
            descriptionKey="models.registryDescription"
            actions={
              <>
                <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
                  {t('models.count', { count: formatCount(count, locale) })}
                </Badge>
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
              </>
            }
          />
        </div>

        {/* create / hub import — collapsible panel between header and list */}
        {formOpen ? (
          <BlueprintGrid id="models-create-panel" cols={1} className="gap-px bg-enterprise-border">
            <BlueprintGridCell className="bg-enterprise-surface p-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold tracking-tight text-enterprise-text">{t('models.create.title')}</h2>
                <p className="text-xs tabular-nums text-enterprise-muted">{t('models.create.desc')}</p>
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
                  <span className="block text-xs tabular-nums leading-none text-enterprise-muted">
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
                  <span className="block text-xs tabular-nums leading-none text-enterprise-muted">{t('models.create.optionalHint')}</span>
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
              {errorMessage && <ListError message={errorMessage} className="mt-3" />}
            </BlueprintGridCell>

            <BlueprintGridCell className="bg-enterprise-bg px-4 py-2">
              <div className="flex items-center gap-3" aria-hidden="true">
                <span className="h-px flex-1 bg-enterprise-border" />
                <span className="text-xs text-enterprise-muted">{t('models.create.orDivider')}</span>
                <span className="h-px flex-1 bg-enterprise-border" />
              </div>
            </BlueprintGridCell>

            <BlueprintGridCell className="bg-enterprise-surface p-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold tracking-tight text-enterprise-text">{t('models.hubImport.title')}</h2>
                <p className="text-xs tabular-nums text-enterprise-muted">{t('models.hubImport.desc')}</p>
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
                  <span className="block text-xs tabular-nums leading-none text-enterprise-muted">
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
                  <span className="block text-xs tabular-nums leading-none text-enterprise-muted">{t('models.create.optionalHint')}</span>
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
                <div className="mt-3 space-y-1.5 rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-3 text-xs tabular-nums text-enterprise-text">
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
                    className="inline-flex min-h-8 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 py-1 text-xs tabular-nums font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                  >
                    {t('models.hubImport.openModel')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                  </Link>
                </div>
              )}
              {hubErr && <ListError message={hubErr} className="mt-3" />}
            </BlueprintGridCell>
          </BlueprintGrid>
        ) : null}

        {/* list — section head + async states + table */}
        <div className="flex items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
          <h2 className="text-sm font-semibold text-enterprise-text">{t('models.list.title')}</h2>
          <span className="text-xs tabular-nums text-enterprise-muted">{t('models.list.total', { count: formatCount(count, locale) })}</span>
        </div>
        {list.isLoading ? (
          <ListSkeleton count={3} className="m-4" />
        ) : list.isError ? (
          <ListError message={formatApiError(list.error, t('models.loadFailed'))} onRetry={() => list.refetch()} className="m-4" />
        ) : models.length === 0 ? (
          <EmptyState
            illustration="models"
            title={t('models.noModels')}
            description={t('models.noModelsDesc')}
            className="m-4"
            action={
              <Button
                type="button"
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
            }
          />
        ) : (
          <Table<Model>
            caption={t('models.table.caption')}
            ariaLabel={t('models.table.caption')}
            columns={modelColumns}
            data={models}
            getRowId={(m) => m.id}
            emptyText={t('models.noModels')}
          />
        )}
      </div>
    </BlueprintShell>
  )
}

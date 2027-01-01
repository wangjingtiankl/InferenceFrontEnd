import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { explainError } from '@/lib/error-taxonomy'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { modelsKeys, fetchModels } from '@/lib/resources/models'
import { importFromHub, hubVariantChoices } from '@/lib/resources/hubImport'
import {
  curatedImportSource,
  dedicatedCatalogKeys,
  fetchDedicatedModels,
  type DedicatedCatalogEntry,
} from '@/lib/resources/dedicatedCatalog'
import { CuratedModels } from '@/pages/models/CuratedModels'
import { Button } from '@/components/ui/button'
import { Input, Label, Textarea } from '@/components/ui/input'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { DataToolbar } from '@/components/ui/data-toolbar'
import { ChevronDown } from 'lucide-react'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { PageHeader } from '@/components/PageHeader'
import { Table, type Column } from '@/components/ui/table'
import { ListSkeleton, ListError, EmptyState } from '@/components/ui/list-row'
import { formatDateLocale } from '@/lib/unwrap'
import { formatCount } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { useTranslation } from 'react-i18next'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { useOpenOn } from '@/lib/use-open-on'
import { useToast } from '@/components/ui/toast'
import type { HubImportResult, HubVariantSummary, Model } from '@/types/api'

const NO_MODELS: Model[] = []

const HUB_PRESETS = [
  'Qwen/Qwen2.5-7B-Instruct',
  'Qwen/Qwen2.5-14B-Instruct',
  'deepseek-ai/DeepSeek-R1-Distill-Qwen-7B',
] as const

export function Models() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const [searchParams, setSearchParams] = useSearchParams()
  const orgGuard = useOrgGuard({ titleKey: 'models.noOrg.title', descKey: 'models.noOrg.desc', illustration: 'models' })
  const qc = useQueryClient()
  const { toast } = useToast()
  const [hubSource, setHubSource] = useState('')
  const [hubName, setHubName] = useState('')
  const [hubTag, setHubTag] = useState('')
  const [hubIncludePaths, setHubIncludePaths] = useState('')
  const [hubAdvancedOpen, setHubAdvancedOpen] = useState(false)
  const [hubResult, setHubResult] = useState<HubImportResult | null>(null)
  const [hubErr, setHubErr] = useState<string | null>(null)
  const [variantChoices, setVariantChoices] = useState<HubVariantSummary[] | null>(null)
  const hubSourceRef = useRef('')
  const hubFlightSourceRef = useRef('')
  const onHubSourceChange = (value: string) => {
    setHubSource(value)
    hubSourceRef.current = value.trim()
    setVariantChoices(null)
    setHubIncludePaths('')
    setHubAdvancedOpen(false)
    setHubErr(null)
  }
  const hubFlightStale = () => hubFlightSourceRef.current !== hubSourceRef.current
  const [formOpen, setFormOpen] = useState(() => !!searchParams.get('new'))
  const [search, setSearch] = useState('')
  const [stateFilter, setStateFilter] = useState<'all' | 'active' | 'other'>('all')

  useEffect(() => {
    if (!searchParams.get('new')) return
    // oxlint-disable-next-line react/set-state-in-effect -- syncing URL query param
    setFormOpen(true)
    const next = new URLSearchParams(searchParams)
    next.delete('new')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const list = useOrgQuery(modelsKeys.list, (orgId) => fetchModels(orgId))

  const curated = useOrgQuery(dedicatedCatalogKeys.list, (orgId) => fetchDedicatedModels(orgId), {
    retry: false,
    staleTime: 60_000,
  })

  const prefillCurated = (entry: DedicatedCatalogEntry) => {
    const source = curatedImportSource(entry.modelKey)
    if (!source) return
    onHubSourceChange(source)
    setFormOpen(true)
    window.setTimeout(() => {
      const el = document.getElementById('hub-source') as HTMLInputElement | null
      el?.scrollIntoView?.({ behavior: motionSafeScrollBehavior(), block: 'center' })
      el?.focus()
    }, 60)
  }

  const hubImport = useOrgMutation<string[] | undefined, HubImportResult>(
    (orgId, includePathsOverride) => {
      const payload: { source: string; name?: string; tag?: string; includePaths?: string[] } = { source: hubSource.trim() }
      const trimmedName = hubName.trim()
      if (trimmedName) payload.name = trimmedName
      const trimmedTag = hubTag.trim()
      if (trimmedTag) payload.tag = trimmedTag
      const includePaths = includePathsOverride ?? hubIncludePaths.split('\n').map((p) => p.trim()).filter(Boolean)
      if (includePaths.length) payload.includePaths = includePaths
      hubFlightSourceRef.current = payload.source
      return importFromHub(orgId, payload)
    },
    {
      onSuccess: (data) => {
        void qc.invalidateQueries({ queryKey: modelsKeys.all(activeOrgId) })
        if (hubFlightStale()) return
        setHubResult(data)
        setHubSource('')
        setHubName('')
        setHubTag('')
        setHubIncludePaths('')
        setHubAdvancedOpen(false)
        setHubErr(null)
        setVariantChoices(null)
        hubSourceRef.current = ''
        toast({ variant: 'success', title: t('models.hubImport.successTitle'), description: data.model.name })
      },
      onError: (e: unknown) => {
        if (hubFlightStale()) return
        const choices = hubVariantChoices(e)
        if (choices) {
          setVariantChoices(choices)
          setHubAdvancedOpen(true)
          setHubErr(null)
          return
        }
        const msg = explainError(e, { scope: 'models', fallback: t('models.hubImport.failed'), t }).message
        setHubErr(msg)
        toast({ variant: 'error', title: t('models.hubImport.failedTitle'), description: msg })
      },
    },
  )

  const models = list.data?.models ?? NO_MODELS
  const count = list.data?.total ?? models.length

  const filteredModels = useMemo(() => {
    const q = search.trim().toLowerCase()
    return models.filter((m) => {
      if (stateFilter === 'active' && m.lifecycleState !== 'active') return false
      if (stateFilter === 'other' && m.lifecycleState === 'active') return false
      if (!q) return true
      return (m.name ?? '').toLowerCase().includes(q) || m.id.toLowerCase().includes(q)
    })
  }, [models, search, stateFilter])

  const listEmpty = list.isSuccess && count === 0
  useOpenOn(listEmpty, () => setFormOpen(true))

  if (orgGuard.state !== 'ready') {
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
          {orgGuard.node}
        </div>
      </BlueprintShell>
    )
  }

  const detailHref = (id: string) => `/models/${id}`

  const modelColumns: Array<Column<Model>> = [
    {
      id: 'id',
      header: t('models.table.id'),
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden whitespace-nowrap sm:table-cell',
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
          className="block max-w-[26ch] truncate text-sm font-medium text-enterprise-text underline-offset-4 hover:text-enterprise-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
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
      headerClassName: 'hidden md:table-cell',
      cellClassName: 'hidden whitespace-nowrap text-enterprise-muted md:table-cell',
      cell: (m) => <span title={m.createdAt ?? ''}>{formatDateLocale(m.createdAt, locale)}</span>,
    },
    {
      id: 'action',
      header: t('models.table.action'),
      headerClassName: 'text-right',
      cellClassName: 'whitespace-nowrap text-right',
      cell: (m) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          {m.lifecycleState === 'active' ? (
            <>
              <Link
                to={`/deployments?modelId=${encodeURIComponent(m.id)}`}
                className="inline-flex min-h-7 items-center justify-center whitespace-nowrap rounded-full border border-enterprise-indigo bg-enterprise-indigo/10 px-2.5 py-0.5 text-xs font-medium text-enterprise-indigo hover:bg-enterprise-indigo hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                {t('consoleUx.handoff.deploy')}
              </Link>
              <Link
                to={`/training?modelId=${encodeURIComponent(m.id)}`}
                className="hidden min-h-7 items-center justify-center whitespace-nowrap rounded-full border border-enterprise-border px-2.5 py-0.5 text-xs font-medium text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex"
              >
                {t('consoleUx.handoff.tune')}
              </Link>
            </>
          ) : null}
          <Link
            to={detailHref(m.id)}
            className="inline-flex min-h-7 items-center justify-center whitespace-nowrap rounded-full border border-enterprise-border px-2.5 py-0.5 text-xs font-medium text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            {t('models.action.open')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
          </Link>
        </div>
      ),
    },
  ]

  const activeCount = models.filter((m) => m.lifecycleState === 'active').length

  return (
    <BlueprintShell>
      <div className="space-y-0">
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
                  variant={formOpen ? 'secondary' : 'default'}
                  size="sm"
                  onClick={() => setFormOpen((v) => !v)}
                  aria-expanded={formOpen}
                  aria-controls="models-create-panel"
                  className="shrink-0 gap-1.5"
                >
                  {formOpen ? t('models.hubImport.collapse') : t('models.importModel')}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${formOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </Button>
              </>
            }
          />
        </div>

        {curated.isSuccess && curated.data.length ? (
          <>
            <nav className="flex items-center gap-6 bg-enterprise-surface px-4 py-3 text-sm font-medium text-enterprise-indigo">
              <a href="#model-bases">{t('studio.bases')} · {curated.data.length}</a>
              <a href="#my-models">{t('studio.mine')} · {count}</a>
            </nav>
            <div id="model-bases" className="scroll-mt-24"><CuratedModels models={curated.data} onPrefill={prefillCurated} /></div>
          </>
        ) : null}

        {formOpen ? (
          <BlueprintGrid id="models-create-panel" cols={1} className="gap-px border-b border-enterprise-border bg-enterprise-border">
            <BlueprintGridCell className="bg-enterprise-surface p-4">
              <div className="space-y-1">
                <h2 className="text-section text-enterprise-text">{t('models.hubImport.title')}</h2>
                <p className="text-xs tabular-nums text-enterprise-muted">{t('models.hubImport.desc')}</p>
                <p className="text-xs tabular-nums text-enterprise-muted">{t('models.hubImport.selfHint')}</p>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-eyebrow uppercase text-enterprise-subtle">
                  {t('consoleUx.models.presetsLabel')}
                </span>
                {HUB_PRESETS.map((repo) => (
                  <button
                    key={repo}
                    type="button"
                    onClick={() => onHubSourceChange(repo)}
                    className="inline-flex h-7 items-center rounded-full border border-enterprise-border bg-enterprise-bg px-2.5 font-mono text-xs text-enterprise-muted transition-colors hover:border-enterprise-indigo hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                  >
                    {repo}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!hubSource.trim()) return
                  setVariantChoices(null)
                  hubImport.mutate(undefined)
                }}
                className="mt-4 grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="hub-source">{t('models.hubImport.sourceLabel')}</Label>
                  <Input
                    id="hub-source"
                    value={hubSource}
                    onChange={(e) => onHubSourceChange(e.target.value)}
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
                  <span className="block text-xs tabular-nums leading-none text-enterprise-muted">{t('models.hubImport.optionalHint')}</span>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="hub-tag">{t('models.hubImport.tagLabel')}</Label>
                  <Input
                    id="hub-tag"
                    value={hubTag}
                    onChange={(e) => setHubTag(e.target.value)}
                    placeholder={t('models.hubImport.tagPlaceholder')}
                    className="rounded-none"
                  />
                  <span className="block text-xs tabular-nums leading-none text-enterprise-muted">{t('models.hubImport.optionalHint')}</span>
                </div>
                <div className="space-y-1.5">
                  <span className="hidden h-4 sm:block" aria-hidden="true" />
                  <Button type="submit" loading={hubImport.isPending} disabled={!hubSource.trim()} className="h-10 w-full rounded-full sm:w-auto">
                    {t('models.hubImport.submit')}
                  </Button>
                  <span className="hidden h-3 sm:block" aria-hidden="true" />
                </div>
              </form>
              <div className="mt-3 space-y-1.5">
                <button
                  type="button"
                  onClick={() => setHubAdvancedOpen((v) => !v)}
                  aria-expanded={hubAdvancedOpen}
                  aria-controls="hub-include-paths-wrap"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                >
                  {t('models.hubImport.advancedOptions')} <ChevronDown className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${hubAdvancedOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
                <div id="hub-include-paths-wrap" hidden={!hubAdvancedOpen} className="space-y-1.5">
                  <Label htmlFor="hub-include-paths">{t('models.hubImport.includePathsLabel')}</Label>
                  <Textarea
                    id="hub-include-paths"
                    value={hubIncludePaths}
                    onChange={(e) => setHubIncludePaths(e.target.value)}
                    placeholder={t('models.hubImport.includePathsPlaceholder')}
                    rows={3}
                    className="rounded-none font-mono text-xs"
                  />
                  <span className="block text-xs tabular-nums leading-none text-enterprise-muted">{t('models.hubImport.includePathsHint')}</span>
                </div>
              </div>
              {variantChoices?.length ? (
                <div className="mt-3 space-y-2 rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-3">
                  <p className="text-sm font-medium text-enterprise-text">{t('models.hubImport.variantChoicesTitle')}</p>
                  <p className="text-xs tabular-nums text-enterprise-muted">{t('models.hubImport.variantChoicesHint')}</p>
                  <div className="flex flex-wrap gap-2">
                    {variantChoices.map((choice) => (
                      <button
                        key={choice.id}
                        type="button"
                        disabled={hubImport.isPending}
                        aria-label={choice.label}
                        onClick={() => {
                          setHubIncludePaths(choice.includePaths.join('\n'))
                          hubImport.mutate(choice.includePaths)
                        }}
                        className="inline-flex h-8 items-center rounded-full border border-enterprise-border bg-enterprise-bg px-3 font-mono text-xs text-enterprise-text transition-colors hover:border-enterprise-indigo hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {choice.label} · {choice.kind} · {formatCount(choice.fileCount, locale)} {t('models.hubImport.variantFiles')}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {hubResult && (
                <div className="mt-3 space-y-1.5 rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-3 text-xs tabular-nums text-enterprise-text">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{hubResult.model.name || '—'}</span>
                    {hubResult.hubRef ? <CopyableId value={hubResult.hubRef} len={16} monoClassName="tabular-nums" /> : null}
                  </div>
                  <div className="text-enterprise-muted">
                    {t('models.hubImport.summaryStaged', { staged: formatCount(hubResult.stagedFiles, locale), hub: formatCount(hubResult.hubFiles, locale) })}
                  </div>
                  {hubResult.selectedVariant ? (
                    <div className="text-enterprise-muted">
                      {t('models.hubImport.selectedVariant', { label: hubResult.selectedVariant.label })}
                    </div>
                  ) : null}
                  <div className="text-enterprise-muted">{t('models.hubImport.weightsHint')}</div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Link
                      to={detailHref(hubResult.model.id)}
                      className="inline-flex min-h-8 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 py-1 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                    >
                      {t('models.hubImport.openModel')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                    </Link>
                    <Link
                      to={`/deployments?modelId=${encodeURIComponent(hubResult.model.id)}`}
                      className="inline-flex min-h-8 items-center justify-center rounded-full bg-enterprise-indigo px-3 py-1 text-xs font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                    >
                      {t('consoleUx.handoff.deployNow')} <span aria-hidden="true" className="ml-1">→</span>
                    </Link>
                  </div>
                </div>
              )}
              {hubErr && <ListError message={hubErr} className="mt-3" />}
            </BlueprintGridCell>
          </BlueprintGrid>
        ) : null}

        <h2 id="my-models" className="scroll-mt-24 bg-enterprise-surface px-4 py-3 text-base font-semibold">{t('studio.mine')}</h2>
        {models.length > 0 ? (
          <DataToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder={t('consoleUx.models.searchPlaceholder')}
            activeFilter={stateFilter}
            onFilterChange={setStateFilter}
            filters={[
              { value: 'all', label: t('datasets.filter.all'), count: models.length },
              { value: 'active', label: t('models.stateActive'), count: activeCount },
              ...(models.length - activeCount > 0
                ? [{ value: 'other' as const, label: t('consoleUx.models.filterOther'), count: models.length - activeCount }]
                : []),
            ]}
            countLabel={`${t('models.list.title')} · ${t('models.list.total', { count: formatCount(filteredModels.length, locale) })}`}
          />
        ) : null}

        {list.isLoading ? (
          <ListSkeleton count={3} className="m-4" />
        ) : list.isError ? (
          <ListError message={explainError(list.error, { scope: 'models', fallback: t('models.loadFailed'), t }).message} onRetry={() => list.refetch()} className="m-4" />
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
                    const el = document.getElementById('hub-source') as HTMLInputElement | null
                    el?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                    el?.focus()
                  }, 60)
                }}
              >
                {t('models.importFirst')}
              </Button>
            }
          />
        ) : filteredModels.length === 0 ? (
          <EmptyState
            variant="filtered"
            illustration="search"
            title={t('consoleUx.common.noMatchesTitle')}
            description={t('consoleUx.common.noMatchesDesc')}
            className="m-4"
            onClearFilters={() => {
              setSearch('')
              setStateFilter('all')
            }}
          />
        ) : (
          <Table<Model>
            caption={t('models.table.caption')}
            ariaLabel={t('models.table.caption')}
            columns={modelColumns}
            data={filteredModels}
            getRowId={(m) => m.id}
            emptyText={t('models.noModels')}
          />
        )}
      </div>
    </BlueprintShell>
  )
}

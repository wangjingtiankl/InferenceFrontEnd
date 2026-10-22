import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { modelsKeys, fetchModels } from '@/lib/resources/models'
import { importFromHub } from '@/lib/resources/hubImport'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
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
import type { HubImportResult, Model } from '@/types/api'

export function Models() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const orgGuard = useOrgGuard({ titleKey: 'models.noOrg.title', descKey: 'models.noOrg.desc', illustration: 'models', className: 'm-4' })
  const qc = useQueryClient()
  const { toast } = useToast()
  const [hubSource, setHubSource] = useState('')
  const [hubName, setHubName] = useState('')
  const [hubTag, setHubTag] = useState('')
  const [hubResult, setHubResult] = useState<HubImportResult | null>(null)
  const [hubErr, setHubErr] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)

  const list = useOrgQuery(modelsKeys.list, (orgId) => fetchModels(orgId))

  const hubImport = useOrgMutation(
    (orgId) => {
      const payload: { source: string; name?: string; tag?: string } = { source: hubSource.trim() }
      const trimmedName = hubName.trim()
      if (trimmedName) payload.name = trimmedName
      const trimmedTag = hubTag.trim()
      if (trimmedTag) payload.tag = trimmedTag
      return importFromHub(orgId, payload)
    },
    {
      onSuccess: (data) => {
        setHubResult(data)
        setHubSource('')
        setHubName('')
        setHubTag('')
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

  const models = list.data?.models ?? []
  const count = list.data?.total ?? models.length

  // 列表为主任务：导入面板默认收起；空列表时自动展开给出明显入口
  // 空列表自动展开：按 React 的「来源变化时调整状态」写法在渲染期调整，同一次提交即展开（用户仍可手动收起）。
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
      // 手机端隐藏 ID 列 — 截断的 mdl_*… 加复制按钮占掉近半视口，id 在详情页可复制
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
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden whitespace-nowrap text-enterprise-muted sm:table-cell',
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
        {/* header — title + count badge + import toggle */}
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

        {/* import — the only create path (ADR-0045: weights enter as ModelScope links);
            collapsible panel between header and list */}
        {formOpen ? (
          <BlueprintGrid id="models-create-panel" cols={1} className="gap-px bg-enterprise-border">
            <BlueprintGridCell className="bg-enterprise-surface p-4">
              <div className="space-y-1">
                <h2 className="text-section text-enterprise-text">{t('models.hubImport.title')}</h2>
                <p className="text-xs tabular-nums text-enterprise-muted">{t('models.hubImport.desc')}</p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!hubSource.trim()) return
                  hubImport.mutate()
                }}
                className="mt-4 grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end"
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
                {/* 隐形占位使按钮与输入框顶/底对齐（label 16px + hint 12px） */}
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

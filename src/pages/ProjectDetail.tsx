import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { formatApiError, type TranslateFn } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import {
  projectsKeys,
  fetchProject,
  fetchProjectUsage,
  fetchDeliveries,
  createDelivery,
  exportDelivery,
} from '@/lib/resources/projects'
import type { DeliveryItemKind, Project, ProjectDelivery } from '@/lib/resources/projects'
import { fetchDeployments, deploymentsKeys } from '@/lib/resources/deployments'
import { fetchEvalRuns, evalsKeys } from '@/lib/resources/evals'
import type { Deployment } from '@/types/api'
import { formatDateLocale, shortId } from '@/lib/unwrap'
import { formatPrice } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { Button } from '@/components/ui/button'
import { Badge, stateBadge, humanStateLabel } from '@/components/ui/badge'
import { Table } from '@/components/ui/table'
import type { Column } from '@/components/ui/table'
import { Input, Label, Select } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast'
import { CopyableId } from '@/components/CopyableId'
import { DetailList, type DetailItem } from '@/components/DetailList'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { ListError, ListSkeleton, ListEmpty, EmptyState } from '@/components/ui/list-row'
import { ChevronDown, ChevronLeft, Plus, X } from 'lucide-react'

const ITEM_KINDS: DeliveryItemKind[] = ['endpoint', 'report', 'version', 'adapter']

/** Wire carries projectId on workloads; the generated schemas have not
 *  backfilled it (same pattern as ContractBalanceEntryView.kind). */
type Attributed = { projectId?: string | null }

type ItemDraft = { kind: DeliveryItemKind; refId: string }

/**
 * 甲方项目详情（/projects/:projectId）— 元信息、项目账单汇总（结算台账口径）、
 * 交付清单打包与白标导出。usage 数字对账依据 = 各 workload 归属到本项目的
 * drawdown/debit（storage 不入项目汇总）。
 */
export function ProjectDetail() {
  const { t } = useTranslation()
  const tr: TranslateFn = t
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const orgGuard = useOrgGuard({ titleKey: 'projects.selectOrg', descKey: 'projects.selectOrgHint' })
  const qc = useQueryClient()
  const { toast } = useToast()
  const { projectId } = useParams<{ projectId: string }>()

  const [formOpen, setFormOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [items, setItems] = useState<ItemDraft[]>([{ kind: 'endpoint', refId: '' }])
  const [exportingId, setExportingId] = useState<string | null>(null)

  const projectQ = useOrgQuery(
    projectsKeys.detail(projectId ?? 'none'),
    (orgId) => fetchProject(orgId, projectId!),
    { enabled: !!projectId },
  )
  const usageQ = useOrgQuery(
    projectsKeys.usage(projectId ?? 'none'),
    (orgId) => fetchProjectUsage(orgId, projectId!),
    { enabled: !!projectId },
  )
  const deliveriesQ = useOrgQuery(
    projectsKeys.deliveries(projectId ?? 'none'),
    (orgId) => fetchDeliveries(orgId, projectId!),
    { enabled: !!projectId },
  )
  // Packaging pickers: endpoints come from the deployments list, reports from
  // completed eval runs. Backend still validates every ref (foreign project →
  // 400, archived project → 409) — the pickers are a convenience, not a gate.
  const deploymentsQ = useOrgQuery(deploymentsKeys.list, (orgId) => fetchDeployments(orgId), {
    enabled: !!projectId && formOpen,
  })
  const evalRunsQ = useOrgQuery(evalsKeys.runs, (orgId) => fetchEvalRuns(orgId), {
    enabled: !!projectId && formOpen,
  })

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: projectsKeys.all(activeOrgId) })
  }

  const pack = useOrgMutation(
    (orgId) =>
      createDelivery(orgId, projectId!, {
        title: title.trim(),
        items: items.filter((it) => it.refId.trim()).map((it) => ({ kind: it.kind, refId: it.refId.trim() })),
      }),
    {
      onSuccess: () => {
        setTitle('')
        setItems([{ kind: 'endpoint', refId: '' }])
        setFormOpen(false)
        invalidateAll()
        toast({ variant: 'success', title: t('projects.deliveries.toastPackagedTitle'), description: t('projects.deliveries.toastPackagedDesc') })
      },
      onError: (e) => {
        toast({ variant: 'error', title: t('projects.deliveries.packFailed'), description: formatApiError(e, t('projects.deliveries.packFailed')) })
      },
    },
  )

  async function handleExport(delivery: ProjectDelivery) {
    if (!activeOrgId || !projectId) return
    setExportingId(delivery.id)
    try {
      const markdown = await exportDelivery(activeOrgId, projectId, delivery.id)
      const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `delivery-${delivery.id}.md`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      toast({ variant: 'error', title: t('projects.deliveries.exportFailed'), description: formatApiError(e, t('projects.deliveries.exportFailed')) })
    } finally {
      setExportingId(null)
    }
  }

  if (orgGuard.state !== 'ready') {
    return (
      <BlueprintShell>
        <div className="p-4">{orgGuard.node}</div>
      </BlueprintShell>
    )
  }
  if (!projectId) {
    return (
      <BlueprintShell>
        <EmptyState
          title={t('projects.detail.notFound')}
          action={
            <Link to="/projects" className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">
              {t('projects.detail.backToList')}
            </Link>
          }
        />
      </BlueprintShell>
    )
  }

  const project: Project | undefined = projectQ.data
  const usage = usageQ.data ?? null
  const deployments = (deploymentsQ.data?.deployments ?? []) as Array<Deployment & Attributed>
  const completedRuns = (evalRunsQ.data?.runs ?? []).filter((r) => r.state === 'completed')

  const metaItems: DetailItem[] = project
    ? [
        { key: 'id', label: t('projects.detail.idLabel'), value: <CopyableId id={project.id} len={12} /> },
        { key: 'name', label: t('projects.table.name'), value: project.name },
        { key: 'client', label: t('projects.table.clientLabel'), value: project.clientLabel ?? '—' },
        {
          key: 'status',
          label: t('projects.table.status'),
          value: humanStateLabel(project.status, { t: tr, domain: 'project' }).label,
        },
        { key: 'created', label: t('projects.table.created'), value: formatDateLocale(project.createdAt, locale) },
      ]
    : []

  const spendRows: Array<{ key: string; cents: number }> = usage
    ? [
        { key: 'inference', cents: usage.inferenceCents },
        { key: 'training', cents: usage.trainingCents },
        { key: 'eval', cents: usage.evalCents },
        { key: 'reserved', cents: usage.reservedCents },
        { key: 'total', cents: usage.totalCents },
      ]
    : []

  const deliveryColumns: Column<ProjectDelivery>[] = [
    {
      id: 'title',
      header: t('projects.deliveries.colTitle'),
      cell: (d) => <span className="text-enterprise-text">{d.title}</span>,
    },
    {
      id: 'items',
      header: t('projects.deliveries.colItems'),
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden sm:table-cell',
      cell: (d) => (
        <span className="text-enterprise-muted">
          {d.items.map((it) => t(`projects.deliveries.kind.${it.kind}`)).join(' · ')}
        </span>
      ),
    },
    {
      id: 'created',
      header: t('projects.table.created'),
      headerClassName: 'hidden md:table-cell',
      cellClassName: 'hidden whitespace-nowrap md:table-cell',
      cell: (d) => <span className="font-mono text-enterprise-muted">{formatDateLocale(d.createdAt, locale)}</span>,
    },
    {
      id: 'actions',
      header: t('projects.table.actions'),
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      cell: (d) => (
        <Button variant="outline" size="sm" onClick={() => void handleExport(d)} loading={exportingId === d.id} className="text-xs">
          {t('projects.deliveries.export')}
        </Button>
      ),
    },
  ]

  const setItem = (idx: number, patch: Partial<ItemDraft>) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)))

  const canPack = !!title.trim() && items.some((it) => it.refId.trim()) && !pack.isPending

  return (
    <BlueprintShell>
      <div className="space-y-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <Link
            to="/projects"
            aria-label={t('projects.detail.backToList')}
            className="inline-flex min-h-11 h-11 shrink-0 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-sm font-medium tabular-nums text-enterprise-muted hover:bg-enterprise-raised hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t('projects.detail.backToList')}
          </Link>
          <div className="min-w-0">
            <p className="text-[11px] font-normal uppercase tracking-[0.16em] text-enterprise-subtle">{t('projects.detail.eyebrow')}</p>
            <h1 className="min-w-0 break-all text-[clamp(1.25rem,2.5vw,1.75rem)] font-bold leading-tight tracking-[-0.02em] text-enterprise-text">
              {project?.name ?? shortId(projectId)}
            </h1>
          </div>
          {project ? (
            <Badge variant={stateBadge(project.status, 'project')} className="font-mono text-xs tabular-nums whitespace-nowrap" title={project.status}>
              {humanStateLabel(project.status, { t: tr, domain: 'project' }).label}
            </Badge>
          ) : null}
        </div>

        {projectQ.isLoading ? (
          <div className="p-4">
            <ListSkeleton count={3} />
          </div>
        ) : projectQ.isError ? (
          <div className="p-4">
            <ListError message={formatApiError(projectQ.error, t('projects.errors.failedToLoad'))} onRetry={() => void projectQ.refetch()} />
          </div>
        ) : project ? (
          <>
            <div className="border-b border-enterprise-border bg-enterprise-bg px-4 py-1">
              <DetailList items={metaItems} />
            </div>

            {/* usage rollup — the settlement-ledger view of this client */}
            <div className="border-b border-enterprise-border bg-enterprise-surface p-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold tracking-tight text-enterprise-text">{t('projects.usage.title')}</h2>
                <p className="text-xs tabular-nums text-enterprise-muted">{t('projects.usage.subtitle')}</p>
              </div>
              <div className="mt-4">
                {usageQ.isLoading ? (
                  <ListSkeleton count={1} />
                ) : usageQ.isError ? (
                  <ListError message={formatApiError(usageQ.error, t('projects.errors.failedToLoad'))} onRetry={() => void usageQ.refetch()} />
                ) : usage ? (
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-5">
                    {spendRows.map((row) => (
                      <div key={row.key} className={row.key === 'total' ? 'border-l-2 border-enterprise-indigo pl-3' : ''}>
                        <dt className="text-xs text-enterprise-muted">{t(`projects.usage.${row.key}`)}</dt>
                        <dd className={`mt-0.5 font-mono tabular-nums ${row.key === 'total' ? 'text-lg font-semibold text-enterprise-text' : 'text-sm text-enterprise-text'}`}>
                          {formatPrice(row.cents / 100, { locale })}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </div>
            </div>

            {/* deliveries — package + export */}
            <div className="border-b border-enterprise-border">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-enterprise-text">{t('projects.deliveries.title')}</h2>
                  <span className="text-xs text-enterprise-muted">{t('projects.deliveries.count', { count: deliveriesQ.data?.length ?? 0 })}</span>
                </div>
                {project.status === 'active' ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setFormOpen((v) => !v)}
                    aria-expanded={formOpen}
                    aria-controls="deliveries-create-panel"
                    className="shrink-0 gap-1.5"
                  >
                    {formOpen ? t('projects.deliveries.packCollapse') : t('projects.deliveries.packOpen')}
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${formOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </Button>
                ) : null}
              </div>

              {formOpen ? (
                <div id="deliveries-create-panel" className="border-b border-enterprise-border bg-enterprise-surface p-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (canPack) pack.mutate()
                    }}
                    noValidate
                    className="space-y-3"
                  >
                    <div className="space-y-1.5">
                      <Label htmlFor="dl-title">{t('projects.deliveries.formTitleLabel')}</Label>
                      <Input
                        id="dl-title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder={t('projects.deliveries.formTitlePlaceholder')}
                        className="focus-visible:ring-enterprise-indigo"
                      />
                    </div>
                    <div className="space-y-2">
                      {items.map((item, idx) => (
                        <div key={idx} className="flex flex-wrap items-end gap-2">
                          <div className="w-36 space-y-1.5">
                            <Label htmlFor={`dl-kind-${idx}`}>{t('projects.deliveries.itemKind')}</Label>
                            <Select
                              id={`dl-kind-${idx}`}
                              value={item.kind}
                              onChange={(e) => setItem(idx, { kind: e.target.value as DeliveryItemKind, refId: '' })}
                              className="focus-visible:ring-enterprise-indigo"
                            >
                              {ITEM_KINDS.map((k) => (
                                <option key={k} value={k}>
                                  {t(`projects.deliveries.kind.${k}`)}
                                </option>
                              ))}
                            </Select>
                          </div>
                          <div className="min-w-56 flex-1 space-y-1.5">
                            <Label htmlFor={`dl-ref-${idx}`}>{t('projects.deliveries.itemRef')}</Label>
                            {item.kind === 'endpoint' ? (
                              <Select
                                id={`dl-ref-${idx}`}
                                value={item.refId}
                                onChange={(e) => setItem(idx, { refId: e.target.value })}
                                className="focus-visible:ring-enterprise-indigo"
                              >
                                <option value="">{t('projects.deliveries.refPlaceholder')}</option>
                                {deployments.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {d.name} · {shortId(d.id)}
                                  </option>
                                ))}
                              </Select>
                            ) : item.kind === 'report' ? (
                              <Select
                                id={`dl-ref-${idx}`}
                                value={item.refId}
                                onChange={(e) => setItem(idx, { refId: e.target.value })}
                                className="focus-visible:ring-enterprise-indigo"
                              >
                                <option value="">{t('projects.deliveries.refPlaceholder')}</option>
                                {completedRuns.map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {shortId(r.id)} · {r.scorer.type}
                                  </option>
                                ))}
                              </Select>
                            ) : (
                              <Input
                                id={`dl-ref-${idx}`}
                                value={item.refId}
                                onChange={(e) => setItem(idx, { refId: e.target.value })}
                                placeholder={t(`projects.deliveries.refHint.${item.kind}`)}
                                className="font-mono text-xs focus-visible:ring-enterprise-indigo"
                              />
                            )}
                          </div>
                          {items.length > 1 ? (
                            <Button type="button" variant="outline" size="sm" onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))} aria-label={t('projects.deliveries.removeItem')}>
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          ) : null}
                        </div>
                      ))}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setItems((prev) => [...prev, { kind: 'endpoint', refId: '' }])}
                        className="gap-1.5"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('projects.deliveries.addItem')}
                      </Button>
                    </div>
                    <p className="text-xs leading-5 text-enterprise-muted">{t('projects.deliveries.packHint')}</p>
                    <div className="flex items-center gap-3">
                      <Button type="submit" loading={pack.isPending} disabled={!canPack} className="rounded-full focus-visible:ring-enterprise-indigo">
                        {t('projects.deliveries.packSubmit')}
                      </Button>
                    </div>
                  </form>
                </div>
              ) : null}

              {deliveriesQ.isLoading ? (
                <div className="p-4">
                  <ListSkeleton count={2} />
                </div>
              ) : deliveriesQ.isError ? (
                <div className="p-4">
                  <ListError message={formatApiError(deliveriesQ.error, t('projects.errors.failedToLoad'))} onRetry={() => void deliveriesQ.refetch()} />
                </div>
              ) : (deliveriesQ.data ?? []).length === 0 ? (
                <div className="p-4">
                  <ListEmpty illustration="generic" title={t('projects.deliveries.empty')} />
                </div>
              ) : (
                <div className="p-4">
                  <Table<ProjectDelivery>
                    caption={t('projects.deliveries.title')}
                    ariaLabel={t('projects.deliveries.title')}
                    columns={deliveryColumns}
                    data={deliveriesQ.data ?? []}
                    density="compact"
                    getRowId={(row) => row.id}
                  />
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="p-4">
            <ListEmpty illustration="generic" title={t('projects.detail.notFound')} />
          </div>
        )}
      </div>
    </BlueprintShell>
  )
}

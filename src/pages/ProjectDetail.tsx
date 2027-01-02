import { useState } from 'react'
import { isTrainingActive } from '@/lib/states'
import { summarizePairedExamples } from './eval/exampleVerdict'
import { trainingDatasets } from './eval/lineage'
import { readMarks, reviewNotes } from './eval/ReviewDesk'
import { Link, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { ApiError, formatApiError, type TranslateFn } from '@/lib/api'
import { explainError } from '@/lib/error-taxonomy'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import {
  projectsKeys,
  fetchProject,
  fetchDeliveries,
  createDelivery,
  exportDelivery,
} from '@/lib/resources/projects'
import type { DeliveryItemKind, Project, ProjectDelivery } from '@/lib/resources/projects'
import { fetchDeployments, deploymentsKeys } from '@/lib/resources/deployments'
import { fetchEvalRun, fetchEvalRuns, evalsKeys } from '@/lib/resources/evals'
import { ProjectSummaryBand } from '@/pages/projects/ProjectSummaryBand'
import { fetchTrainingJobs, trainingKeys } from '@/lib/resources/training'
import { ProjectChainSection, VersionHistorySection } from '@/pages/projects/ProjectChainSection'
import type { Deployment } from '@/types/api'
import { formatDateLocale, shortId } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { Button } from '@/components/ui/button'
import { Badge, stateBadge, humanStateLabel } from '@/components/ui/badge'
import { Table } from '@/components/ui/table'
import type { Column } from '@/components/ui/table'
import { Input, Label, Select } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast'
import { CopyableId } from '@/components/CopyableId'
import { useVersionModelDisplay } from '@/lib/modelDisplay'
import { DetailList, type DetailItem } from '@/components/DetailList'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { ListError, ListSkeleton, ListEmpty, EmptyState } from '@/components/ui/list-row'
import { UsageCard } from '@/pages/projects/UsageCard'
import { ChevronDown, ChevronLeft, Download, Plus, X } from 'lucide-react'

const ITEM_KINDS: DeliveryItemKind[] = ['endpoint', 'report', 'version', 'adapter']

type Attributed = { projectId?: string | null }

type ItemDraft = { kind: DeliveryItemKind; refId: string }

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
  const deliveriesQ = useOrgQuery(
    projectsKeys.deliveries(projectId ?? 'none'),
    (orgId) => fetchDeliveries(orgId, projectId!),
    { enabled: !!projectId },
  )
  const deploymentsQ = useOrgQuery(
    deploymentsKeys.listByProject(projectId ?? 'none'),
    (orgId) => fetchDeployments(orgId, { projectId: projectId! }),
    { enabled: !!projectId },
  )
  const evalRunsQ = useOrgQuery(
    evalsKeys.runsByProject(projectId ?? 'none'),
    (orgId) => fetchEvalRuns(orgId, { projectId: projectId! }),
    { enabled: !!projectId },
  )
  const trainingQ = useOrgQuery(
    trainingKeys.jobsByProject(projectId ?? 'none'),
    (orgId) => fetchTrainingJobs(orgId, { projectId: projectId! }),
    { enabled: !!projectId },
  )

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

  const project: Project | undefined = projectQ.data
  const deployments = (deploymentsQ.data?.deployments ?? []) as Array<Deployment & Attributed>
  const projectDeployments = deployments.filter((d) => d.projectId === projectId)
  const allRuns = (evalRunsQ.data?.runs ?? []).filter(
    (r) => (r as unknown as Attributed).projectId === projectId,
  )
  const completedRuns = allRuns.filter((r) => r.state === 'completed')
  const projectRuns = completedRuns
  const [selection, setSelection] = useState('')
  const projectJobs = (trainingQ.data?.jobs ?? []).filter((j) => {
    const pid = (j as unknown as Attributed).projectId
    return pid === undefined || pid === projectId
  })
  const versionJobs = projectJobs.filter((j) => !!j.outputVersionId)
  const candidates = versionJobs.filter(j => j.state === 'completed').sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const latestTrained = candidates.find(j => j.id === selection) ?? candidates[0]
  const runDisplayMap = useVersionModelDisplay([...projectRuns.flatMap(r => [r.candidateVersionId, r.baseVersionId]), ...candidates.map(j => j.outputVersionId), ...projectDeployments.map(d => d.versionId)])
  const fresh = !projectJobs.length && !projectDeployments.length && !allRuns.length
  const latestPairedRun = latestTrained?.outputVersionId
    ? [...completedRuns]
        .filter((r) => r.candidateVersionId === latestTrained.outputVersionId && !!r.baseVersionId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
    : undefined
  const pairedDetailQ = useOrgQuery(
    evalsKeys.run(latestPairedRun?.id ?? 'none'),
    (orgId) => fetchEvalRun(orgId, latestPairedRun!.id),
    { enabled: !!latestPairedRun?.id },
  )
  const pairedReport = pairedDetailQ.data?.report
  const baseline = new Map(pairedReport?.base?.examples.map(e => [e.index, e]))
  const evidence = pairedReport?.candidate.examples.map(candidate => ({ ...candidate, candidate, base: baseline.get(candidate.index) })) ?? []
  const paired = summarizePairedExamples(evidence.map(r => ({ candidateScore: r.candidate.score, baseScore: r.base?.score })))
  const scope = paired.usable ? t('studio.balance', { net: paired.net, lost: paired.regressed, total: paired.usable }) : t('eval.outcome.insufficient')
  const lineage = useOrgQuery(trainingKeys.jobs, org => fetchTrainingJobs(org), { enabled: !!latestPairedRun })
  const seen = latestPairedRun && trainingDatasets([...(lineage.data?.jobs ?? []), ...projectJobs], latestPairedRun.candidateVersionId, latestPairedRun.baseVersionId).has(latestPairedRun.datasetId)
  const sourceNote = seen ? t('studio.overlap') : t('studio.unverified')
  const comparison = !lineage.isLoading && !seen && paired.usable ? pairedReport?.comparison : null
  const pairedComparison = comparison?.stats?.significant === false ? { ...comparison, winner: 'tie' as const } : comparison ?? null

  if (orgGuard.state !== 'ready') return <BlueprintShell>{orgGuard.node}</BlueprintShell>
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

  const evalCreateTo = latestTrained?.outputVersionId
    ? `/eval?new=1&projectId=${encodeURIComponent(projectId)}&candidateVersionId=${encodeURIComponent(latestTrained.outputVersionId)}${latestTrained.baseVersionId ? `&baseVersionId=${encodeURIComponent(latestTrained.baseVersionId)}` : ''}`
    : `/eval?new=1&projectId=${encodeURIComponent(projectId)}`

  function handleExportBrief() {
    if (!project) return
    const lines = [
      `# ${project.name}`,
      '',
      `- Project ID: \`${project.id}\``,
      `- Client: ${project.clientLabel ?? '—'}`,
      `- Status: ${project.status}`,
      `- Created: ${project.createdAt}`,
      '',
      ...(latestPairedRun && activeOrgId ? [
        `## ${t('studio.review')} · ${latestPairedRun.id}`,
        `${latestPairedRun.candidateVersionId} / ${latestPairedRun.baseVersionId} · ${latestPairedRun.datasetId} · ${latestPairedRun.scorer.type}`,
        scope, sourceNote, pairedReport?.comparison?.stats?.measurement ?? t('eval.outcome.legacy'),
        reviewNotes(readMarks(activeOrgId, latestPairedRun.id), evidence, latestPairedRun.datasetId, t), '',
      ] : []),
      '## Endpoints',
      ...(projectDeployments.length > 0
        ? projectDeployments.map((d) => `- \`${d.name}\` (${d.state}) — \`${d.id}\``)
        : ['- None attributed yet']),
      '',
      '## Training Versions',
      ...(versionJobs.length > 0
        ? versionJobs.map((j) => `- output \`${j.outputVersionId}\` (${j.method}, ${j.state}) — job \`${j.id}\``)
        : ['- None attributed yet']),
      '',
      '## Completed Evaluations',
      ...(projectRuns.length > 0
        ? projectRuns.map((r) => `- \`${r.id}\` (${r.scorer.type}, ${r.examplesCount} examples)`)
        : ['- None attributed yet']),
      '',
      '## Delivery Packages',
      ...((deliveriesQ.data ?? []).length > 0
        ? (deliveriesQ.data ?? []).map((d) => `- **${d.title}** (\`${d.id}\`) — ${d.items.length} items`)
        : ['- None packaged yet']),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `project-brief-${project.id}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  const metaItems: DetailItem[] = project
    ? [
        { key: 'id', label: t('projects.detail.idLabel'), value: <CopyableId id={project.id} len={12} /> },
        { key: 'name', label: t('projects.table.name'), value: project.name },
        { key: 'client', label: t('projects.table.clientLabel'), value: project.clientLabel ?? '—' },
        { key: 'status', label: t('projects.table.status'), value: humanStateLabel(project.status, { t: tr, domain: 'project' }).label },
        { key: 'created', label: t('projects.table.created'), value: formatDateLocale(project.createdAt, locale) },
      ]
    : []

  const deliveryColumns: Column<ProjectDelivery>[] = [
    { id: 'title', header: t('projects.deliveries.colTitle'), cell: (d) => <span className="text-enterprise-text">{d.title}</span> },
    {
      id: 'items',
      header: t('projects.deliveries.colItems'),
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden sm:table-cell',
      cell: (d) => <span className="text-enterprise-muted">{d.items.map((it) => t(`projects.deliveries.kind.${it.kind}`)).join(' · ')}</span>,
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
  const chainQueries = [trainingQ, evalRunsQ, deploymentsQ]
  const chainReady = chainQueries.every(q => q.isSuccess)

  return (
    <BlueprintShell className="project-desk">
      <div className="project-stack">
        <div className="flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <Link
            to="/projects"
            aria-label={t('projects.detail.backToList')}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tabular-nums text-enterprise-muted hover:border-enterprise-dim hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t('projects.detail.backToList')}
          </Link>
          <div className="min-w-0">
            <p className="text-eyebrow uppercase text-enterprise-subtle">{t('projects.detail.eyebrow')}</p>
            <h1 className="min-w-0 break-all font-mono text-[clamp(1.25rem,2.5vw,1.75rem)] font-bold leading-tight tracking-[-0.02em] text-enterprise-text">
              {project?.name ?? shortId(projectId)}
            </h1>
          </div>
          {project ? (
            <Badge variant={stateBadge(project.status, 'project')} className="whitespace-nowrap font-mono text-xs tabular-nums" title={project.status}>
              {humanStateLabel(project.status, { t: tr, domain: 'project' }).label}
            </Badge>
          ) : null}
          {project && chainReady && !fresh ? (
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <Link
                to={`/training?new=1&projectId=${encodeURIComponent(project.id)}`}
                className="inline-flex h-8 items-center rounded-full border border-enterprise-border bg-enterprise-bg px-3 text-xs font-medium text-enterprise-text hover:border-enterprise-dim hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                {t('training.submit.title')}
              </Link>
              <Link
                to={evalCreateTo}
                className="inline-flex h-8 items-center rounded-full border border-enterprise-border bg-enterprise-bg px-3 text-xs font-medium text-enterprise-text hover:border-enterprise-dim hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                {t('eval.submit.title')}
              </Link>
              <Button type="button" size="sm" variant="outline" disabled={!chainReady || !deliveriesQ.isSuccess} onClick={handleExportBrief} className="gap-1.5 text-xs">
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {t('consoleUx.projects.exportBrief')}
              </Button>
            </div>
          ) : null}
        </div>

        {projectQ.isLoading ? (
          <div className="p-4"><ListSkeleton count={3} /></div>
        ) : projectQ.isError ? (
          projectQ.error instanceof ApiError && projectQ.error.status === 404 ? (
            <div className="p-4">
              <EmptyState
                illustration="search"
                title={t('projects.detail.notFound')}
                description={t('projects.detail.notFoundDesc')}
                action={
                  <Link to="/projects" className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">
                    {t('projects.detail.backToList')}
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="p-4">
              <ListError message={explainError(projectQ.error, { scope: 'projects', fallback: t('projects.errors.failedToLoad'), t }).message} onRetry={() => void projectQ.refetch()} />
            </div>
          )
        ) : project ? (
          <>
            {chainQueries.some(q => q.isError) ? (
              <ListError message={t('projects.errors.failedToLoad')} onRetry={() => {
                for (const q of chainQueries) if (q.isError) void q.refetch()
              }} />
            ) : !chainReady ? <ListSkeleton count={3} /> : <>
            <nav className="flex flex-wrap items-center gap-4 text-sm font-medium text-enterprise-indigo" aria-label={t('studio.projectNav')}>
              {latestTrained && <label className="mr-auto flex items-center gap-2 text-enterprise-text">{t('studio.candidate')}
                <select className="max-w-sm rounded-control border border-enterprise-border bg-enterprise-surface px-3 py-2" value={latestTrained.id} onChange={e => setSelection(e.target.value)}>
                  {candidates.map(j => <option key={j.id} value={j.id}>{runDisplayMap.get(j.outputVersionId!) ?? j.outputVersionId} · {formatDateLocale(j.createdAt, locale)}</option>)}
                </select>
              </label>}
              <Link to={`/datasets?projectId=${encodeURIComponent(project.id)}`}>{t('projects.chain.stepData')}</Link>
              {!fresh && <a href="#project-history">{t('studio.versions')}</a>}
              {!fresh && <a href="#project-services">{t('consoleUx.projects.attributedEndpoints')}</a>}
              <a href="#project-usage" onClick={() => document.getElementById('project-usage')?.setAttribute('open', '')}>{t('studio.usage')}</a>
              {(!fresh || !!deliveriesQ.data?.length) && <a href="#project-delivery">{t('projects.deliveries.title')}</a>}
            </nav>
            {projectJobs.filter(j => isTrainingActive(j.state)).map(j => <Link key={j.id} className="text-sm text-enterprise-indigo" to={`/training/${j.id}`}>{t('projects.chain.stepTraining')} · {humanStateLabel(j.state, { t, domain: 'training' }).label} · {j.method} · {formatDateLocale(j.createdAt, locale)}</Link>)}
            <ProjectChainSection
              candidate={latestTrained}
              projectId={project.id}
              projectJobs={projectJobs}
              evalRuns={allRuns}
              deployments={projectDeployments}
              latestOutputOutcome={pairedComparison?.winner ?? null}
              review={latestPairedRun && (seen || paired.regressed > 0) ? { runId: latestPairedRun.id, summary: seen ? sourceNote : scope } : undefined}
            />

            {fresh ? <div className="flex flex-wrap gap-5 text-sm text-enterprise-indigo">
              <Link to="/#evaluation">{t('landing.ridge.demo')}</Link>
              <Link to={`/deployments?new=1&projectId=${encodeURIComponent(project.id)}`}>{t('deployments.list.newDeploy')}</Link>
            </div> : <>
            {latestPairedRun && <Link className="rounded-control border border-enterprise-border bg-enterprise-surface p-4 text-sm" to={`/eval/${latestPairedRun.id}`}>
              <strong className="mr-3 text-enterprise-indigo">{t('studio.review')} →</strong>
              {pairedDetailQ.isLoading ? t('common.loading') : pairedDetailQ.isError ? t('eval.detail.failedTitle') : scope}
              <p className="mt-1 text-xs text-enterprise-muted">{sourceNote}</p>
            </Link>}
            <ProjectSummaryBand
              candidate={latestTrained}
              projectId={project.id}
              jobs={projectJobs}
              runs={allRuns}
              deployments={projectDeployments}
              comparison={pairedComparison}
              comparisonLoading={pairedDetailQ.isLoading}
              pairedRunId={latestPairedRun?.id ?? null}
            />
            <div id="project-history" tabIndex={-1} className="scroll-mt-24"><VersionHistorySection jobs={projectJobs} evalRuns={allRuns} deployments={projectDeployments} /></div>

            <BlueprintGrid cols={2} className="gap-3 border-0 bg-transparent p-4">
              <BlueprintGridCell className="bg-enterprise-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 id="project-services" className="text-sm font-semibold text-enterprise-text">{t('consoleUx.projects.attributedEndpoints')}</h2>
                  <Badge variant="outline" className="font-mono text-xs tabular-nums">{projectDeployments.length}</Badge>
                </div>
                {projectDeployments.length === 0 ? (
                  <p className="mt-2 text-xs text-enterprise-muted">{t('consoleUx.projects.noAttributedEndpoints')}</p>
                ) : (
                  <ul className="mt-2 divide-y divide-enterprise-border">
                    {projectDeployments.slice(0, 5).map((d) => (
                      <li key={d.id}>
                        <Link to={`/deployments/${d.id}`} className="flex items-center justify-between gap-2 py-1.5 text-xs hover:text-enterprise-indigo">
                          <span className="truncate text-enterprise-text">{d.name} · {runDisplayMap.get(d.versionId) ?? d.versionId}</span>
                          <Badge variant={stateBadge(d.state)} className="shrink-0 font-mono text-xs">{humanStateLabel(d.state, { t, domain: 'deployment' }).label}</Badge>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </BlueprintGridCell>
              <BlueprintGridCell className="bg-enterprise-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-enterprise-text">{t('consoleUx.projects.attributedEvals')}</h2>
                  <Badge variant="outline" className="font-mono text-xs tabular-nums">{projectRuns.length}</Badge>
                </div>
                {projectRuns.length === 0 ? (
                  <p className="mt-2 text-xs text-enterprise-muted">{t('consoleUx.projects.noAttributedEvals')}</p>
                ) : (
                  <ul className="mt-2 divide-y divide-enterprise-border">
                    {projectRuns.slice(0, 5).map((r) => (
                      <li key={r.id}>
                        <Link to={`/eval/${r.id}`} className="flex items-center justify-between gap-2 py-1.5 text-xs hover:text-enterprise-indigo">
                          <span className="truncate text-enterprise-text">{runDisplayMap.get(r.candidateVersionId) ?? shortId(r.candidateVersionId)} · {r.scorer.type}</span>
                          <Badge variant="success" className="shrink-0 font-mono text-xs">{r.examplesCount}</Badge>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </BlueprintGridCell>
            </BlueprintGrid>

            <details className="group border-b border-enterprise-border bg-enterprise-bg px-4 py-1">
              <summary className="flex cursor-pointer list-none items-center gap-2 py-2 text-sm font-semibold text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo [&::-webkit-details-marker]:hidden">
                {t('projects.meta.title')}
                <span aria-hidden="true" className="text-xs text-enterprise-subtle transition-transform group-open:rotate-90">▸</span>
              </summary>
              <DetailList items={metaItems} />
            </details>

            </>}
            </>}
            <details id="project-usage" tabIndex={-1} className="scroll-mt-24 bg-enterprise-surface p-4" open={!fresh || window.location.hash === '#project-usage'}>
              <summary className="cursor-pointer font-semibold">{t('studio.usage')}</summary>
              <UsageCard orgId={activeOrgId!} projectId={projectId} />
            </details>

            {(!fresh || !!deliveriesQ.data?.length || deliveriesQ.isError) && <div id="project-delivery" tabIndex={-1} className="scroll-mt-24 border-b border-enterprise-border">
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
                                {projectDeployments.map((d) => (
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
                                {projectRuns.map((r) => (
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
                <div className="p-4"><ListSkeleton count={2} /></div>
              ) : deliveriesQ.isError ? (
                <div className="p-4">
                  <ListError message={formatApiError(deliveriesQ.error, t('projects.errors.failedToLoad'))} onRetry={() => void deliveriesQ.refetch()} />
                </div>
              ) : (deliveriesQ.data ?? []).length === 0 ? (
                <div className="p-4"><ListEmpty illustration="generic" title={t('projects.deliveries.empty')} /></div>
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
            </div>}
          </>
        ) : (
          <div className="p-4"><ListEmpty illustration="generic" title={t('projects.detail.notFound')} /></div>
        )}
      </div>
    </BlueprintShell>
  )
}

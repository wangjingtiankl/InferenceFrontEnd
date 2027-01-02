import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ChevronDown, FolderKanban } from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonClasses } from '@/components/ui/button'
import { useOrgGuard } from '@/components/OrgGuard'
import { useOrgQuery } from '@/lib/queries'
import { useVersionModelDisplay } from '@/lib/modelDisplay'
import { fetchDeployments, deploymentsKeys } from '@/lib/resources/deployments'
import { fetchDatasets, datasetsKeys } from '@/lib/resources/datasets'
import { fetchModels, fetchModelVersions, modelsKeys } from '@/lib/resources/models'
import { findTrainableBase } from './dashboard/baseReadiness'
import { fetchEvalRuns, evalsKeys } from '@/lib/resources/evals'
import { DEPLOYMENT_POLL_MS, EVAL_POLL_MS, TRAINING_POLL_MS } from '@/lib/constants'
import { isDeploymentPollable, isEvalActive, isTrainingActive } from '@/lib/states'
import { fetchTrainingJobs, fetchTrainingLimits, trainingKeys } from '@/lib/resources/training'
import { contractsKeys, fetchBalance, fetchBalanceEntries } from '@/lib/resources/contracts'
import { announcementsKeys, fetchPublicAnnouncements } from '@/lib/resources/announcements'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { PageHeader } from '@/components/PageHeader'
import { GlanceGrid } from './dashboard/GlanceGrid'
import { UpdatesSection } from './dashboard/UpdatesSection'
import { WorkflowGrid } from './dashboard/WorkflowGrid'
import { ActiveOpsPanel } from './dashboard/ActiveOpsPanel'
import { NextStepStrip } from './dashboard/NextStepStrip'
import { FirstTrainGuide } from './dashboard/FirstTrainGuide'
import { fetchProjects, projectsKeys } from '@/lib/resources/projects'

export function Dashboard() {
  const { t } = useTranslation()
  const orgGuard = useOrgGuard({ titleKey: 'dashboard.noOrgTitle', descKey: 'dashboard.noOrgDesc' })
  const [showWorkflowGrid, setShowWorkflowGrid] = useState(false)

  const deployments = useOrgQuery(
    deploymentsKeys.list,
    (orgId) => fetchDeployments(orgId),
    {
      retry: 1, refetchOnWindowFocus: false,
      pollWhile: page => page?.deployments.some(d => isDeploymentPollable(d.state)) ?? false,
      pollMs: DEPLOYMENT_POLL_MS,
    },
  )

  const modelsQ = useOrgQuery(
    modelsKeys.list,
    (orgId) => fetchModels(orgId),
    { retry: 1, refetchOnWindowFocus: false },
  )

  const versionedModels = (modelsQ.data?.models ?? []).filter((m) => m.defaultVersionId != null)

  const datasetsQ = useOrgQuery(
    datasetsKeys.list,
    (orgId) => fetchDatasets(orgId),
    { retry: 1, refetchOnWindowFocus: false },
  )

  const jobsQ = useOrgQuery(
    trainingKeys.jobs,
    (orgId) => fetchTrainingJobs(orgId),
    {
      retry: 1, refetchOnWindowFocus: false,
      pollWhile: page => page?.jobs.some(j => isTrainingActive(j.state)) ?? false,
      pollMs: TRAINING_POLL_MS,
    },
  )

  const evalsQ = useOrgQuery(
    evalsKeys.runs,
    (orgId) => fetchEvalRuns(orgId),
    {
      retry: 1,
      refetchOnWindowFocus: false,
      pollWhile: (page) => (page?.runs ?? []).some((run) => isEvalActive(run.state)),
      pollMs: EVAL_POLL_MS,
    },
  )

  const limitsQ = useOrgQuery(
    trainingKeys.limits,
    (orgId) => fetchTrainingLimits(orgId),
    { retry: 1, refetchOnWindowFocus: false },
  )

  const balanceQ = useOrgQuery(
    contractsKeys.balance,
    (orgId) => fetchBalance(orgId),
    { retry: 1, refetchOnWindowFocus: false },
  )
  const balanceEntriesQ = useOrgQuery(
    contractsKeys.entries(balanceQ.data?.balance?.id ?? 'none'),
    (orgId) => fetchBalanceEntries(orgId, balanceQ.data!.balance!.id),
    { enabled: !!balanceQ.data?.balance, retry: 1, refetchOnWindowFocus: false },
  )

  const announcementsQ = useQuery({
    queryKey: announcementsKeys.public,
    queryFn: fetchPublicAnnouncements,
    staleTime: 5 * 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  })

  const deploymentsList = deployments.data?.deployments ?? []
  const jobs = jobsQ.data?.jobs ?? []
  const evalRuns = evalsQ.data?.runs ?? []
  const names = useVersionModelDisplay([
    ...jobs.filter(j => j.state === 'failed' || isTrainingActive(j.state)).map(j => j.baseVersionId),
    ...evalRuns.filter(r => r.state === 'failed' || isEvalActive(r.state)).map(r => r.candidateVersionId),
  ])
  const sources = [modelsQ, datasetsQ, jobsQ, evalsQ, deployments]
  const settled = sources.every(source => source.isSuccess)
  const showGuide = settled && !jobs.length && !evalRuns.length && !deploymentsList.length
  const versionedModelIds = versionedModels.map((m) => m.id)
  const baseReadyQ = useOrgQuery(
    modelsKeys.trainableBase(versionedModelIds),
    (orgId) => findTrainableBase(versionedModelIds, (modelId) => fetchModelVersions(orgId, modelId)),
    { enabled: showGuide, retry: 1, refetchOnWindowFocus: false },
  )
  const projects = useOrgQuery(projectsKeys.list, id => fetchProjects(id), { enabled: settled && !showGuide })
  if (orgGuard.state !== 'ready') {
    return <BlueprintShell><PageHeader titleKey="dashboard.title" />{orgGuard.node}</BlueprintShell>
  }

  const recent = [...jobs, ...evalRuns, ...deploymentsList].filter(r => 'projectId' in r && r.projectId).sort((a,b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))[0]
  const recentProject = recent && 'projectId' in recent ? projects.data?.find(p => p.id === recent.projectId) : null
  const failed = sources.filter(source => source.isError)
  return (
    <BlueprintShell className="desk-shell">
      <div className="desk-stack">
        <PageHeader titleKey="dashboard.title" actions={
          <Link to={recentProject ? `/projects/${recentProject.id}` : '/projects'} className={buttonClasses('outline', 'sm')}>
            <FolderKanban size={16} aria-hidden="true" />{recentProject ? t('studio.resume', { name: recentProject.name }) : t('nav.projects')}
          </Link>
        } />
        {failed.length || (showGuide && baseReadyQ.isError) ? (
          <div role="alert" className="desk-error">
            {t('dashboard.incomplete')}
            <button type="button" onClick={() => {
              for (const source of failed) void source.refetch()
              if (showGuide && baseReadyQ.isError) void baseReadyQ.refetch()
            }}>{t('common.retry')}</button>
          </div>
        ) : !settled ? (
          <div className="desk-loading" role="status">{t('common.loading')}</div>
        ) : showGuide ? (
          <FirstTrainGuide datasetsCount={datasetsQ.data?.datasets.length ?? 0} baseReady={baseReadyQ.data ?? null} />
        ) : (
          <ActiveOpsPanel deployments={deploymentsList} jobs={jobs} evalRuns={evalRuns} names={names}>
            <NextStepStrip models={modelsQ.data?.models ?? []} jobs={jobs} runs={evalRuns} deployments={deploymentsList} />
          </ActiveOpsPanel>
        )}
        {!settled && <ActiveOpsPanel deployments={deploymentsList} jobs={jobs} evalRuns={evalRuns} />}

        <GlanceGrid
          deployments={deployments}
          limitsQ={limitsQ}
          balanceQ={balanceQ}
          balanceEntriesQ={balanceEntriesQ}
          hasJobs={jobs.length > 0}
        />

        <UpdatesSection announcementsQ={announcementsQ} />

        <div className="flex items-center justify-between gap-3 py-2">
          <span className="h-px flex-1 border-t border-dashed border-enterprise-border" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setShowWorkflowGrid(!showWorkflowGrid)}
            aria-expanded={showWorkflowGrid}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 py-1 text-xs tracking-wide text-enterprise-muted transition-colors hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            <span>{t('dashboard.workflowHint', { defaultValue: '可单独使用，串起来价值更大' })}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${showWorkflowGrid ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
          <span className="h-px flex-1 border-t border-dashed border-enterprise-border" aria-hidden="true" />
        </div>

        {showWorkflowGrid ? (
          <WorkflowGrid
            modelsQ={modelsQ}
            datasetsQ={datasetsQ}
            jobsQ={jobsQ}
            evalsQ={evalsQ}
            deployments={deployments}
            versionedModels={versionedModels}
          />
        ) : null}

      </div>
    </BlueprintShell>
  )
}

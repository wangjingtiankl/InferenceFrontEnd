import { useState } from 'react'
import { useQuery, useQueries } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ChevronDown } from 'lucide-react'
import { useOrgGuard } from '@/components/OrgGuard'
import { useOrgQuery } from '@/lib/queries'
import { fetchDeployments, deploymentsKeys } from '@/lib/resources/deployments'
import { fetchDatasets, datasetsKeys } from '@/lib/resources/datasets'
import { fetchModels, fetchModelVersions, modelsKeys } from '@/lib/resources/models'
import { useOrg } from '@/stores/org'
import { isTrainableBase } from './training/constants'
import { fetchEvalRuns, evalsKeys } from '@/lib/resources/evals'
import { EVAL_POLL_MS } from '@/lib/constants'
import { isEvalActive } from '@/lib/states'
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
import { deriveNextStep, isReturningOrg } from './dashboard/nextStep'

export function Dashboard() {
  const { t } = useTranslation()
  const orgGuard = useOrgGuard({ titleKey: 'dashboard.noOrgTitle', descKey: 'dashboard.noOrgDesc' })
  const [workflowOverride, setWorkflowOverride] = useState<boolean | null>(null)

  const deployments = useOrgQuery(
    deploymentsKeys.list,
    (orgId) => fetchDeployments(orgId),
    { retry: 1, refetchOnWindowFocus: false },
  )

  const modelsQ = useOrgQuery(
    modelsKeys.list,
    (orgId) => fetchModels(orgId),
    { retry: 1, refetchOnWindowFocus: false },
  )

  const versionedModels = (modelsQ.data?.models ?? []).filter((m) => m.defaultVersionId != null)
  const activeOrgId = useOrg((s) => s.activeOrgId)
  const versionChecks = useQueries({
    queries: versionedModels.slice(0, 5).map((m) => ({
      queryKey: modelsKeys.versions(m.id)(activeOrgId),
      queryFn: () => fetchModelVersions(activeOrgId as string, m.id),
      enabled: !!activeOrgId,
      retry: 1,
      refetchOnWindowFocus: false,
    })),
  })
  const baseReady: boolean | null =
    modelsQ.isLoading || versionChecks.some((q) => q.isLoading)
      ? null
      : versionChecks.some((q) =>
          (q.data ?? []).some(
            (v) =>
              (v as unknown as Record<string, unknown>).lifecycleState === 'available' &&
              isTrainableBase((v as unknown as Record<string, unknown>).detectionResult),
          ),
        )

  const datasetsQ = useOrgQuery(
    datasetsKeys.list,
    (orgId) => fetchDatasets(orgId),
    { retry: 1, refetchOnWindowFocus: false },
  )

  const jobsQ = useOrgQuery(
    trainingKeys.jobs,
    (orgId) => fetchTrainingJobs(orgId, { limit: '20' }),
    { retry: 1, refetchOnWindowFocus: false },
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

  if (orgGuard.state !== 'ready') {
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
          <PageHeader titleKey="dashboard.title" />
        </div>
        {orgGuard.node}
      </BlueprintShell>
    )
  }

  const deploymentsList = deployments.data?.deployments ?? []
  const jobs = jobsQ.data?.jobs ?? []
  const evalRuns = evalsQ.data?.runs ?? []

  const counts = {
    models: modelsQ.data?.models.length ?? 0,
    versionedModels: versionedModels.length,
    datasets: datasetsQ.data?.datasets.length ?? 0,
    jobs: jobs.length,
    evalRuns: evalRuns.length,
    deployments: deploymentsList.length,
  }
  const settled =
    !deployments.isLoading &&
    !modelsQ.isLoading &&
    !datasetsQ.isLoading &&
    !jobsQ.isLoading &&
    !evalsQ.isLoading
  const anyError =
    deployments.isError || modelsQ.isError || datasetsQ.isError || jobsQ.isError || evalsQ.isError
  const showGuide = settled && !anyError && counts.jobs === 0 && counts.evalRuns === 0
  const showNextStep = settled && !anyError && !showGuide
  const isActiveOrg = settled && isReturningOrg(counts)
  const showWorkflowGrid = workflowOverride ?? (settled ? !isActiveOrg : true)

  return (
    <BlueprintShell>
      <div className="space-y-0">
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
          <PageHeader titleKey="dashboard.title" />
        </div>

        {showNextStep ? <NextStepStrip step={deriveNextStep(counts)} /> : null}

        {showGuide ? <FirstTrainGuide datasetsCount={counts.datasets} baseReady={baseReady} /> : null}

        <ActiveOpsPanel deployments={deploymentsList} jobs={jobs} evalRuns={evalRuns} hideQuickActions={showGuide} />

        <GlanceGrid
          deployments={deployments}
          limitsQ={limitsQ}
          balanceQ={balanceQ}
          balanceEntriesQ={balanceEntriesQ}
          hasJobs={jobs.length > 0}
        />

        <UpdatesSection announcementsQ={announcementsQ} />

        <div className="flex items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-bg px-4 py-2.5">
          <span className="h-px flex-1 border-t border-dashed border-enterprise-border" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setWorkflowOverride(!showWorkflowGrid)}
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

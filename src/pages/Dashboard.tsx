import { useQueries, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrgGuard } from '@/components/OrgGuard'
import { useOrg } from '@/stores/org'
import { useOrgQuery } from '@/lib/queries'
import { fetchDeployments, deploymentsKeys } from '@/lib/resources/deployments'
import { fetchDatasets, datasetsKeys } from '@/lib/resources/datasets'
import { fetchModels, fetchModelVersions, modelsKeys } from '@/lib/resources/models'
import { fetchEvalRuns, evalsKeys } from '@/lib/resources/evals'
import { EVAL_POLL_MS } from '@/lib/constants'
import { isEvalActive } from '@/lib/states'
import { fetchTrainingJobs, fetchTrainingLimits, trainingKeys } from '@/lib/resources/training'
import { contractsKeys, fetchBalance, fetchBalanceEntries } from '@/lib/resources/contracts'
import { announcementsKeys, fetchPublicAnnouncements } from '@/lib/resources/announcements'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { PageHeader } from '@/components/PageHeader'
import { TuningIncrementCard } from './dashboard/cards'
import { GlanceGrid } from './dashboard/GlanceGrid'
import { UpdatesSection } from './dashboard/UpdatesSection'
import { WorkflowGrid } from './dashboard/WorkflowGrid'

export function Dashboard() {
  const { t } = useTranslation()
  const orgGuard = useOrgGuard({ titleKey: 'dashboard.noOrgTitle', descKey: 'dashboard.noOrgDesc' })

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

  const activeOrgId = useOrg((s) => s.activeOrgId)
  const versionedModels = (modelsQ.data?.models ?? []).filter((m) => m.defaultVersionId != null)
  const versionChecks = useQueries({
    queries: versionedModels.map((m) => ({
      queryKey: modelsKeys.versions(m.id)(activeOrgId),
      queryFn: () => fetchModelVersions(activeOrgId!, m.id),
      enabled: !!activeOrgId,
      retry: 1,
      refetchOnWindowFocus: false,
    })),
  })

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
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader titleKey="dashboard.title" />
        </div>
        {orgGuard.node}
      </BlueprintShell>
    )
  }

  const jobs = jobsQ.data?.jobs ?? []

  const completedJob = jobs.find((j) => String((j as unknown as Record<string, unknown>).state) === 'completed') as unknown as Record<string, unknown> | undefined
  const incrementVisible = !!completedJob
  const completedMetrics = (() => {
    if (!completedJob) return null
    const r = completedJob as Record<string, unknown>
    const m = (r.metrics ?? r.evaluation ?? r.resultMetrics ?? r.result) as Record<string, unknown> | undefined
    if (!m || typeof m !== 'object') return null
    const before = (m.before as number | undefined) ?? (m.baselineAccuracy as number | undefined) ?? (m.accuracyBefore as number | undefined)
    const after = (m.after as number | undefined) ?? (m.finalAccuracy as number | undefined) ?? (m.accuracyAfter as number | undefined)
    const lossBefore = (m.lossBefore as number | undefined) ?? (m.baselineLoss as number | undefined)
    const lossAfter = (m.lossAfter as number | undefined) ?? (m.finalLoss as number | undefined)
    const hasAcc = typeof before === 'number' && typeof after === 'number'
    const hasLoss = typeof lossBefore === 'number' && typeof lossAfter === 'number'
    if (!hasAcc && !hasLoss) return null
    return { before, after, lossBefore, lossAfter, hasAcc, hasLoss }
  })()

  return (
    <BlueprintShell>
      <div className="space-y-0">
      <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
        <PageHeader titleKey="dashboard.title" />
      </div>

      <GlanceGrid
        deployments={deployments}
        limitsQ={limitsQ}
        balanceQ={balanceQ}
        balanceEntriesQ={balanceEntriesQ}
        hasJobs={jobs.length > 0}
      />

      <UpdatesSection announcementsQ={announcementsQ} />

      <div className="flex items-center gap-3 border-b border-enterprise-border bg-enterprise-bg px-4 py-3">
        <span className="h-px flex-1 border-t border-dashed border-enterprise-border" aria-hidden="true" />
        <span className="shrink-0 text-center text-xs tracking-wide text-enterprise-muted">{t('dashboard.workflowHint', { defaultValue: '可单独使用，串起来价值更大' })}</span>
        <span className="h-px flex-1 border-t border-dashed border-enterprise-border" aria-hidden="true" />
      </div>

      <WorkflowGrid
        modelsQ={modelsQ}
        datasetsQ={datasetsQ}
        jobsQ={jobsQ}
        evalsQ={evalsQ}
        deployments={deployments}
        versionedModels={versionedModels}
        versionChecks={versionChecks}
      />

      {incrementVisible ? (
        <div className="border-b border-enterprise-border">
          <TuningIncrementCard jobId={completedJob?.id} metrics={completedMetrics} />
        </div>
      ) : null}
      </div>
    </BlueprintShell>
  )
}

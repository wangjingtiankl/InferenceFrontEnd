import { useState } from 'react'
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
import { fetchInferenceUsage, fetchTrainingUsage, billingKeys } from '@/lib/resources/billing'
import { contractsKeys, fetchBalance, fetchBalanceEntries } from '@/lib/resources/contracts'
import { announcementsKeys, fetchPublicAnnouncements } from '@/lib/resources/announcements'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { PageHeader } from '@/components/PageHeader'
import { TuningIncrementCard } from './dashboard/cards'
import { GlanceGrid } from './dashboard/GlanceGrid'
import { UpdatesSection } from './dashboard/UpdatesSection'
import { WorkflowGrid } from './dashboard/WorkflowGrid'

function monthRangeIso(now: Date): { start: string; end: string; label: string } {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0)).toISOString()
  const end = now.toISOString()
  const label = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`
  return { start, end, label }
}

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
  // 版本就绪 = lifecycleState==='available'（ADR-0051：hub 权重常驻 hub，没有 Pin 中间态）——
  // 模型列表行没有版本字段，只能对已有版本的模型逐个读 versions（≤ 列表上限 20，与详情页共享缓存）。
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

  // 评测卡在仪表板也要轮询 —— Eval 页卸载后该 key 没有别的观察者，active 徽会停在旧状态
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

  // The billing month is the month this page mounted in: a render-time clock
  // read would drift mid-session, and useMemo is only a cache hint, not a
  // guarantee that the value is computed once.
  const [month] = useState(() => monthRangeIso(new Date()))
  const billing = useOrgQuery(
    billingKeys.inferenceMonth(month.label),
    (orgId) => fetchInferenceUsage(orgId, month.start, month.end),
    { retry: 1, refetchOnWindowFocus: false },
  )

  const trainingBilling = useOrgQuery(
    billingKeys.training(month.start, month.end),
    (orgId) => fetchTrainingUsage(orgId, month.start, month.end),
    { retry: 1, refetchOnWindowFocus: false },
  )

  // 计量条数据源：训练并发上限（后端 /training/limits 与 launch 同一解析路径）
  const limitsQ = useOrgQuery(
    trainingKeys.limits,
    (orgId) => fetchTrainingLimits(orgId),
    { retry: 1, refetchOnWindowFocus: false },
  )

  // 合约余额条 — 仅 committed org 有余额行；总额=信用分录之和（Contracts.tsx 同款两段查询）
  const balanceQ = useOrgQuery(
    contractsKeys.balance,
    (orgId) => fetchBalance(orgId),
    { retry: 1, refetchOnWindowFocus: false },
  )
  const balanceEntriesQ = useOrgQuery(
    contractsKeys.entries(balanceQ.data?.id ?? 'none'),
    (orgId) => fetchBalanceEntries(orgId, balanceQ.data!.id),
    { enabled: !!balanceQ.data, retry: 1, refetchOnWindowFocus: false },
  )

  // 平台公告板 — 非 org 资源：plain tuple key + 裸 useQuery，
  // 登录态下与 Landing 共享同一缓存。天级内容，staleTime 给足不轮询。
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
  // derive metrics if present (TrainingJob may carry metrics/evaluation; fallback to no fake data)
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
      {/* 全局健康探针由 Layout 顶栏 HealthProbe 承担 —— 页内不再重复渲染 */}
      <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
        <PageHeader titleKey="dashboard.title" />
      </div>

      <GlanceGrid
        deployments={deployments}
        billing={billing}
        trainingBilling={trainingBilling}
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

      {/* 步骤卡 = 真实任务路径（导入模型 → 数据 → 训练 → 评测 → 部署 → 集成），
          与侧栏 workflow 组同序；lg 三列两行，dashedAfter 只连同行相邻卡（③⑥不收边）。 */}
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

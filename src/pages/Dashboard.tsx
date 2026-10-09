import * as React from 'react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQueries, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrgGuard } from '@/components/OrgGuard'
import { useOrg } from '@/stores/org'
import { formatApiError } from '@/lib/api'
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
import {
  announcementActionPath,
  announcementTitle,
  announcementsKeys,
  fetchPublicAnnouncements,
} from '@/lib/resources/announcements'
import { Badge, humanStateLabel, stateBadge, stateColorHex } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { formatCount, formatPrice } from '@/lib/format'
import { formatRelativeTimeLocale, shortId } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { PageHeader } from '@/components/PageHeader'
import { useCountUp } from '@/lib/use-count-up'

// 六步工作流 CTA 同一层级 —— 并列步骤统一 secondary 描边风格，不再混用实心/幽灵/虚线
const stepCtaClass =
  'inline-flex min-h-9 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-sm font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg'

function monthRangeIso(now: Date): { start: string; end: string; label: string } {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0)).toISOString()
  const end = now.toISOString()
  const label = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`
  return { start, end, label }
}

function CapabilityCard({
  index,
  title,
  desc,
  status,
  hint,
  children,
  action,
  example,
  dashedAfter,
}: {
  index: string
  title: string
  desc: string
  status?: React.ReactNode
  hint?: string
  children?: React.ReactNode
  action?: React.ReactNode
  example?: string
  dashedAfter?: boolean
}) {
  return (
    <BlueprintGridCell className="relative bg-enterprise-surface p-6 flex flex-col min-h-[200px] motion-reduce:transition-none">
      <div className="flex items-center gap-2">
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-bg font-mono text-xs font-bold text-enterprise-text">
          {index}
        </span>
        <h3 className="text-sm font-semibold tracking-tight text-enterprise-text">{title}</h3>
      </div>
      {/* desc 归一化为两行槽位 —— 各卡描述行数不同不再带歪徽章/统计行落点 */}
      <p className="mt-1 min-h-10 text-xs leading-5 text-enterprise-muted">{desc}</p>
      {hint ? <p className="mt-1 text-xs leading-4 text-enterprise-subtle">{hint}</p> : null}
      {/* 固定行槽：标题/描述/状态区/按钮四行对齐 — 状态区占位避免卡片间参差 */}
      <div className="mt-4 flex-1 space-y-3">
        {status ? (
          <div className="flex min-h-[28px] flex-wrap items-center gap-2">{status}</div>
        ) : (
          <div className="min-h-[28px]" aria-hidden="true" />
        )}
        {children}
      </div>
      {action ? <div className="mt-auto pt-4">{action}</div> : null}
      {example ? <p className="mt-3 text-xs leading-4 text-enterprise-subtle">{example}</p> : null}
      {dashedAfter ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-1/2 hidden h-px w-4 translate-x-1/2 border-t border-dashed border-enterprise-border lg:block"
        />
      ) : null}
    </BlueprintGridCell>
  )
}

type TuningMetrics = {
  before?: number
  after?: number
  lossBefore?: number
  lossAfter?: number
  hasAcc: boolean
  hasLoss: boolean
}

// UsageMeter — label + mini bar + `used / limit` quota row. Neutral fill until
// it matters: >=0.8 → warning, >=1 → danger. `limit: null` → numbers only.
function UsageMeter({
  label,
  used,
  limit,
  format = (n: number) => String(n),
  hint,
}: {
  label: string
  used: number
  limit: number | null
  format?: (n: number) => string
  hint?: string
}) {
  const ratio = limit && limit > 0 ? Math.min(1, used / limit) : 0
  const fill = limit && ratio >= 1 ? 'bg-enterprise-danger' : limit && ratio >= 0.8 ? 'bg-enterprise-warning' : 'bg-enterprise-text'
  return (
    <div className="space-y-1.5" title={hint}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="truncate text-xs font-medium tracking-tight text-enterprise-muted">{label}</span>
        <span className="shrink-0 font-mono text-xs tabular-nums text-enterprise-text">
          {format(used)}
          {limit != null ? <span className="text-enterprise-subtle"> / {format(limit)}</span> : null}
        </span>
      </div>
      {limit != null ? (
        <div
          role="progressbar"
          aria-valuenow={used}
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-label={label}
          className="h-1 w-full bg-enterprise-border"
        >
          <div
            className={`h-full w-full origin-left motion-safe:transition-transform motion-safe:duration-slow ${fill}`}
            style={{ transform: `scaleX(${ratio})` }}
          />
        </div>
      ) : null}
    </div>
  )
}

// 调优增量卡 — 数字滚动 hook 必须住在自己的组件里：Dashboard 主体在 activeOrgId
// 早退 return 之后不能再挂 hook（rules of hooks）。before 保持静态，只有 after 与
// delta 滚动；两者同一条 easeOutCubic 曲线，动画任意时刻互相自洽。
function TuningIncrementCard({ jobId, metrics }: { jobId?: unknown; metrics: TuningMetrics | null }) {
  const { t } = useTranslation()
  const afterPct = useCountUp(metrics?.hasAcc ? Math.round((metrics.after ?? 0) * 100) : 0)
  const deltaPct = useCountUp(metrics?.hasAcc ? Math.round(((metrics.after ?? 0) - (metrics.before ?? 0)) * 100) : 0)
  return (
    <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
      <BlueprintGridCell className="bg-enterprise-surface p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold tracking-tight text-enterprise-text">{t('dashboard.increment.title', { defaultValue: '调优效果增量' })}</h3>
          <Badge variant="success" className="font-mono text-xs">{t('dashboard.increment.completed', { defaultValue: '已完成' })}</Badge>
        </div>
        <p className="mt-1 text-xs leading-5 text-enterprise-muted">
          {t('dashboard.increment.basedOn', { defaultValue: '基于最新已完成任务' })}{' '}
          {jobId != null && String(jobId) !== '' ? (
            <Link
              to={`/training/${String(jobId)}`}
              title={String(jobId)}
              className="break-all font-mono font-medium text-enterprise-text underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {String(jobId)}
            </Link>
          ) : null}
        </p>
        {metrics?.hasAcc ? (
          <div className="mt-4 flex flex-wrap items-center gap-3 font-mono text-sm">
            <span className="inline-flex items-center gap-2 rounded-full border border-enterprise-border bg-enterprise-bg px-3 py-1.5">
              <span className="text-enterprise-muted">
                <span className="font-sans">{t('dashboard.increment.before', { defaultValue: '调优前' })}</span> {Math.round((metrics.before ?? 0) * 100)}%
              </span>
              <span className="text-enterprise-subtle">→</span>
              <span className="font-semibold text-enterprise-text">
                <span className="font-sans">{t('dashboard.increment.after', { defaultValue: '调优后' })}</span> {afterPct}%
              </span>
              <span className="rounded-full bg-enterprise-success px-1.5 py-0.5 text-xs font-bold text-white">
                {t('dashboard.increment.delta', { defaultValue: '+{{n}}%', n: deltaPct })}
              </span>
            </span>
            {metrics.hasLoss ? (
              <span className="font-mono text-xs text-enterprise-subtle">
                {t('dashboard.increment.lossFallback', {
                  defaultValue: 'loss ↓ {{before}}→{{after}}',
                  before: String(metrics.lossBefore),
                  after: String(metrics.lossAfter),
                })}
              </span>
            ) : null}
          </div>
        ) : metrics?.hasLoss ? (
          <div className="mt-4 font-mono text-xs text-enterprise-subtle">
            {t('dashboard.increment.lossFallback', {
              defaultValue: 'loss ↓ {{before}}→{{after}}',
              before: String(metrics.lossBefore),
              after: String(metrics.lossAfter),
            })}
          </div>
        ) : (
          <p className="mt-4 text-xs leading-5 text-enterprise-muted">
            {t('dashboard.increment.noMetrics', { defaultValue: '暂无评测数据 · 完成后将展示准确率提升' })}
          </p>
        )}
      </BlueprintGridCell>
    </BlueprintGrid>
  )
}

export function Dashboard() {
  const { t } = useTranslation()
  const { locale } = useLocale()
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
  // 「权重已入平台存储」只落在 ModelVersion 上（hub 版本 stagedAt=null 即权重仍在 hub，
  // 与后端 409 VERSION_NOT_STAGED 判定同款谓词）——模型列表行没有版本字段，
  // 只能对已有版本的模型逐个读 versions（≤ 列表上限 20，与详情页共享缓存）。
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

  const month = useMemo(() => monthRangeIso(new Date()), [])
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

  // 平台公告板 — 非 org 资源：plain tuple key + 裸 useQuery（systemKeys 惯例），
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

  // 异步三件套之一 — 所有状态位统一 pulsing badge 占位；错误 chip 一律附 retry
  const loadingBadge = (
    <Badge variant="outline" aria-busy="true" className="motion-safe:animate-pulse">{t('common.loading')}</Badge>
  )
  const errorChip = (error: unknown, refetch: () => void) => (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="font-mono text-xs text-enterprise-danger">{formatApiError(error, String(error))}</span>
      <Button variant="outline" size="sm" className="h-7 px-3 text-xs" onClick={refetch}>
        {t('common.retry')}
      </Button>
    </span>
  )

  const models = modelsQ.data?.models ?? []
  const datasets = datasetsQ.data?.datasets ?? []
  const jobs = jobsQ.data?.jobs ?? []
  const evalRuns = evalsQ.data?.runs ?? []
  const deploymentsList = deployments.data?.deployments ?? []

  // ① models —— 生命周期真正的第一步是上传模型（注册 + 权重/Hub 导入在模型页完成）。
  // 就绪 = 存在训练/部署可用的版本：与后端 409 VERSION_NOT_AVAILABLE / VERSION_NOT_STAGED
  // 同款谓词 —— lifecycleState==='available' 且权重已入平台存储（source!=hub 或已 pin）。
  // 模型壳（无版本）→ 待上传；全是未 pin 的 hub 版本 → 权重待 Pin；其余（校验中/失败/弃用）→ 无可用版本。
  const hasModels = models.length > 0
  const versionsSettled = versionChecks.every((q) => !q.isPending)
  const hasUploadedModel = versionedModels.some((_, i) =>
    (versionChecks[i]?.data ?? []).some(
      (v) => v.lifecycleState === 'available' && (v.source !== 'hub' || v.stagedAt != null),
    ),
  )
  // 待 Pin 只数「available 但未 staged」的 hub 版本 —— pin 只回写 stagedAt，
  // 救不回 failed/deprecated/validating 的版本，给它们推 Pin 是空动作。
  const hasUnpinned = versionedModels.some((_, i) =>
    (versionChecks[i]?.data ?? []).some(
      (v) => v.lifecycleState === 'available' && v.source === 'hub' && v.stagedAt == null,
    ),
  )
  const versionErr = versionChecks.find((q) => q.isError)
  const modelsStatus = modelsQ.isLoading ? (
    loadingBadge
  ) : modelsQ.isError ? (
    errorChip(modelsQ.error, () => void modelsQ.refetch())
  ) : !hasModels ? null : versionedModels.length === 0 ? (
    <Badge variant="warning" className="font-mono text-xs">{t('dashboard.cards.modelAwaitingUpload', { defaultValue: '待上传权重' })}</Badge>
  ) : hasUploadedModel ? (
    <Badge variant="success" className="font-mono text-xs">{t('dashboard.cards.modelReady', { defaultValue: '已就绪' })}</Badge>
  ) : !versionsSettled ? (
    loadingBadge
  ) : versionErr ? (
    errorChip(versionErr.error, () => versionChecks.forEach((q) => void q.refetch()))
  ) : hasUnpinned ? (
    <Badge variant="warning" className="font-mono text-xs">{t('dashboard.cards.modelAwaitingPin', { defaultValue: '权重待 Pin' })}</Badge>
  ) : (
    <Badge variant="warning" className="font-mono text-xs">{t('dashboard.cards.modelNoUsable', { defaultValue: '暂无可用版本' })}</Badge>
  )

  const modelsAction = (
    <Link to="/models" className={stepCtaClass}>
      {t('empty.models.action', { defaultValue: '上传模型' })}
    </Link>
  )

  // ② datasets
  const hasDatasets = datasets.length > 0
  const datasetsStatus = datasetsQ.isLoading ? (
    loadingBadge
  ) : datasetsQ.isError ? (
    errorChip(datasetsQ.error, () => void datasetsQ.refetch())
  ) : hasDatasets ? (
    // 状态徽固定位 —— 计数并入下方 meta 行，不再一枚徽同时扛计数+状态
    <Badge variant="success" className="font-mono text-xs">{t('dashboard.datasets.ready', { defaultValue: '已就绪' })}</Badge>
  ) : null

  const datasetsAction = (
    <Link to="/datasets" className={stepCtaClass}>
      {t('empty.datasets.action', { defaultValue: '去上传' })}
    </Link>
  )

  // ③ training — 训练域状态词（failed → 训练失败），单一本地化徽章，不再文字+徽章+枚举三重表达
  const latestJob = jobs.length ? jobs[0] : null
  const latestJobState = latestJob ? String((latestJob as unknown as Record<string, unknown>).state ?? 'unknown') : null
  const hasJobs = jobs.length > 0
  const tuningStatus = jobsQ.isLoading ? (
    loadingBadge
  ) : jobsQ.isError ? (
    errorChip(jobsQ.error, () => void jobsQ.refetch())
  ) : hasJobs && latestJobState ? (
    (() => {
      const h = humanStateLabel(latestJobState, { t, domain: 'training' })
      return (
        <>
          <Badge variant={stateBadge(latestJobState)} title={latestJobState} className="font-mono text-xs">
            {h.label}
          </Badge>
          {h.hint ? (
            <Link
              to="/training"
              className="inline-flex min-h-[28px] items-center text-xs text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text"
            >
              {h.hint}
            </Link>
          ) : null}
        </>
      )
    })()
  ) : null

  const tuningAction = (
    <div className="flex flex-wrap items-center gap-2">
      <Link to="/training" className={stepCtaClass}>
        {t('empty.training.action', { defaultValue: '去调优' })}
      </Link>
    </div>
  )

  // ④ eval —— 最新评测运行状态（eval 域分词：failed → 评测失败）
  const latestRun = evalRuns.length ? evalRuns[0] : null
  const latestRunState = latestRun ? String(latestRun.state ?? 'unknown') : null
  const hasRuns = evalRuns.length > 0
  const evalsStatus = evalsQ.isLoading ? (
    loadingBadge
  ) : evalsQ.isError ? (
    errorChip(evalsQ.error, () => void evalsQ.refetch())
  ) : hasRuns && latestRunState ? (
    (() => {
      const h = humanStateLabel(latestRunState, { t, domain: 'eval' })
      return (
        <>
          <Badge variant={stateBadge(latestRunState, 'eval')} title={latestRunState} className="font-mono text-xs">
            {h.label}
          </Badge>
          {h.hint ? (
            <Link
              to="/eval"
              className="inline-flex min-h-[28px] items-center text-xs text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text"
            >
              {h.hint}
            </Link>
          ) : null}
        </>
      )
    })()
  ) : null

  const evalsAction = (
    <Link to="/eval" className={stepCtaClass}>
      {t('empty.evals.action', { defaultValue: '去评测' })}
    </Link>
  )

  // ⑤ deployments
  const latestDep = deploymentsList.length ? deploymentsList[0] : null
  const latestDepState = latestDep ? String((latestDep as unknown as Record<string, unknown>).state ?? 'unknown') : null
  const hasDeps = deploymentsList.length > 0
  const deployStatus = deployments.isLoading ? (
    loadingBadge
  ) : deployments.isError ? (
    errorChip(deployments.error, () => void deployments.refetch())
  ) : hasDeps && latestDepState ? (
    (() => {
      const h = humanStateLabel(latestDepState, { t, domain: 'deployment' })
      return (
        <>
          <Badge variant={stateBadge(latestDepState)} title={latestDepState} className="font-mono text-xs">
            {h.label}
          </Badge>
          {h.hint && latestDep?.id ? (
            <Link
              to={`/deployments/${String(latestDep.id)}`}
              className="inline-flex min-h-[28px] items-center text-xs text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text"
            >
              {h.hint}
            </Link>
          ) : null}
        </>
      )
    })()
  ) : null

  const deployAction = (
    <Link to="/deployments" className={stepCtaClass}>
      {t('empty.deployments.action', { defaultValue: '去上线' })}
    </Link>
  )

  // ⑥ playground —— 依赖上游部署：失败时本步是被阻塞（⑤已报警），不再渲染第二个红色失败徽
  const hasReady = deploymentsList.some((d) => {
    const s = String((d as unknown as Record<string, unknown>).state ?? '')
    return s === 'ready' || s === 'idle'
  })
  const playgroundBlocked = hasDeps && !hasReady && latestDepState === 'failed'
  const playgroundStatus = deployments.isLoading ? (
    loadingBadge
  ) : deployments.isError ? (
    errorChip(deployments.error, () => void deployments.refetch())
  ) : hasReady ? (
    <>
      <span className="h-2 w-2 rounded-full bg-enterprise-success motion-safe:animate-pulse" aria-hidden="true" />
      <span className="text-xs font-medium text-enterprise-success">{t('dashboard.playground.readyLabel', { defaultValue: '可用 · 可调用' })}</span>
    </>
  ) : playgroundBlocked ? (
    <Badge variant="secondary" className="font-mono text-xs">
      {t('dashboard.playground.blockedLabel', { defaultValue: '等待部署恢复' })}
    </Badge>
  ) : hasDeps ? (
    (() => {
      const s = latestDepState ?? 'unknown'
      const h = humanStateLabel(s, { t, domain: 'deployment' })
      return (
        <Badge variant={stateBadge(s)} title={s} className="font-mono text-xs">
          {h.label}
        </Badge>
      )
    })()
  ) : null

  const playgroundAction = playgroundBlocked ? (
    <Link to="/deployments" className={stepCtaClass}>
      {t('dashboard.actions.goDeploy', { defaultValue: '去部署' })}
    </Link>
  ) : (
    <Link to="/playground" className={stepCtaClass}>
      {t('empty.playground.action', { defaultValue: '去体验' })}
    </Link>
  )

  const monthlyGpuSeconds = billing.data?.usage.value
  const monthlyTrainingSeconds = trainingBilling.data?.usage.value

  // 合约余额条：总额 = credit 分录之和，used = 总额 − 剩余
  const balanceTotalCredit = (balanceEntriesQ.data ?? [])
    .filter((e) => e.direction === 'credit')
    .reduce((s, e) => s + e.amountCents, 0)
  const balanceUsedCents = Math.max(0, balanceTotalCredit - (balanceQ.data?.balanceCents ?? 0))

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

      {/* 一览 — org 一旦有活动数据、真实用量或任一数据源报错就置顶：左=部署实时状态，右=本月用量+计量条（参照 Vercel overview 的 Usage+Projects 双栏）。
          用量>0 时即便部署/任务已清空也要渲染 —— 本月 GPU·s 只在这里出现一次（底部条已删）。
          错误位也开门：limits/账单失败时面板不能整体缺席，否则账单入口和重试无处可点。 */}
      {hasDeps || hasJobs || limitsQ.data || limitsQ.isError || deployments.isError || billing.isError || trainingBilling.isError || (monthlyGpuSeconds ?? 0) > 0 || (monthlyTrainingSeconds ?? 0) > 0 ? (
        <BlueprintGrid cols={2} className="gap-px bg-enterprise-border border-0 border-b border-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold tracking-tight text-enterprise-text">
                {t('dashboard.glance.deployments', { defaultValue: '部署状态' })}
              </h3>
              <Link
                to="/deployments"
                className="inline-flex min-h-7 items-center text-xs font-medium text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
              >
                {t('dashboard.glance.viewAll', { defaultValue: '查看全部' })} <span aria-hidden="true">→</span>
              </Link>
            </div>
            {deployments.isError ? (
              <div className="mt-3">{errorChip(deployments.error, () => void deployments.refetch())}</div>
            ) : hasDeps ? (
              <ul className="mt-1 divide-y divide-enterprise-border">
                {deploymentsList.slice(0, 5).map((d) => {
                  const dr = d as unknown as Record<string, unknown>
                  const s = String(dr.state ?? 'unknown')
                  const h = humanStateLabel(s, { t, domain: 'deployment' })
                  const rel = formatRelativeTimeLocale(dr.createdAt, locale)
                  return (
                    <li key={String(dr.id)}>
                      <Link
                        to={`/deployments/${String(dr.id)}`}
                        className="group flex items-center gap-2.5 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                      >
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: stateColorHex(s) }} aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate font-mono text-sm text-enterprise-text group-hover:text-enterprise-indigo">
                          {String(dr.name ?? shortId(String(dr.id ?? '')))}
                        </span>
                        <span className="shrink-0 text-xs text-enterprise-muted">{h.label}</span>
                        <span className="hidden shrink-0 font-mono text-xs text-enterprise-subtle sm:inline">
                          {String(dr.gpuType ?? '—')}×{String(dr.gpuCount ?? '—')}
                        </span>
                        <span className="shrink-0 font-mono text-xs text-enterprise-subtle" title={rel.title}>{rel.label}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="mt-3 text-xs leading-5 text-enterprise-muted">
                {t('dashboard.glance.noDeployments', { defaultValue: '暂无部署' })}
              </p>
            )}
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold tracking-tight text-enterprise-text">
                {t('dashboard.glance.usage', { defaultValue: '本月用量' })}
              </h3>
              <Link
                to="/billing"
                className="inline-flex min-h-7 items-center text-xs font-medium text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
              >
                {t('dashboard.billing.viewBilling', { defaultValue: '查看账单' })} <span aria-hidden="true">→</span>
              </Link>
            </div>
            <div className="mt-2 space-y-2">
              {billing.isError ? (
                errorChip(billing.error, () => void billing.refetch())
              ) : (
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-xs text-enterprise-muted">{t('dashboard.glance.inference', { defaultValue: '推理' })}</span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-enterprise-text">
                    {billing.isLoading ? loadingBadge : `${formatCount(Math.round(monthlyGpuSeconds ?? 0), locale)} GPU·s`}
                  </span>
                </div>
              )}
              {trainingBilling.isError ? (
                errorChip(trainingBilling.error, () => void trainingBilling.refetch())
              ) : (
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-xs text-enterprise-muted">{t('dashboard.glance.training', { defaultValue: '训练' })}</span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-enterprise-text">
                    {trainingBilling.isLoading ? loadingBadge : `${formatCount(Math.round(monthlyTrainingSeconds ?? 0), locale)} GPU·s`}
                  </span>
                </div>
              )}
              {limitsQ.data ? (
                <>
                  <div className="!mt-3 h-px bg-enterprise-border" aria-hidden="true" />
                  <UsageMeter
                    label={t('dashboard.glance.meters.concurrency', { defaultValue: '训练并发' })}
                    used={limitsQ.data.concurrency.running}
                    limit={limitsQ.data.concurrency.limit}
                    hint={t('dashboard.glance.meters.concurrencyHint', { defaultValue: '单组织同时在跑的训练任务数上限' })}
                  />
                  {balanceQ.data && balanceTotalCredit > 0 ? (
                    <UsageMeter
                      label={t('dashboard.glance.meters.balance', { defaultValue: '合约余额' })}
                      used={balanceUsedCents}
                      limit={balanceTotalCredit}
                      format={(cents) => formatPrice(cents / 100, { locale })}
                      hint={t('dashboard.glance.meters.balanceHint', { defaultValue: '预付池已消耗 / 累计充值' })}
                    />
                  ) : null}
                </>
              ) : limitsQ.isError ? (
                // 计量条失败不能只静默缺席 —— 与本页其他错误行同款 errorChip + retry
                errorChip(limitsQ.error, () => void limitsQ.refetch())
              ) : null}
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      ) : null}

      {/* 最新动态 — 平台公告板（公开端点，与 Landing 顶条同源）。空列表整区隐藏：
          公告不是"本该有但为空"的资源，没有空态引导语义；错误位走本页 errorChip 惯例。 */}
      {announcementsQ.isLoading ? (
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4" aria-busy="true">
          <div className="space-y-2.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-5 w-2/3 bg-enterprise-raised motion-safe:animate-pulse" />
            ))}
          </div>
        </div>
      ) : announcementsQ.isError ? (
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          {errorChip(announcementsQ.error, () => void announcementsQ.refetch())}
        </div>
      ) : (announcementsQ.data?.length ?? 0) > 0 ? (
        <section
          role="region"
          aria-label={t('dashboard.updates.regionLabel', { defaultValue: '最新动态' })}
          className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold tracking-tight text-enterprise-text">
              {t('dashboard.updates.title', { defaultValue: '最新动态' })}
            </h3>
            <span className="font-mono text-xs text-enterprise-subtle">
              {t('dashboard.updates.count', { defaultValue: '{{count}} 条', count: announcementsQ.data!.length })}
            </span>
          </div>
          <ul className="mt-1 divide-y divide-enterprise-border">
            {announcementsQ.data!.slice(0, 5).map((item) => {
              const actionPath = announcementActionPath(item)
              const rel = formatRelativeTimeLocale(item.createdAt, locale)
              return (
                <li key={item.id} className="flex min-w-0 items-center gap-2.5 py-2">
                  <Badge
                    variant={item.kind === 'activity' ? 'info' : 'secondary'}
                    className="shrink-0 font-mono text-xs"
                  >
                    {t(`announcements.kind.${item.kind}`)}
                  </Badge>
                  <span className="min-w-0 flex-1 truncate text-sm text-enterprise-text">
                    {announcementTitle(item, locale)}
                  </span>
                  {actionPath ? (
                    <Link
                      to={actionPath}
                      className="hidden shrink-0 text-xs font-medium text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline"
                    >
                      {t('announcements.cta')}
                    </Link>
                  ) : null}
                  <span className="shrink-0 font-mono text-xs text-enterprise-subtle" title={rel.title}>
                    {rel.label}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      <div className="flex items-center gap-3 border-b border-enterprise-border bg-enterprise-bg px-4 py-3">
        <span className="h-px flex-1 border-t border-dashed border-enterprise-border" aria-hidden="true" />
        <span className="shrink-0 text-center text-xs tracking-wide text-enterprise-muted">{t('dashboard.workflowHint', { defaultValue: '可单独使用，串起来价值更大' })}</span>
        <span className="h-px flex-1 border-t border-dashed border-enterprise-border" aria-hidden="true" />
      </div>

      {/* 步骤卡 = 真实任务路径（上传模型 → 数据 → 训练 → 评测 → 部署 → 集成），
          与侧栏 workflow 组同序；lg 三列两行，dashedAfter 只连同行相邻卡（③⑥不收边）。 */}
      <BlueprintGrid cols={3} className="gap-px bg-enterprise-border border-0 border-b border-enterprise-border motion-list">
        <CapabilityCard
          index="①"
          title={t('dashboard.cards.modelTitle', { defaultValue: '上传模型' })}
          desc={t('dashboard.cards.modelDesc', { defaultValue: '第一步 — 上传权重文件或从 Hub 导入' })}
          status={modelsStatus}
          action={modelsAction}
          dashedAfter
        >
          {!modelsQ.isLoading && !modelsQ.isError && !hasModels ? (
            <div className="space-y-2">
              <p className="text-sm font-medium leading-5 text-enterprise-text">
                {t('empty.models.value', { defaultValue: '先把模型传上来 — 本地权重文件或 Hub 导入' })}
              </p>
              <p className="text-xs leading-4 text-enterprise-subtle">
                {t('empty.models.example', { defaultValue: '示例：qwen-7b.safetensors · 断点续传 · 自动校验' })}
              </p>
            </div>
          ) : hasModels ? (
            <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.cards.modelsSummary', { defaultValue: '共 {{count}} 个模型', count: formatCount(modelsQ.data?.total ?? models.length, locale) })}</p>
          ) : null}
        </CapabilityCard>

        <CapabilityCard
          index="②"
          title={t('dashboard.cards.dataPrepTitle', { defaultValue: '数据准备' })}
          desc={t('dashboard.cards.dataPrepDesc', { defaultValue: '上传你的客服对话，模型才会懂你的业务' })}
          status={datasetsStatus}
          action={datasetsAction}
          dashedAfter
        >
          {!datasetsQ.isLoading && !datasetsQ.isError && !hasDatasets ? (
            <div className="space-y-2">
              <p className="text-sm font-medium leading-5 text-enterprise-text">
                {t('empty.datasets.value', { defaultValue: '上传你的客服对话，模型才会懂你的业务' })}
              </p>
              <p className="text-xs leading-4 text-enterprise-subtle">
                {t('empty.datasets.example', { defaultValue: '示例：customer-1k.jsonl · 1,000 条对话' })}
              </p>
            </div>
          ) : hasDatasets ? (
            <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.cards.datasetsSummary', { defaultValue: '共 {{count}} 个数据集', count: formatCount(datasetsQ.data?.total ?? datasets.length, locale) })}</p>
          ) : null}
        </CapabilityCard>

        <CapabilityCard
          index="③"
          title={t('dashboard.cards.tuningTitle', { defaultValue: '模型调优' })}
          desc={t('dashboard.cards.tuningDesc', { defaultValue: '用你的数据让模型变聪明' })}
          status={tuningStatus}
          action={tuningAction}
        >
          {!jobsQ.isLoading && !jobsQ.isError && !hasJobs ? (
            <div className="space-y-2">
              <p className="text-sm font-medium leading-5 text-enterprise-text">
                {t('empty.training.value', { defaultValue: '用你的数据让模型变聪明，平均准确率 +9%' })}
              </p>
              <p className="text-xs leading-4 text-enterprise-subtle">
                {t('empty.training.example', { defaultValue: '示例：Qwen3.8-0.6B · 1k 样本 → loss 0.82→0.31' })}
              </p>
            </div>
          ) : hasJobs ? (
            <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.cards.jobsSummary', { defaultValue: '共 {{count}} 个任务', count: formatCount(jobsQ.data?.total ?? jobs.length, locale) })}</p>
          ) : null}
        </CapabilityCard>

        <CapabilityCard
          index="④"
          title={t('dashboard.cards.evalTitle', { defaultValue: '效果评测' })}
          desc={t('dashboard.cards.evalDesc', { defaultValue: '上线前跑一轮基准，效果心里有数' })}
          status={evalsStatus}
          action={evalsAction}
          dashedAfter
        >
          {!evalsQ.isLoading && !evalsQ.isError && !hasRuns ? (
            <div className="space-y-2">
              <p className="text-sm font-medium leading-5 text-enterprise-text">
                {t('empty.evals.value', { defaultValue: '跑一次基准，调优前后对比一目了然' })}
              </p>
              <p className="text-xs leading-4 text-enterprise-subtle">
                {t('empty.evals.example', { defaultValue: '示例：tuned vs base · acc 0.71 → 0.83' })}
              </p>
            </div>
          ) : hasRuns ? (
            <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.cards.evalsSummary', { defaultValue: '共 {{count}} 次评测', count: formatCount(evalsQ.data?.total ?? evalRuns.length, locale) })}</p>
          ) : null}
        </CapabilityCard>

        <CapabilityCard
          index="⑤"
          title={t('dashboard.cards.deployTitle', { defaultValue: '模型上线' })}
          desc={t('dashboard.cards.deployDesc', { defaultValue: '2分钟给你一个可调用的 API' })}
          status={deployStatus}
          action={deployAction}
          dashedAfter
        >
          {!deployments.isLoading && !deployments.isError && !hasDeps ? (
            <div className="space-y-2">
              <p className="text-sm font-medium leading-5 text-enterprise-text">
                {t('empty.deployments.value', { defaultValue: '选个模型，2分钟给你一个可调用的 API' })}
              </p>
              <p className="text-xs leading-4 text-enterprise-subtle">
                {t('empty.deployments.example', { defaultValue: '示例：qwen-7b · A100×1 · 2分钟就绪' })}
              </p>
            </div>
          ) : hasDeps ? (
            <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.cards.deploymentsSummary', { defaultValue: '共 {{count}} 个部署', count: formatCount(deployments.data?.total ?? deploymentsList.length, locale) })}</p>
          ) : null}
        </CapabilityCard>

        <CapabilityCard
          index="⑥"
          title={t('dashboard.cards.integrationTitle', { defaultValue: '应用集成' })}
          desc={t('dashboard.cards.integrationDesc', { defaultValue: '在线试试效果，满意再拿 Key 去生产' })}
          status={playgroundStatus}
          action={playgroundAction}
        >
          {!deployments.isLoading && !deployments.isError && !hasDeps ? (
            <div className="space-y-2">
              <p className="text-sm font-medium leading-5 text-enterprise-text">
                {t('empty.playground.value', { defaultValue: '在线试试效果，满意再拿 Key 去生产' })}
              </p>
              <p className="font-mono text-xs leading-4 text-enterprise-subtle">
                {t('empty.playground.example', { defaultValue: "示例：curl -H 'Authorization: Bearer sk-xxx' /v1/chat/completions" })}
              </p>
            </div>
          ) : hasReady ? (
            <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.playground.tryHint', { defaultValue: '就绪可调用 · 去演练场体验' })}</p>
          ) : playgroundBlocked ? (
            <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.playground.blockedHint', { defaultValue: '上游部署失败，恢复后即可体验' })}</p>
          ) : hasDeps ? (
            <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.playground.waitingHint', { defaultValue: '等待部署就绪' })}</p>
          ) : null}
        </CapabilityCard>
      </BlueprintGrid>

      {incrementVisible ? (
        <div className="border-b border-enterprise-border">
          <TuningIncrementCard jobId={completedJob?.id} metrics={completedMetrics} />
        </div>
      ) : null}
      </div>
    </BlueprintShell>
  )
}

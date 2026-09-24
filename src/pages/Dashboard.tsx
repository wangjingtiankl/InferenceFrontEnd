import * as React from 'react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { formatApiError } from '@/lib/api'
import { useOrgQuery } from '@/lib/queries'
import { fetchDeployments, deploymentsKeys } from '@/lib/resources/deployments'
import { fetchDatasets, datasetsKeys } from '@/lib/resources/datasets'
import { fetchTrainingJobs, fetchTrainingLimits, trainingKeys } from '@/lib/resources/training'
import { fetchInferenceUsage, fetchTrainingUsage, billingKeys } from '@/lib/resources/billing'
import { contractsKeys, fetchBalance, fetchBalanceEntries } from '@/lib/resources/contracts'
import { Badge, humanStateLabel, stateBadge, stateColorHex } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { UsageMeter } from '@/components/ui/usage-meter'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { ListError } from '@/components/ui/list-row'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { formatCount, formatPrice } from '@/lib/format'
import { formatRelativeTimeLocale, shortId } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { PageHeader } from '@/components/PageHeader'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { useCountUp } from '@/lib/use-count-up'
import type { Deployment, Dataset, TrainingJob } from '@/types/api'

// 四步工作流 CTA 同一层级 —— 并列步骤统一 secondary 描边风格，不再混用实心/幽灵/虚线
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
  const { activeOrgId, orgs, loading: orgsLoading, error: orgsError, refresh: refreshOrgs, createOrg } = useOrg()
  const [newOrgName, setNewOrgName] = useState('')
  const [creatingOrg, setCreatingOrg] = useState(false)
  const [createOrgErr, setCreateOrgErr] = useState<string | null>(null)

  const deployments = useOrgQuery(
    deploymentsKeys.list,
    (orgId) => fetchDeployments(orgId),
    { retry: 1, refetchOnWindowFocus: false },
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

  // 计量条数据源：plan+并发上限（后端 /training/limits 与 launch 同一解析路径）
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

  if (!activeOrgId) {
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader titleKey="dashboard.title" />
        </div>
        <EmptyState
          illustration="generic"
          title={t('dashboard.noOrgTitle')}
          description={t('dashboard.noOrgDesc')}
          action={
            orgsLoading ? (
              <Skeleton className="h-9 w-40" />
            ) : orgsError ? (
              <ListError message={orgsError} onRetry={() => void refreshOrgs()} className="w-full max-w-md" />
            ) : orgs.length ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  // 与 Deployments/Models 同一约定：广播给 Layout 展开创建组织表单；
                  // 监听者缺席时退回 focus + showPicker 兜底（仅当确有可选组织）
                  window.dispatchEvent(new CustomEvent('togence:open-org-picker'))
                  window.scrollTo({ top: 0, behavior: motionSafeScrollBehavior() })
                  const sel = document.querySelector('header select')
                  if (sel instanceof HTMLSelectElement) {
                    sel.focus()
                    try { sel.showPicker() } catch { /* picker unavailable — focus still applied */ }
                  }
                }}
                className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg motion-reduce:transition-none"
              >
                {t('common.selectOrg')}
              </Button>
            ) : (
              <form
                className="flex flex-wrap items-center justify-center gap-2"
                onSubmit={async (e) => {
                  e.preventDefault()
                  const name = newOrgName.trim()
                  if (!name) return
                  setCreateOrgErr(null)
                  setCreatingOrg(true)
                  try {
                    await createOrg(name)
                  } catch (err) {
                    setCreateOrgErr(formatApiError(err, t('common.createOrgFailed')))
                  } finally {
                    setCreatingOrg(false)
                  }
                }}
              >
                <Input
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                  placeholder={t('layout.newOrgPlaceholder')}
                  aria-label={t('layout.newOrgNameAria')}
                  className="h-9 w-48 text-xs"
                />
                <Button type="submit" size="sm" loading={creatingOrg} disabled={!newOrgName.trim()}>
                  {t('layout.newOrg')}
                </Button>
                {createOrgErr ? (
                  <p role="alert" className="w-full text-xs text-enterprise-danger">{createOrgErr}</p>
                ) : null}
              </form>
            )
          }
        />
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

  const datasets = (datasetsQ.data ?? []) as Dataset[]
  const jobs = (jobsQ.data ?? []) as TrainingJob[]
  const deploymentsList = (deployments.data ?? []) as Deployment[]

  // ① datasets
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

  // ② training — 训练域状态词（failed → 训练失败），单一本地化徽章，不再文字+徽章+枚举三重表达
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
      {/* 次级入口归一为文字链接 —— 不再引入第三种按钮 variant */}
      <Link
        to="/training?tab=quantize"
        className="inline-flex min-h-9 items-center px-2 text-xs font-medium text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
      >
        {t('training.tabs.quantize', { defaultValue: '模型瘦身' })}
      </Link>
    </div>
  )

  // ③ deployments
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

  // ④ playground —— 依赖上游部署：失败时本步是被阻塞（③已报警），不再渲染第二个红色失败徽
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

      {/* 一览 — org 一旦有活动数据或套餐信息就置顶：左=部署实时状态，右=本月用量+计量条（参照 Vercel overview 的 Usage+Projects 双栏） */}
      {hasDeps || hasJobs || limitsQ.data ? (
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
            {hasDeps ? (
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
                  <div className="flex items-center gap-2 pt-1">
                    <Badge variant="outline" className="font-mono text-xs">
                      {t(`dashboard.glance.plans.${limitsQ.data.plan}`, { defaultValue: limitsQ.data.plan })}
                    </Badge>
                    {!limitsQ.data.features.gpuConsumption ? (
                      <span className="text-xs text-enterprise-subtle">
                        {t('dashboard.glance.gpuGated', { defaultValue: 'GPU 消耗未开通' })}
                      </span>
                    ) : null}
                  </div>
                  <UsageMeter
                    label={t('dashboard.glance.meters.concurrency', { defaultValue: '训练并发' })}
                    used={limitsQ.data.concurrency.running}
                    limit={limitsQ.data.concurrency.limit}
                    hint={t('dashboard.glance.meters.concurrencyHint', { defaultValue: '同时在跑的训综任务数上限（按套餐）' })}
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
              ) : null}
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      ) : null}

      <div className="flex items-center gap-3 border-b border-enterprise-border bg-enterprise-bg px-4 py-3">
        <span className="h-px flex-1 border-t border-dashed border-enterprise-border" aria-hidden="true" />
        <span className="shrink-0 text-center text-xs tracking-wide text-enterprise-muted">{t('dashboard.workflowHint', { defaultValue: '可单独使用，串起来价值更大' })}</span>
        <span className="h-px flex-1 border-t border-dashed border-enterprise-border" aria-hidden="true" />
      </div>

      <BlueprintGrid cols={4} className="gap-px bg-enterprise-border border-0 border-b border-enterprise-border motion-list">
        <CapabilityCard
          index="①"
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
            <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.cards.datasetsSummary', { defaultValue: '共 {{count}} 个数据集', count: formatCount(datasets.length, locale) })}</p>
          ) : null}
        </CapabilityCard>

        <CapabilityCard
          index="②"
          title={t('dashboard.cards.tuningTitle', { defaultValue: '模型调优' })}
          desc={t('dashboard.cards.tuningDesc', { defaultValue: '用你的数据让模型变聪明' })}
          status={tuningStatus}
          action={tuningAction}
          dashedAfter
        >
          {!jobsQ.isLoading && !jobsQ.isError && !hasJobs ? (
            <div className="space-y-2">
              <p className="text-sm font-medium leading-5 text-enterprise-text">
                {t('empty.training.value', { defaultValue: '用你的数据让模型变聪明，平均准确率 +9%' })}
              </p>
              <p className="text-xs leading-4 text-enterprise-subtle">
                {t('empty.training.example', { defaultValue: '示例：Qwen2-0.5B · 1k 样本 → loss 0.82→0.31' })}
              </p>
            </div>
          ) : hasJobs ? (
            <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.cards.jobsSummary', { defaultValue: '共 {{count}} 个任务', count: formatCount(jobs.length, locale) })}</p>
          ) : null}
        </CapabilityCard>

        <CapabilityCard
          index="③"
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
            <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.cards.deploymentsSummary', { defaultValue: '共 {{count}} 个部署', count: formatCount(deploymentsList.length, locale) })}</p>
          ) : null}
        </CapabilityCard>

        <CapabilityCard
          index="④"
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

      <BlueprintGrid cols={1} className="gap-px bg-enterprise-border border-0">
        <BlueprintGridCell className="bg-enterprise-surface p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {billing.isLoading ? (
              loadingBadge
            ) : billing.isError ? (
              errorChip(billing.error, () => void billing.refetch())
            ) : !monthlyGpuSeconds ? (
              <span className="text-enterprise-muted">{t('dashboard.billing.empty')}</span>
            ) : (
              <span className="font-medium text-enterprise-text">
                {t('dashboard.summary.monthUsage', {
                  defaultValue: '本月推理 {{gpuSeconds}} GPU·s',
                  gpuSeconds: formatCount(Math.round(monthlyGpuSeconds), locale),
                })}
              </span>
            )}
          </div>
          <Link
            to="/billing"
            className="inline-flex min-h-8 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-bg px-3 text-xs font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
          >
            {t('dashboard.summary.viewDetail', { defaultValue: '查看详情' })} <span aria-hidden="true" className="ml-1">→</span>
          </Link>
        </BlueprintGridCell>
      </BlueprintGrid>
      </div>
    </BlueprintShell>
  )
}

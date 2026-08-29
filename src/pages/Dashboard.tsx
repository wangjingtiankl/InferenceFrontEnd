import * as React from 'react'
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Badge, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { getBillingRollup } from '@/lib/billing'
import { motionSafeScrollBehavior } from '@/lib/motion'
import {
  Upload,
  Database,
  Layers,
  Server,
  Rocket,
  Wallet,
  CheckCircle2,
  Circle,
  AlertTriangle,
  Clock,
  Activity,
  Play,
  ArrowRight,
  ExternalLink,
} from '@/components/ui/icon'
import type { Deployment, Model } from '@/types/api'

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return `${error.code ?? `http.${error.status}`}: ${error.message}`
  if (error instanceof Error) return error.message
  return String(error)
}

function monthRangeIso(now: Date): { start: string; end: string; label: string } {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0)).toISOString()
  const end = now.toISOString()
  const label = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`
  return { start, end, label }
}

export function Dashboard() {
  const { activeOrgId } = useOrg()

  const ready = useQuery({
    queryKey: ['health-probe'],
    queryFn: () => apiFetch<{ status: string }>('/ready'),
    refetchInterval: 30000,
    retry: 1,
    refetchOnWindowFocus: false,
  })

  const models = useQuery({
    queryKey: ['models', activeOrgId],
    queryFn: () => apiFetch<Model[]>('/models', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
    retry: 1,
    refetchOnWindowFocus: false,
  })

  const deployments = useQuery({
    queryKey: ['deployments', activeOrgId],
    queryFn: () => apiFetch<Deployment[]>('/deployments', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
    retry: 1,
    refetchOnWindowFocus: false,
  })

  const month = useMemo(() => monthRangeIso(new Date()), [])
  const billing = useQuery({
    queryKey: ['billing-inference', 'dashboard-month', activeOrgId, month.label],
    queryFn: () =>
      apiFetch<unknown>('/billing/inference/usage', {
        orgId: activeOrgId ?? undefined,
        params: { startDate: month.start, endDate: month.end },
      }),
    enabled: !!activeOrgId,
    retry: 1,
    refetchOnWindowFocus: false,
  })

  if (!activeOrgId) {
    return (
      <BlueprintShell>
        <BlueprintGrid cols={1} className="gap-px bg-border-blueprint">
          <BlueprintGridCell className="border border-dashed border-line-strong bg-surface-sunken p-8 text-center motion-reduce:transition-none">
            <h2 className="font-serif text-sm font-medium text-ink">未选择组织</h2>
            <p className="mt-1 font-mono text-xs tabular-nums text-ink-muted">创建或选择一个组织以开始。</p>
            <p className="mt-2 text-sm leading-6 text-ink-muted">从顶部选择组织以查看模型与部署。每个组织完全隔离。</p>
            <p className="text-xs text-ink-muted">使用顶部组织切换器创建或选择工作区。</p>
            <div className="mt-4 flex justify-center">
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.scrollTo({ top: 0, behavior: motionSafeScrollBehavior() })}
                className="rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
              >
                在顶部选择组织
              </Button>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
    )
  }

  const modelsList = (models.data ?? []) as Model[]
  const deploymentsList = (deployments.data ?? []) as Deployment[]

  const modelCount = modelsList.length
  const deploymentCount = deploymentsList.length
  const hasModels = modelCount > 0
  const hasDeployments = deploymentCount > 0

  const billingRollup = getBillingRollup(billing.data)
  const monthlyCost = billingRollup?.cost
  const monthlyTokens = billingRollup?.tokens
  const monthlyRecords = billingRollup?.records

  const distribution = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const d of deploymentsList) {
      const s = (d as Deployment).state ?? 'unknown'
      counts[s] = (counts[s] ?? 0) + 1
    }
    return counts
  }, [deploymentsList])

  const attention = useMemo(() => {
    const items: (Deployment & { reason: string })[] = []
    for (const d of deploymentsList) {
      const dep = d as Deployment
      if (dep.state === 'scaling_down') {
        items.push({ ...dep, reason: '正在缩容，30 秒后进入休眠' })
      } else if (dep.state === 'idle') {
        const elapsedMs = Date.now() - new Date(dep.updatedAt).getTime()
        const remaining = dep.idleTimeoutSeconds * 1000 - elapsedMs
        const reason = remaining > 0 && remaining < 120_000 ? `约 ${Math.max(0, Math.ceil(remaining / 1000))} 秒后缩容到零` : '空闲中，超时后将缩容到零'
        items.push({ ...dep, reason })
      } else if (dep.state === 'failed') {
        items.push({ ...dep, reason: '部署失败，需重建' })
      } else if (dep.state === 'scaled_to_zero') {
        items.push({ ...dep, reason: '已休眠，推理将触发冷启动' })
      }
    }
    return items.slice(0, 5)
  }, [deploymentsList])

  const hasReady = useMemo(
    () => deploymentsList.some((d) => (d as Deployment).state === 'ready' || (d as Deployment).state === 'idle'),
    [deploymentsList],
  )

  let healthBadge: React.ReactNode
  if (ready.isLoading) {
    healthBadge = (
      <Badge variant="outline" aria-busy="true" className="motion-safe:animate-pulse motion-reduce:animate-none">
        检测中…
      </Badge>
    )
  } else if (ready.isError) {
    healthBadge = (
      <Badge variant="danger" title={errorMessage(ready.error)}>
        API 不可用
      </Badge>
    )
  } else if (ready.data?.status === 'ok') {
    healthBadge = <Badge variant="success">运行正常</Badge>
  } else {
    healthBadge = <Badge variant="warning">{ready.data?.status ?? '未知'}</Badge>
  }

  const checklist: {
    id: string
    title: string
    desc: string
    to: string
    done: boolean
    icon: React.ElementType
  }[] = [
    {
      id: 'upload',
      title: '上传权重',
      desc: '上传模型文件，自动检测格式',
      to: '/models',
      done: hasModels,
      icon: Upload,
    },
    {
      id: 'version',
      title: '创建版本',
      desc: '校验通过后变为可用',
      to: '/models',
      done: hasModels,
      icon: Layers,
    },
    {
      id: 'deploy',
      title: '部署',
      desc: '选择算力并发布为在线服务',
      to: '/deployments',
      done: hasDeployments,
      icon: Rocket,
    },
    {
      id: 'try',
      title: '试跑',
      desc: '在演练场发送一条推理请求',
      to: '/playground',
      done: hasReady,
      icon: Play,
    },
  ]

  const distributionOrder = ['ready', 'idle', 'scaling_down', 'scaled_to_zero', 'provisioning', 'creating', 'loading', 'cold_starting', 'failed']
  const distributionEntries = distributionOrder.filter((k) => distribution[k]).map((k) => [k, distribution[k]] as const)
  const remainingKeys = Object.keys(distribution).filter((k) => !distributionOrder.includes(k))
  for (const k of remainingKeys) distributionEntries.push([k, distribution[k]!])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-serif text-h1 text-ink motion-reduce:transition-none">总览 Dashboard</h1>
        <span className="motion-status inline-flex motion-reduce:transition-none">{healthBadge}</span>
      </div>

      <BlueprintGrid cols={3} className="gap-px bg-border-blueprint">
        <BlueprintGridCell className="bg-surface-blueprint p-6 motion-reduce:transition-none">
          <div className="space-y-1.5">
            <h2 className="flex items-center gap-2 font-serif text-sm font-semibold tracking-tight text-ink">
              <Database className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              模型 Models
            </h2>
            <p className="font-mono text-xs tabular-nums text-ink-muted">注册表 — 校验后可用</p>
          </div>
          <div className="mt-4 space-y-3">
            {models.isLoading ? (
              <Badge variant="outline" aria-busy="true" aria-label="加载模型中" className="motion-safe:animate-pulse motion-reduce:animate-none font-mono text-xs">
                加载中…
              </Badge>
            ) : models.isError ? (
              <div role="alert" className="rounded-row border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">
                <p className="font-mono text-xs leading-5 break-words">{errorMessage(models.error)}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
                  onClick={() => void models.refetch()}
                >
                  重试
                </Button>
              </div>
            ) : !hasModels ? (
              <div className="space-y-3">
                <div className="rounded-none border border-dashed border-line-strong bg-surface-sunken px-3 py-3 flex items-center gap-2 motion-reduce:transition-none">
                  <Badge variant="secondary" className="font-mono text-xs">
                    0
                  </Badge>
                  <span className="text-xs text-ink-muted">还没有模型 — 上传权重以开始</span>
                </div>
                <Link
                  to="/models"
                  className="inline-flex min-h-11 items-center justify-center rounded-control bg-clay px-4 text-sm font-medium text-white shadow-clay-glow hover:bg-clay/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
                >
                  去上传
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <Link
                  to="/models"
                  className="inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none rounded-pill"
                  aria-label={`${modelCount} 个模型`}
                >
                  <Badge variant={stateBadge('available')} className="font-mono text-xs">
                    {String(modelCount)}
                  </Badge>
                </Link>
                <div>
                  <Link
                    to="/models"
                    className="inline-flex min-h-11 items-center justify-center rounded-control border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
                  >
                    管理模型
                  </Link>
                </div>
              </div>
            )}
          </div>
        </BlueprintGridCell>

        <BlueprintGridCell className="bg-surface-blueprint p-6 motion-reduce:transition-none">
          <div className="space-y-1.5">
            <h2 className="flex items-center gap-2 font-serif text-sm font-semibold tracking-tight text-ink">
              <Server className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              部署 Deployments
            </h2>
            <p className="font-mono text-xs tabular-nums text-ink-muted">在线端点 — 自动扩缩容</p>
          </div>
          <div className="mt-4 space-y-3">
            {deployments.isLoading ? (
              <Badge variant="outline" aria-busy="true" aria-label="加载部署中" className="motion-safe:animate-pulse motion-reduce:animate-none font-mono text-xs">
                加载中…
              </Badge>
            ) : deployments.isError ? (
              <div role="alert" className="rounded-row border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">
                <p className="font-mono text-xs leading-5 break-words">{errorMessage(deployments.error)}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
                  onClick={() => void deployments.refetch()}
                >
                  重试
                </Button>
              </div>
            ) : !hasDeployments ? (
              <div className="space-y-3">
                <div className="rounded-none border border-dashed border-line-strong bg-surface-sunken px-3 py-3 flex items-center gap-2 motion-reduce:transition-none">
                  <Badge variant="secondary" className="font-mono text-xs">
                    0
                  </Badge>
                  <span className="text-xs text-ink-muted">还没有部署</span>
                </div>
                <Link
                  to="/deployments"
                  className="inline-flex min-h-11 items-center justify-center rounded-control border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
                >
                  查看部署
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <Link
                  to="/deployments"
                  className="inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none rounded-pill"
                  aria-label={`${deploymentCount} 个部署`}
                >
                  <Badge variant={stateBadge('ready')} className="font-mono text-xs">
                    {String(deploymentCount)}
                  </Badge>
                </Link>
                <div>
                  <Link
                    to="/deployments"
                    className="inline-flex min-h-11 items-center justify-center rounded-control border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
                  >
                    查看部署
                  </Link>
                </div>
              </div>
            )}
          </div>
        </BlueprintGridCell>

        <BlueprintGridCell className="bg-surface-blueprint p-6 motion-reduce:transition-none">
          <div className="space-y-1.5">
            <h2 className="flex items-center gap-2 font-serif text-sm font-semibold tracking-tight text-ink">
              <Wallet className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              本月推理花费
            </h2>
            <p className="font-mono text-xs tabular-nums text-ink-muted">当月累计 · 按账单汇总口径</p>
          </div>
          <div className="mt-4 space-y-3">
            {billing.isLoading ? (
              <Badge variant="outline" aria-busy="true" className="motion-safe:animate-pulse motion-reduce:animate-none font-mono text-xs">
                加载中…
              </Badge>
            ) : billing.isError ? (
              <div role="alert" className="rounded-row border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">
                <p className="font-mono text-xs leading-5 break-words">{errorMessage(billing.error)}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
                  onClick={() => void billing.refetch()}
                >
                  重试
                </Button>
              </div>
            ) : monthlyCost == null && monthlyTokens == null && monthlyRecords == null ? (
              <div className="space-y-2">
                <div className="font-mono text-lg font-semibold text-ink">¥0.00</div>
                <p className="text-xs text-ink-muted">本月暂无推理用量</p>
                <Link
                  to="/billing"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-control border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
                >
                  查看账单 <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-mono text-xl font-semibold text-ink">{monthlyCost != null ? `¥${monthlyCost.toFixed(2)}` : '¥0.00'}</span>
                  <span className="text-xs text-ink-muted">CNY</span>
                </div>
                <div className="flex flex-wrap gap-2 text-xs font-mono text-ink-muted">
                  {monthlyTokens != null ? <span>{monthlyTokens.toLocaleString()} tokens</span> : null}
                  {monthlyTokens != null && monthlyRecords != null ? <span aria-hidden="true">·</span> : null}
                  {monthlyRecords != null ? <span>{monthlyRecords} 次</span> : null}
                </div>
                <Link
                  to="/billing"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-control border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
                >
                  查看账单 <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>

      <div className="grid gap-4 md:grid-cols-5">
        <div className="md:col-span-3">
          <BlueprintGrid cols={1} className="gap-px bg-border-blueprint">
            <BlueprintGridCell className="bg-surface-blueprint p-6 motion-reduce:transition-none">
              <div className="space-y-1.5">
                <h2 className="flex items-center gap-2 font-serif text-sm font-semibold tracking-tight text-ink">
                  <Activity className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  部署状态分布
                </h2>
                <p className="font-mono text-xs tabular-nums text-ink-muted">按状态聚合，实时反映扩缩容与健康情况</p>
              </div>
              <div className="mt-4">
                {deployments.isLoading ? (
                  <div className="h-16 rounded-row bg-surface-sunken motion-safe:animate-pulse motion-reduce:animate-none" aria-busy="true" aria-label="加载部署状态中" />
                ) : deployments.isError ? (
                  <div className="rounded-none border border-dashed border-line-strong bg-surface-sunken px-3 py-3 text-sm text-ink-muted motion-reduce:transition-none">加载失败，请重试。</div>
                ) : deploymentCount === 0 ? (
                  <div className="rounded-none border border-dashed border-line-strong bg-surface-sunken px-3 py-3 text-sm text-ink-muted motion-reduce:transition-none">还没有部署 — 发布第一个版本以查看分布。</div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {distributionEntries.map(([state, count]) => (
                        <span key={state} className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-surface px-2.5 py-1 text-xs motion-reduce:transition-none">
                          <Badge variant={stateBadge(state)} className="px-1.5 py-0 text-[12px] leading-none">
                            {state}
                          </Badge>
                          <span className="font-mono text-ink">{String(count ?? 0)}</span>
                        </span>
                      ))}
                    </div>
                    <div className="h-2 overflow-hidden rounded-pill bg-surface-sunken">
                      <div className="flex h-full">
                        {distributionEntries.map(([state, count]) => {
                          const c = count ?? 0
                          const pct = deploymentCount ? (c / deploymentCount) * 100 : 0
                          const bg =
                            state === 'ready' || state === 'idle'
                              ? 'bg-sage'
                              : state === 'failed'
                                ? 'bg-destructive'
                                : state === 'scaling_down' || state === 'scaled_to_zero'
                                  ? 'bg-ink-muted'
                                  : 'bg-clay'
                          return <div key={state} className={bg} style={{ width: `${pct}%` }} aria-hidden="true" />
                        })}
                      </div>
                    </div>
                    <p className="text-xs text-ink-muted">{deploymentCount} 个部署 · 来自 /deployments 实时数据</p>
                  </div>
                )}
              </div>
            </BlueprintGridCell>
          </BlueprintGrid>
        </div>

        <div className="md:col-span-2">
          <BlueprintGrid cols={1} className="gap-px bg-border-blueprint">
            <BlueprintGridCell className="bg-surface-blueprint p-6 motion-reduce:transition-none">
              <div className="space-y-1.5">
                <h2 className="flex items-center gap-2 font-serif text-sm font-semibold tracking-tight text-ink">
                  <AlertTriangle className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  值得关注
                </h2>
                <p className="font-mono text-xs tabular-nums text-ink-muted">即将缩容到零或需要关注的部署</p>
              </div>
              <div className="mt-4">
                {deployments.isLoading ? (
                  <div className="space-y-2" aria-busy="true">
                    <div className="h-11 rounded-row bg-surface-sunken motion-safe:animate-pulse motion-reduce:animate-none" />
                    <div className="h-11 rounded-row bg-surface-sunken motion-safe:animate-pulse motion-reduce:animate-none" />
                  </div>
                ) : attention.length === 0 ? (
                  <div className="flex items-start gap-2 rounded-none border border-dashed border-line-strong bg-surface-sunken px-3 py-3 motion-reduce:transition-none">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-ink">一切正常</p>
                      <p className="text-xs leading-4 text-ink-muted">没有即将休眠或失败的部署。</p>
                    </div>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {attention.map((dep) => (
                      <li key={dep.id}>
                        <Link
                          to={`/deployments/${dep.id}`}
                          className="flex min-h-11 items-center justify-between gap-3 rounded-row border border-line bg-surface px-3 py-2 text-left hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-mono text-xs font-medium text-ink" title={dep.name}>
                              {dep.name}
                            </span>
                            <span className="block truncate text-xs text-ink-muted">{dep.reason}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <Badge variant={stateBadge(dep.state)} className="text-[12px]">
                              {dep.state}
                            </Badge>
                            <Clock className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </BlueprintGridCell>
          </BlueprintGrid>
        </div>
      </div>

      <BlueprintGrid cols={1} className="gap-px bg-border-blueprint">
        <BlueprintGridCell className="bg-surface-blueprint p-6 motion-reduce:transition-none">
          <div className="space-y-1.5">
            <h2 className="font-serif text-sm font-semibold tracking-tight text-ink">快速开始</h2>
            <p className="font-mono text-xs tabular-nums text-ink-muted">从上传到试跑，四步完成首个推理</p>
          </div>
          <ol className="mt-4 space-y-2" aria-label="上手清单">
            {checklist.map((step, idx) => {
              const Icon = step.icon
              const done = step.done
              return (
                <li key={step.id}>
                  <Link
                    to={step.to}
                    className="flex min-h-11 items-center gap-3 rounded-row border border-line bg-surface px-3 py-3 hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
                    aria-label={`${step.title} — ${done ? '已完成' : '待完成'}`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-pill bg-surface-sunken">
                      <Icon className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="text-sm font-medium text-ink">
                          {idx + 1}. {step.title}
                        </span>
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-sage" aria-hidden="true" />
                        ) : (
                          <Circle className="h-4 w-4 text-ink-subtle" aria-hidden="true" />
                        )}
                      </span>
                      <span className="block text-xs text-ink-muted">{step.desc}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-ink-subtle" aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </ol>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/models"
              className="inline-flex min-h-11 items-center justify-center rounded-control border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
            >
              <Database className="mr-1.5 h-4 w-4" aria-hidden="true" />
              去模型
            </Link>
            <Link
              to="/deployments"
              className="inline-flex min-h-11 items-center justify-center rounded-control border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
            >
              <Server className="mr-1.5 h-4 w-4" aria-hidden="true" />
              去部署
            </Link>
            <Link
              to="/playground"
              className="inline-flex min-h-11 items-center justify-center rounded-control bg-clay px-4 text-sm font-medium text-white shadow-clay-glow hover:bg-clay/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
            >
              <Play className="mr-1.5 h-4 w-4" aria-hidden="true" />
              去演练场
            </Link>
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>
    </div>
  )
}

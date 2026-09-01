import * as React from 'react'
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { fmtCny, getBillingRollup } from '@/lib/billing'
import { formatCount } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { PageHeader } from '@/components/PageHeader'
import { motionSafeScrollBehavior } from '@/lib/motion'
import type { Deployment, Dataset, TrainingJob } from '@/types/api'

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
    <BlueprintGridCell className="relative bg-[#111113] p-6 flex flex-col min-h-[200px] motion-reduce:transition-none">
      <div className="flex items-center gap-2">
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#222225] bg-[#000] font-mono text-xs font-bold text-[#FAFAFA]">
          {index}
        </span>
        <h3 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">{title}</h3>
      </div>
      <p className="mt-1 font-mono text-xs leading-5 text-[#A1A1AA]">{desc}</p>
      {hint ? <p className="mt-1 font-mono text-[10px] leading-4 text-[#71717a]">{hint}</p> : null}
      <div className="mt-4 flex-1 space-y-3">
        {status ? <div className="flex flex-wrap items-center gap-2">{status}</div> : null}
        {children}
      </div>
      {action ? <div className="mt-4">{action}</div> : null}
      {example ? <p className="mt-3 font-mono text-xs leading-4 text-[#71717a]">{example}</p> : null}
      {dashedAfter ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-1/2 hidden h-px w-4 translate-x-1/2 border-t border-dashed border-[#222225] lg:block"
        />
      ) : null}
    </BlueprintGridCell>
  )
}

export function Dashboard() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()

  const ready = useQuery({
    queryKey: ['health-probe'],
    queryFn: () => apiFetch<{ status: string }>('/ready'),
    refetchInterval: 30000,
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

  const datasetsQ = useQuery({
    queryKey: ['datasets', activeOrgId],
    queryFn: () => apiFetch<Dataset[]>('/datasets', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
    retry: 1,
    refetchOnWindowFocus: false,
  })

  const jobsQ = useQuery({
    queryKey: ['training-jobs', activeOrgId],
    queryFn: () => apiFetch<TrainingJob[]>('/training/jobs', { orgId: activeOrgId ?? undefined, params: { limit: '20' } as unknown as Record<string, string> }),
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
        <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
          <BlueprintGridCell className="border border-dashed border-[#222225] bg-[#000] p-8 text-center motion-reduce:transition-none">
            <h2 className="font-mono text-sm font-medium text-[#FAFAFA]">{t('dashboard.noOrgTitle')}</h2>
            <p className="mt-1 font-mono text-xs tabular-nums text-[#A1A1AA]">{t('dashboard.noOrgDesc')}</p>
            <p className="mt-2 text-sm leading-6 text-[#A1A1AA]">{t('dashboard.noOrgHint')}</p>
            <p className="text-xs text-[#A1A1AA]">{t('dashboard.noOrgHint2')}</p>
            <div className="mt-4 flex justify-center">
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.scrollTo({ top: 0, behavior: motionSafeScrollBehavior() })}
                className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
              >
                {t('dashboard.selectOrgAtTop')}
              </Button>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
    )
  }

  const datasets = (datasetsQ.data ?? []) as Dataset[]
  const jobs = (jobsQ.data ?? []) as TrainingJob[]
  const deploymentsList = (deployments.data ?? []) as Deployment[]

  let healthBadge: React.ReactNode
  if (ready.isLoading) {
    healthBadge = (
      <Badge variant="outline" aria-busy="true" className="motion-safe:animate-pulse motion-reduce:animate-none">
        {t('dashboard.detecting')}
      </Badge>
    )
  } else if (ready.isError) {
    healthBadge = (
      <Badge variant="danger" title={errorMessage(ready.error)}>
        {t('dashboard.apiUnavailable')}
      </Badge>
    )
  } else if (ready.data?.status === 'ok') {
    healthBadge = <Badge variant="success">{t('dashboard.operational')}</Badge>
  } else {
    healthBadge = <Badge variant="warning">{(ready.data?.status as string) ?? t('dashboard.unknown')}</Badge>
  }

  // ① datasets
  const hasDatasets = datasets.length > 0
  const datasetsStatus = datasetsQ.isLoading ? (
    <Badge variant="outline" aria-busy="true" className="motion-safe:animate-pulse">loading</Badge>
  ) : datasetsQ.isError ? (
    <span className="font-mono text-xs text-[#ef4444]">{errorMessage(datasetsQ.error)}</span>
  ) : hasDatasets ? (
    <>
      <Badge variant="success" className="font-mono text-xs">
        {formatCount(datasets.length, locale)} {t('datasets.title', { defaultValue: 'datasets' })}
      </Badge>
      <span className="font-mono text-xs text-[#A1A1AA]">{t('dashboard.datasets.ready', { defaultValue: '已就绪' })}</span>
    </>
  ) : null

  const datasetsAction = (
    <Link
      to="/datasets"
      className="inline-flex min-h-9 items-center justify-center rounded-full bg-[#6366F1] px-4 text-sm font-medium text-white hover:bg-[#6366F1]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
    >
      {t('dashboard.empty.datasets.action', { defaultValue: t('empty.datasets.action', { defaultValue: '去上传' }) })}
    </Link>
  )

  // ② training
  const latestJob = jobs.length ? jobs[0] : null
  const latestJobState = latestJob ? String((latestJob as unknown as Record<string, unknown>).state ?? 'unknown') : null
  const hasJobs = jobs.length > 0
  const tuningStatus = jobsQ.isLoading ? (
    <Badge variant="outline" aria-busy="true" className="motion-safe:animate-pulse">loading</Badge>
  ) : jobsQ.isError ? (
    <span className="font-mono text-xs text-[#ef4444]">{errorMessage(jobsQ.error)}</span>
  ) : hasJobs && latestJobState ? (
    (() => {
      const h = humanStateLabel(latestJobState)
      return (
        <>
          <span className="font-mono text-xs font-medium text-[#FAFAFA]">
            {h.label}
            {h.hint ? <span className="ml-1 text-[10px] font-normal text-[#A1A1AA]">{h.hint}</span> : null}
          </span>
          <Badge variant={stateBadge(latestJobState)} title={latestJobState} className="font-mono text-xs">
            {h.label}
          </Badge>
        </>
      )
    })()
  ) : null

  const tuningAction = (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        to="/training"
        className="inline-flex min-h-9 items-center justify-center rounded-full bg-[#111113] border border-[#222225] px-4 text-sm font-medium text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
      >
        {t('dashboard.empty.training.action', { defaultValue: t('empty.training.action', { defaultValue: '去调优' }) })}
      </Link>
      <Link
        to="/training?tab=quantize"
        className="inline-flex min-h-9 items-center justify-center rounded-full border border-dashed border-[#222225] bg-[#000] px-3 text-xs font-medium text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA]"
      >
        {t('dashboard.empty.quantizeAction', { defaultValue: '模型瘦身' })}
      </Link>
    </div>
  )

  // ③ deployments
  const latestDep = deploymentsList.length ? deploymentsList[0] : null
  const latestDepState = latestDep ? String((latestDep as unknown as Record<string, unknown>).state ?? 'unknown') : null
  const hasDeps = deploymentsList.length > 0
  const deployStatus = deployments.isLoading ? (
    <Badge variant="outline" aria-busy="true" className="motion-safe:animate-pulse">loading</Badge>
  ) : deployments.isError ? (
    <span className="font-mono text-xs text-[#ef4444]">{errorMessage(deployments.error)}</span>
  ) : hasDeps && latestDepState ? (
    (() => {
      const h = humanStateLabel(latestDepState)
      return (
        <>
          <span className="font-mono text-xs font-medium text-[#FAFAFA]">
            {h.label}
            {h.hint ? <span className="ml-1 text-[10px] font-normal text-[#A1A1AA]">{h.hint}</span> : null}
          </span>
          <Badge variant={stateBadge(latestDepState)} title={latestDepState} className="font-mono text-xs">
            {h.label}
          </Badge>
        </>
      )
    })()
  ) : null

  const deployAction = (
    <Link
      to="/deployments"
      className="inline-flex min-h-9 items-center justify-center rounded-full border border-[#222225] bg-[#111113] px-4 text-sm font-medium text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
    >
      {t('dashboard.empty.deployments.action', { defaultValue: t('empty.deployments.action', { defaultValue: '去上线' }) })}
    </Link>
  )

  // ④ playground
  const hasReady = deploymentsList.some((d) => {
    const s = String((d as unknown as Record<string, unknown>).state ?? '')
    return s === 'ready' || s === 'idle'
  })
  const playgroundStatus = deployments.isLoading ? (
    <Badge variant="outline" aria-busy="true" className="motion-safe:animate-pulse">loading</Badge>
  ) : deployments.isError ? (
    <span className="font-mono text-xs text-[#ef4444]">{errorMessage(deployments.error)}</span>
  ) : hasReady ? (
    <>
      <span className="h-2 w-2 rounded-full bg-[#22c55e] motion-safe:animate-pulse" aria-hidden="true" />
      <span className="font-mono text-xs font-medium text-[#22c55e]">{t('dashboard.playground.readyLabel', { defaultValue: '可用 · 可调用' })}</span>
      <Badge variant="success" className="font-mono text-xs">ready</Badge>
    </>
  ) : hasDeps ? (
    (() => {
      const s = latestDepState ?? 'unknown'
      const h = humanStateLabel(s)
      return (
        <>
          <span className="font-mono text-xs text-[#A1A1AA]">{h.label}</span>
          <Badge variant={stateBadge(s)} title={s} className="font-mono text-xs">
            {h.label}
          </Badge>
        </>
      )
    })()
  ) : null

  const playgroundAction = (
    <Link
      to="/playground"
      className="inline-flex min-h-9 items-center justify-center rounded-full bg-[#6366F1] px-4 text-sm font-medium text-white hover:bg-[#6366F1]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
    >
      {t('dashboard.empty.playground.action', { defaultValue: t('empty.playground.action', { defaultValue: '去体验' }) })}
    </Link>
  )

  const billingRollup = getBillingRollup(billing.data)
  const monthlyCost = billingRollup?.cost
  const monthlyTokens = billingRollup?.tokens
  const monthlyRecords = billingRollup?.records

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
    <div className="space-y-4">
      <PageHeader titleKey="dashboard.title" actions={<span className="motion-status inline-flex motion-reduce:transition-none">{healthBadge}</span>} />

      <div className="flex items-center gap-3 px-1">
        <span className="h-px flex-1 border-t border-dashed border-[#222225]" aria-hidden="true" />
        <span className="font-mono text-xs tracking-wide text-[#71717a]">{t('dashboard.workflowHint', { defaultValue: '可单独使用，串起来价值更大' })}</span>
        <span className="h-px flex-1 border-t border-dashed border-[#222225]" aria-hidden="true" />
      </div>

      <BlueprintGrid cols={4} className="gap-px bg-[#222225]">
        <CapabilityCard
          index="①"
          title={t('dashboard.cards.dataPrepTitle', { defaultValue: '数据准备' })}
          desc={t('dashboard.cards.dataPrepDesc', { defaultValue: '上传你的客服对话，模型才会懂你的业务' })}
          status={datasetsStatus}
          dashedAfter
        >
          {!datasetsQ.isLoading && !datasetsQ.isError && !hasDatasets ? (
            <div className="space-y-2">
              <p className="font-mono text-sm font-medium leading-5 text-[#FAFAFA]">
                {t('dashboard.empty.datasets.value', { defaultValue: t('empty.datasets.value', { defaultValue: '上传你的客服对话，模型才会懂你的业务' }) })}
              </p>
              <p className="font-mono text-xs leading-4 text-[#71717a]">
                {t('dashboard.empty.datasets.example', { defaultValue: t('empty.datasets.example', { defaultValue: '示例：customer-1k.jsonl · 1,000 条对话' }) })}
              </p>
            </div>
          ) : hasDatasets ? (
            <p className="font-mono text-xs leading-5 text-[#A1A1AA]">{formatCount(datasets.length, locale)} 个数据集已就绪</p>
          ) : null}
          {(!hasDatasets || datasetsQ.isError) && <div className="pt-1">{datasetsAction}</div>}
          {hasDatasets && <div className="pt-1">{datasetsAction}</div>}
        </CapabilityCard>

        <CapabilityCard
          index="②"
          title={t('dashboard.cards.tuningTitle', { defaultValue: '模型调优' })}
          desc={t('dashboard.cards.tuningDesc', { defaultValue: '用你的数据让模型变聪明' })}
          status={tuningStatus}
          dashedAfter
        >
          {!jobsQ.isLoading && !jobsQ.isError && !hasJobs ? (
            <div className="space-y-2">
              <p className="font-mono text-sm font-medium leading-5 text-[#FAFAFA]">
                {t('dashboard.empty.training.value', { defaultValue: t('empty.training.value', { defaultValue: '用你的数据让模型变聪明，平均准确率 +9%' }) })}
              </p>
              <p className="font-mono text-xs leading-4 text-[#71717a]">
                {t('dashboard.empty.training.example', { defaultValue: t('empty.training.example', { defaultValue: '示例：Qwen2-0.5B · 1k 样本 → loss 0.82→0.31' }) })}
              </p>
            </div>
          ) : hasJobs ? (
            <p className="font-mono text-xs leading-5 text-[#A1A1AA]">{formatCount(jobs.length, locale)} 个任务 · 最新 {latestJobState}</p>
          ) : null}
          <div className="pt-1">{tuningAction}</div>
        </CapabilityCard>

        <CapabilityCard
          index="③"
          title={t('dashboard.cards.deployTitle', { defaultValue: '模型上线' })}
          desc={t('dashboard.cards.deployDesc', { defaultValue: '2分钟给你一个可调用的 API' })}
          status={deployStatus}
          dashedAfter
        >
          {!deployments.isLoading && !deployments.isError && !hasDeps ? (
            <div className="space-y-2">
              <p className="font-mono text-sm font-medium leading-5 text-[#FAFAFA]">
                {t('dashboard.empty.deployments.value', { defaultValue: t('empty.deployments.value', { defaultValue: '选个模型，2分钟给你一个可调用的 API' }) })}
              </p>
              <p className="font-mono text-xs leading-4 text-[#71717a]">
                {t('dashboard.empty.deployments.example', { defaultValue: t('empty.deployments.example', { defaultValue: '示例：qwen-7b · A100×1 · 2分钟就绪' }) })}
              </p>
            </div>
          ) : hasDeps ? (
            <p className="font-mono text-xs leading-5 text-[#A1A1AA]">{formatCount(deploymentsList.length, locale)} 个部署</p>
          ) : null}
          <div className="pt-1">{deployAction}</div>
        </CapabilityCard>

        <CapabilityCard
          index="④"
          title={t('dashboard.cards.integrationTitle', { defaultValue: '应用集成' })}
          desc={t('dashboard.cards.integrationDesc', { defaultValue: '在线试试效果，满意再拿 Key 去生产' })}
          status={playgroundStatus}
        >
          {!deployments.isLoading && !hasDeps ? (
            <div className="space-y-2">
              <p className="font-mono text-sm font-medium leading-5 text-[#FAFAFA]">
                {t('dashboard.empty.playground.value', { defaultValue: t('empty.playground.value', { defaultValue: '在线试试效果，满意再拿 Key 去生产' }) })}
              </p>
              <p className="font-mono text-xs leading-4 text-[#71717a]">
                {t('dashboard.empty.playground.example', { defaultValue: t('empty.playground.example', { defaultValue: "示例：curl -H 'Authorization: Bearer sk-xxx' /v1/chat/completions" }) })}
              </p>
            </div>
          ) : hasReady ? (
            <p className="font-mono text-xs leading-5 text-[#A1A1AA]">{t('dashboard.playground.tryHint', { defaultValue: '就绪可调用 · 去演练场体验' })}</p>
          ) : (
            <p className="font-mono text-xs leading-5 text-[#A1A1AA]">{t('dashboard.playground.waitingHint', { defaultValue: '等待部署就绪' })}</p>
          )}
          <div className="pt-1">{playgroundAction}</div>
        </CapabilityCard>
      </BlueprintGrid>

      {incrementVisible ? (
        <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
          <BlueprintGridCell className="bg-[#111113] p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">{t('dashboard.increment.title', { defaultValue: '调优效果增量' })}</h3>
                <p className="mt-1 font-mono text-xs leading-5 text-[#A1A1AA]">{t('dashboard.increment.basedOn', { defaultValue: '基于最新已完成任务' })} {String(completedJob?.id ?? '').slice(0, 8)}</p>
              </div>
              <Badge variant="success" className="font-mono text-xs">{t('dashboard.increment.completed', { defaultValue: '已完成' })}</Badge>
            </div>
            {completedMetrics?.hasAcc ? (
              <div className="mt-4 flex flex-wrap items-center gap-3 font-mono text-sm">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#222225] bg-[#000] px-3 py-1.5">
                  <span className="text-[#A1A1AA]">
                    {t('dashboard.increment.before', { defaultValue: '调优前' })} {Math.round((completedMetrics.before as number) * 100)}%
                  </span>
                  <span className="text-[#71717a]">→</span>
                  <span className="font-semibold text-[#FAFAFA]">
                    {t('dashboard.increment.after', { defaultValue: '调优后' })} {Math.round((completedMetrics.after as number) * 100)}%
                  </span>
                  <span className="rounded-full bg-[#22c55e] px-1.5 py-0.5 text-xs font-bold text-white">
                    {t('dashboard.increment.delta', { defaultValue: '+{{n}}%', n: Math.round(((completedMetrics.after as number) - (completedMetrics.before as number)) * 100) })}
                  </span>
                </span>
                {completedMetrics.hasLoss ? (
                  <span className="font-mono text-xs text-[#71717a]">
                    {t('dashboard.increment.lossFallback', {
                      defaultValue: 'loss ↓ {{before}}→{{after}}',
                      before: String(completedMetrics.lossBefore),
                      after: String(completedMetrics.lossAfter),
                    })}
                  </span>
                ) : null}
              </div>
            ) : completedMetrics?.hasLoss ? (
              <div className="mt-4 font-mono text-xs text-[#71717a]">
                {t('dashboard.increment.lossFallback', {
                  defaultValue: 'loss ↓ {{before}}→{{after}}',
                  before: String(completedMetrics.lossBefore),
                  after: String(completedMetrics.lossAfter),
                })}
              </div>
            ) : (
              <p className="mt-4 font-mono text-xs leading-5 text-[#A1A1AA]">
                {t('dashboard.increment.noMetrics', { defaultValue: '暂无评测数据 · 完成后将展示准确率提升' })}
              </p>
            )}
            <p className="mt-2 font-mono text-xs leading-5 text-[#71717a]">{t('dashboard.increment.sourceHint', { defaultValue: '来源 TrainingJob.metrics / ModelVersion.detectionResult · 无评测时回退 loss' })}</p>
          </BlueprintGridCell>
        </BlueprintGrid>
      ) : null}

      <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
        <BlueprintGridCell className="bg-[#111113] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
            {billing.isLoading ? (
              <Badge variant="outline" aria-busy="true" className="motion-safe:animate-pulse">loading</Badge>
            ) : billing.isError ? (
              <span className="text-[#ef4444]">{errorMessage(billing.error)}</span>
            ) : monthlyCost == null && monthlyTokens == null && monthlyRecords == null ? (
              <span className="text-[#A1A1AA]">{t('dashboard.billing.empty')}</span>
            ) : (
              <span className="font-medium text-[#FAFAFA]">
                {t('dashboard.summary.monthUsage', {
                  defaultValue: '本月 {{count}}次 · {{cost}}',
                  count: monthlyTokens != null ? formatCount(monthlyTokens, locale) : monthlyRecords != null ? formatCount(monthlyRecords, locale) : '—',
                  cost: monthlyCost != null ? fmtCny(monthlyCost, locale) : '—',
                })}
              </span>
            )}
          </div>
          <Link
            to="/playground?tab=cost"
            className="inline-flex min-h-8 items-center justify-center rounded-full border border-[#222225] bg-[#000] px-3 text-xs font-medium text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
          >
            {t('dashboard.summary.viewDetail', { defaultValue: '查看详情' })} <span aria-hidden="true" className="ml-1">→</span>
          </Link>
        </BlueprintGridCell>
      </BlueprintGrid>
    </div>
  )
}

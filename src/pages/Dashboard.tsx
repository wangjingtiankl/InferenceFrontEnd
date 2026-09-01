import * as React from 'react'
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Badge, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { fmtCny, getBillingRollup } from '@/lib/billing'
import { formatCount } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { PageHeader } from '@/components/PageHeader'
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
        items.push({ ...dep, reason: t('dashboard.attention.scalingDown') })
      } else if (dep.state === 'idle') {
        const elapsedMs = Date.now() - new Date(dep.updatedAt).getTime()
        const remaining = dep.idleTimeoutSeconds * 1000 - elapsedMs
        const reason =
          remaining > 0 && remaining < 120_000
            ? t('dashboard.attention.idleSoon', { n: Math.max(0, Math.ceil(remaining / 1000)) })
            : t('dashboard.attention.idleGeneric')
        items.push({ ...dep, reason })
      } else if (dep.state === 'failed') {
        items.push({ ...dep, reason: t('dashboard.attention.failed') })
      } else if (dep.state === 'scaled_to_zero') {
        items.push({ ...dep, reason: t('dashboard.attention.scaledToZero') })
      }
    }
    return items.slice(0, 5)
  }, [deploymentsList, t])

  const hasReady = useMemo(
    () => deploymentsList.some((d) => (d as Deployment).state === 'ready' || (d as Deployment).state === 'idle'),
    [deploymentsList],
  )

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
      title: t('dashboard.checklist.upload.title'),
      desc: t('dashboard.checklist.upload.desc'),
      to: '/models',
      done: hasModels,
      icon: Upload,
    },
    {
      id: 'version',
      title: t('dashboard.checklist.version.title'),
      desc: t('dashboard.checklist.version.desc'),
      to: '/models',
      done: hasModels,
      icon: Layers,
    },
    {
      id: 'deploy',
      title: t('dashboard.checklist.deploy.title'),
      desc: t('dashboard.checklist.deploy.desc'),
      to: '/deployments',
      done: hasDeployments,
      icon: Rocket,
    },
    {
      id: 'try',
      title: t('dashboard.checklist.try.title'),
      desc: t('dashboard.checklist.try.desc'),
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
      <PageHeader titleKey="dashboard.title" actions={<span className="motion-status inline-flex motion-reduce:transition-none">{healthBadge}</span>} />

      {(() => {
        const showOnboarding = !models.isLoading && !deployments.isLoading && (!hasModels || !hasDeployments)
        if (!showOnboarding) return null
        const onboardingSteps: { n: string; title: string; desc: string; done: boolean }[] = [
          {
            n: '01',
            title: t('dashboard.quickStart.uploadModel'),
            desc: t('dashboard.quickStart.uploadDesc'),
            done: hasModels,
          },
          {
            n: '02',
            title: t('dashboard.quickStart.detect'),
            desc: t('dashboard.quickStart.detectDesc'),
            done: hasModels,
          },
          {
            n: '03',
            title: t('dashboard.quickStart.deployVerify'),
            desc: t('dashboard.quickStart.deployDesc'),
            done: hasDeployments,
          },
          {
            n: '04',
            title: t('dashboard.quickStart.billingView'),
            desc: t('dashboard.quickStart.billingDesc'),
            done: !!billingRollup && !billing.isError,
          },
        ]
        return (
          <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
            <BlueprintGridCell className="bg-[#000] p-6 motion-reduce:transition-none">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2
                    className="text-base font-semibold leading-tight tracking-tight text-[#FAFAFA]"
                    style={{ fontFamily: '"Source Serif 4", "Noto Serif SC", serif' }}
                  >
                    {t('dashboard.quickStart.startFromZero')}
                  </h2>
                  <p className="mt-1 font-mono text-xs leading-5 text-[#A1A1AA]">{t('dashboard.quickStart.fourSteps')}</p>
                  <p className="mt-1 font-mono text-xs tracking-wide text-[#71717a]" aria-hidden="true">
                    {t('dashboard.quickStart.clickToSwitch')}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 border border-[#222225] bg-[#111113] px-2.5 py-1 font-mono text-xs text-[#A1A1AA]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#6366F1] motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                  {t('dashboard.quickStart.guide')}
                </span>
              </div>

              <ol className="mt-5 grid gap-2 sm:grid-cols-2" aria-label={t('dashboard.quickStart.checklistLabel')}>
                {onboardingSteps.map((step) => (
                  <li
                    key={step.n}
                    className={`flex items-start gap-3 border bg-[#111113] px-3 py-3 ${step.done ? 'border-[#22c55e]/30' : 'border-[#222225]'}`}
                  >
                    <span
                      className={`mt-1 h-2 w-2 shrink-0 rounded-full ${step.done ? 'bg-[#22c55e] shadow-[0_0_8px_rgba(34,197,94,0.4)]' : 'border border-[#71717a] bg-transparent'}`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-xs tracking-wide text-[#71717a]">{step.n}</span>
                        <span className="text-sm font-medium leading-none text-[#FAFAFA]">{step.title}</span>
                        {step.done ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#22c55e]" aria-hidden="true" />
                        ) : (
                          <Circle className="h-3.5 w-3.5 shrink-0 text-[#71717a]" aria-hidden="true" />
                        )}
                        <span className={`ml-auto font-mono text-xs ${step.done ? 'text-[#22c55e]' : 'text-[#71717a]'}`}>
                          {step.done ? t('dashboard.quickStart.done') : t('dashboard.quickStart.todo')}
                        </span>
                      </span>
                      <span className="mt-1 block font-mono text-xs leading-5 text-[#A1A1AA]">{step.desc}</span>
                    </span>
                  </li>
                ))}
              </ol>

              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  to="/models"
                  className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#6366F1] px-4 text-sm font-medium text-white hover:bg-[#6366F1]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
                >
                  <Upload className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  {t('dashboard.actions.uploadModel')}
                </Link>
                <Link
                  to="/deployments"
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#222225] bg-[#111113] px-4 text-sm font-medium text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
                >
                  <Rocket className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  {t('dashboard.actions.goDeploy')}
                </Link>
                <Link
                  to="/billing"
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#222225] bg-[#111113] px-4 text-sm font-medium text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
                >
                  <Wallet className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  {t('dashboard.actions.viewBilling')}
                </Link>
              </div>

              <div
                aria-hidden="true"
                className="mt-4 flex items-center gap-3 border border-dashed border-[#222225] bg-[#000] px-3 py-3 opacity-60"
              >
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-[#222225] bg-[#111113] font-mono text-xs text-[#71717a]">
                  {t('common.demo', { defaultValue: 'DEMO' })}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-xs font-medium text-[#FAFAFA]">demo-qwen-7b</span>
                  <span className="block truncate font-mono text-xs leading-5 text-[#A1A1AA]">
                    {t('dashboard.actions.demoPreview')}
                  </span>
                </span>
                <span className="hidden sm:inline-flex items-center gap-1.5 font-mono text-xs text-[#71717a]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#71717a]" aria-hidden="true" />
                  {t('dashboard.actions.preview')}
                </span>
              </div>
              <div className="mt-2 font-mono text-xs leading-5 text-[#71717a]">{t('dashboard.actions.demoNote')}</div>
            </BlueprintGridCell>
          </BlueprintGrid>
        )
      })()}

      <BlueprintGrid cols={3} className="gap-px bg-[#222225]">
        <BlueprintGridCell className="bg-[#111113] p-6 motion-reduce:transition-none min-h-[148px] flex flex-col">
          <div className="space-y-1.5">
            <h2 className="flex items-center gap-2 font-mono text-sm font-semibold tracking-tight text-[#FAFAFA]">
              <Database className="h-4 w-4 text-[#A1A1AA]" aria-hidden="true" />
              {t('dashboard.models.title')}
            </h2>
            <p className="font-mono text-xs tabular-nums text-[#A1A1AA]">{t('dashboard.models.subtitle')}</p>
          </div>
          <div className="mt-4 flex-1 space-y-3">
            {models.isLoading ? (
              <Badge variant="outline" aria-busy="true" aria-label={t('dashboard.models.loading')} className="motion-safe:animate-pulse motion-reduce:animate-none font-mono text-xs">
                {t('dashboard.models.loading')}
              </Badge>
            ) : models.isError ? (
              <div role="alert" className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">
                <p className="font-mono text-xs leading-5 break-words">{errorMessage(models.error)}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
                  onClick={() => void models.refetch()}
                >
                  {t('dashboard.models.retry')}
                </Button>
              </div>
            ) : !hasModels ? (
              <div className="space-y-3">
                <div className="rounded-none border border-dashed border-[#222225] bg-[#000] px-3 py-3 flex items-center gap-2 motion-reduce:transition-none">
                  <Badge variant="secondary" className="font-mono text-xs">
                    0
                  </Badge>
                  <span className="text-xs text-[#A1A1AA]">{t('dashboard.models.empty')}</span>
                </div>
                <Link
                  to="/models"
                  className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#6366F1] px-4 text-sm font-medium text-white shadow-none hover:bg-[#6366F1]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
                >
                  {t('dashboard.models.goUpload')}
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <Link
                  to="/models"
                  className="inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none rounded-full"
                  aria-label={t('dashboard.models.countAria', { count: formatCount(modelCount, locale) })}
                >
                  <Badge variant={stateBadge('available')} className="font-mono text-xs">
                    {formatCount(modelCount, locale)}
                  </Badge>
                </Link>
                <div>
                  <Link
                    to="/models"
                    className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#222225] bg-[#111113] px-4 text-sm font-medium text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
                  >
                    {t('dashboard.models.manage')}
                  </Link>
                </div>
              </div>
            )}
          </div>
        </BlueprintGridCell>

        <BlueprintGridCell className="bg-[#111113] p-6 motion-reduce:transition-none min-h-[148px] flex flex-col">
          <div className="space-y-1.5">
            <h2 className="flex items-center gap-2 font-mono text-sm font-semibold tracking-tight text-[#FAFAFA]">
              <Server className="h-4 w-4 text-[#A1A1AA]" aria-hidden="true" />
              {t('dashboard.deployments.title')}
            </h2>
            <p className="font-mono text-xs tabular-nums text-[#A1A1AA]">{t('dashboard.deployments.subtitle')}</p>
          </div>
          <div className="mt-4 flex-1 space-y-3">
            {deployments.isLoading ? (
              <Badge variant="outline" aria-busy="true" aria-label={t('dashboard.deployments.loading')} className="motion-safe:animate-pulse motion-reduce:animate-none font-mono text-xs">
                {t('dashboard.deployments.loading')}
              </Badge>
            ) : deployments.isError ? (
              <div role="alert" className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">
                <p className="font-mono text-xs leading-5 break-words">{errorMessage(deployments.error)}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
                  onClick={() => void deployments.refetch()}
                >
                  {t('dashboard.deployments.retry')}
                </Button>
              </div>
            ) : !hasDeployments ? (
              <div className="space-y-3">
                <div className="rounded-none border border-dashed border-[#222225] bg-[#000] px-3 py-3 flex items-center gap-2 motion-reduce:transition-none">
                  <Badge variant="secondary" className="font-mono text-xs">
                    0
                  </Badge>
                  <span className="text-xs text-[#A1A1AA]">{t('dashboard.deployments.empty')}</span>
                </div>
                <Link
                  to="/deployments"
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#222225] bg-[#111113] px-4 text-sm font-medium text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
                >
                  {t('dashboard.deployments.viewDeployments')}
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <Link
                  to="/deployments"
                  className="inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none rounded-full"
                  aria-label={t('dashboard.deployments.countAria', { count: formatCount(deploymentCount, locale) })}
                >
                  <Badge variant={stateBadge('ready')} className="font-mono text-xs">
                    {formatCount(deploymentCount, locale)}
                  </Badge>
                </Link>
                <div>
                  <Link
                    to="/deployments"
                    className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#222225] bg-[#111113] px-4 text-sm font-medium text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
                  >
                    {t('dashboard.deployments.viewDeployments')}
                  </Link>
                </div>
              </div>
            )}
          </div>
        </BlueprintGridCell>

        <BlueprintGridCell className="bg-[#111113] p-6 motion-reduce:transition-none min-h-[148px] flex flex-col">
          <div className="space-y-1.5">
            <h2 className="flex items-center gap-2 font-mono text-sm font-semibold tracking-tight text-[#FAFAFA]">
              <Wallet className="h-4 w-4 text-[#A1A1AA]" aria-hidden="true" />
              {t('dashboard.billing.title')}
            </h2>
            <p className="font-mono text-xs tabular-nums text-[#A1A1AA]">{t('dashboard.billing.subtitle')}</p>
          </div>
          <div className="mt-4 flex-1 space-y-3">
            {billing.isLoading ? (
              <Badge variant="outline" aria-busy="true" className="motion-safe:animate-pulse motion-reduce:animate-none font-mono text-xs">
                {t('dashboard.billing.loading')}
              </Badge>
            ) : billing.isError ? (
              <div role="alert" className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">
                <p className="font-mono text-xs leading-5 break-words">{errorMessage(billing.error)}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
                  onClick={() => void billing.refetch()}
                >
                  {t('dashboard.billing.retry')}
                </Button>
              </div>
            ) : monthlyCost == null && monthlyTokens == null && monthlyRecords == null ? (
              <div className="space-y-2">
                <div className="font-mono text-lg font-semibold text-[#FAFAFA]">{fmtCny(0, locale)}</div>
                <p className="text-xs text-[#A1A1AA]">{t('dashboard.billing.empty')}</p>
                <Link
                  to="/billing"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-[#222225] bg-[#111113] px-4 text-sm font-medium text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
                >
                  {t('dashboard.billing.viewBilling')} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-mono text-xl font-semibold text-[#FAFAFA]">{monthlyCost != null ? fmtCny(monthlyCost, locale) : fmtCny(0, locale)}</span>
                </div>
                <div className="flex flex-wrap gap-2 text-xs font-mono text-[#A1A1AA]">
                  {monthlyTokens != null ? <span>{t('billing.tokensCount', { count: formatCount(monthlyTokens, locale) })}</span> : null}
                  {monthlyTokens != null && monthlyRecords != null ? <span aria-hidden="true">·</span> : null}
                  {monthlyRecords != null ? <span>{t('dashboard.billing.records', { count: formatCount(monthlyRecords, locale) })}</span> : null}
                </div>
                <Link
                  to="/billing"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-[#222225] bg-[#111113] px-4 text-sm font-medium text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
                >
                  {t('dashboard.billing.viewBilling')} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>

      <div className="grid gap-4 md:grid-cols-5">
        <div className="md:col-span-3">
          <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
            <BlueprintGridCell className="bg-[#111113] p-6 motion-reduce:transition-none">
              <div className="space-y-1.5">
                <h2 className="flex items-center gap-2 font-mono text-sm font-semibold tracking-tight text-[#FAFAFA]">
                  <Activity className="h-4 w-4 text-[#A1A1AA]" aria-hidden="true" />
                  {t('dashboard.distribution.title')}
                </h2>
                <p className="font-mono text-xs tabular-nums text-[#A1A1AA]">{t('dashboard.distribution.subtitle')}</p>
              </div>
              <div className="mt-4">
                {deployments.isLoading ? (
                  <div className="h-16 rounded-none bg-[#111113] motion-safe:animate-pulse motion-reduce:animate-none" aria-busy="true" aria-label={t('dashboard.distribution.loading')} />
                ) : deployments.isError ? (
                  <div className="rounded-none border border-dashed border-[#222225] bg-[#000] px-3 py-3 text-sm text-[#A1A1AA] motion-reduce:transition-none">{t('dashboard.distribution.loadFailed')}</div>
                ) : deploymentCount === 0 ? (
                  <div className="rounded-none border border-dashed border-[#222225] bg-[#000] px-3 py-3 text-sm text-[#A1A1AA] motion-reduce:transition-none">{t('dashboard.distribution.empty')}</div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {distributionEntries.map(([state, count]) => (
                        <span key={state} className="inline-flex items-center gap-1.5 rounded-full border border-[#222225] bg-[#111113] px-2.5 py-1 text-xs motion-reduce:transition-none">
                          <Badge variant={stateBadge(state)} className="px-1.5 py-0 text-[12px] leading-none">
                            {state}
                          </Badge>
                          <span className="font-mono text-[#FAFAFA]">{formatCount(count ?? 0, locale)}</span>
                        </span>
                      ))}
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#222225]">
                      <div className="flex h-full">
                        {distributionEntries.map(([state, count]) => {
                          const c = count ?? 0
                          const pct = deploymentCount ? (c / deploymentCount) * 100 : 0
                          const bg =
                            state === 'ready' || state === 'idle'
                              ? 'bg-[#22c55e]'
                              : state === 'failed'
                                ? 'bg-[#ef4444]'
                                : state === 'scaling_down' || state === 'scaled_to_zero'
                                  ? 'bg-[#A1A1AA]'
                                  : 'bg-[#6366F1]'
                          return <div key={state} className={bg} style={{ width: `${pct}%` }} aria-hidden="true" />
                        })}
                      </div>
                    </div>
                    <p className="text-xs text-[#A1A1AA]">{t('dashboard.distribution.countNote', { count: formatCount(deploymentCount, locale) })}</p>
                  </div>
                )}
              </div>
            </BlueprintGridCell>
          </BlueprintGrid>
        </div>

        <div className="md:col-span-2">
          <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
            <BlueprintGridCell className="bg-[#111113] p-6 motion-reduce:transition-none">
              <div className="space-y-1.5">
                <h2 className="flex items-center gap-2 font-mono text-sm font-semibold tracking-tight text-[#FAFAFA]">
                  <AlertTriangle className="h-4 w-4 text-[#A1A1AA]" aria-hidden="true" />
                  {t('dashboard.attention.title')}
                </h2>
                <p className="font-mono text-xs tabular-nums text-[#A1A1AA]">{t('dashboard.attention.subtitle')}</p>
              </div>
              <div className="mt-4">
                {deployments.isLoading ? (
                  <div className="space-y-2" aria-busy="true">
                    <div className="h-11 rounded-none bg-[#111113] motion-safe:animate-pulse motion-reduce:animate-none" />
                    <div className="h-11 rounded-none bg-[#111113] motion-safe:animate-pulse motion-reduce:animate-none" />
                  </div>
                ) : attention.length === 0 ? (
                  <div className="flex items-start gap-2 rounded-none border border-dashed border-[#222225] bg-[#000] px-3 py-3 motion-reduce:transition-none">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22c55e]" aria-hidden="true" />
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-[#FAFAFA]">{t('dashboard.attention.allGood')}</p>
                      <p className="text-xs leading-4 text-[#A1A1AA]">{t('dashboard.attention.allGoodDesc')}</p>
                    </div>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {attention.map((dep) => (
                      <li key={dep.id}>
                        <Link
                          to={`/deployments/${dep.id}`}
                          className="flex min-h-11 items-center justify-between gap-3 rounded-none border border-[#222225] bg-[#111113] px-3 py-2 text-left hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-mono text-xs font-medium text-[#FAFAFA]" title={dep.name}>
                              {dep.name}
                            </span>
                            <span className="block truncate text-xs text-[#A1A1AA]">{dep.reason}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <Badge variant={stateBadge(dep.state)} className="text-[12px]">
                              {dep.state}
                            </Badge>
                            <Clock className="h-3.5 w-3.5 text-[#A1A1AA]" aria-hidden="true" />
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

      <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
        <BlueprintGridCell className="bg-[#111113] p-6 motion-reduce:transition-none">
          <div className="space-y-1.5">
            <h2 className="font-mono text-sm font-semibold tracking-tight text-[#FAFAFA]">{t('dashboard.quickStart2.title')}</h2>
            <p className="font-mono text-xs tabular-nums text-[#A1A1AA]">{t('dashboard.quickStart2.subtitle')}</p>
          </div>
          <ol className="mt-4 space-y-2" aria-label={t('dashboard.quickStart2.checklistLabel')}>
            {checklist.map((step, idx) => {
              const Icon = step.icon
              const done = step.done
              return (
                <li key={step.id}>
                  <Link
                    to={step.to}
                    className="flex min-h-11 items-center gap-3 rounded-none border border-[#222225] bg-[#111113] px-3 py-3 hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
                    aria-label={`${step.title} — ${done ? t('dashboard.quickStart.done') : t('dashboard.quickStart.todo')}`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111113]">
                      <Icon className="h-4 w-4 text-[#A1A1AA]" aria-hidden="true" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="text-sm font-medium text-[#FAFAFA]">
                          {idx + 1}. {step.title}
                        </span>
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-[#22c55e]" aria-hidden="true" />
                        ) : (
                          <Circle className="h-4 w-4 text-[#71717a]" aria-hidden="true" />
                        )}
                      </span>
                      <span className="block text-xs text-[#A1A1AA]">{step.desc}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#71717a]" aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </ol>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/models"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#222225] bg-[#111113] px-4 text-sm font-medium text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
            >
              <Database className="mr-1.5 h-4 w-4" aria-hidden="true" />
              {t('dashboard.quickStart2.goModels')}
            </Link>
            <Link
              to="/deployments"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#222225] bg-[#111113] px-4 text-sm font-medium text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
            >
              <Server className="mr-1.5 h-4 w-4" aria-hidden="true" />
              {t('dashboard.quickStart2.goDeployments')}
            </Link>
            <Link
              to="/playground"
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#6366F1] px-4 text-sm font-medium text-white shadow-none hover:bg-[#6366F1]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] motion-reduce:transition-none"
            >
              <Play className="mr-1.5 h-4 w-4" aria-hidden="true" />
              {t('dashboard.quickStart2.goPlayground')}
            </Link>
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>
    </div>
  )
}

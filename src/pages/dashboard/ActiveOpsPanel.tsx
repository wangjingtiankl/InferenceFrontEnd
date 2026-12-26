import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Box, GraduationCap, Play, Rocket, Scale } from 'lucide-react'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { toDeploymentView } from '@/lib/deploymentView'
import { isDeploymentPollable, isEvalActive, isTrainingActive } from '@/lib/states'
import { shortId } from '@/lib/unwrap'
import type { Deployment, EvalRun, TrainingJob } from '@/types/api'

const EXPIRY_WINDOW_MS = 72 * 3600 * 1000

export function ActiveOpsPanel({
  deployments,
  jobs,
  evalRuns,
}: {
  deployments: Deployment[]
  jobs: TrainingJob[]
  evalRuns: EvalRun[]
}) {
  const { t } = useTranslation()
  const [now] = useState(() => Date.now())

  const expiringDeployments = deployments.filter((d) => {
    const view = toDeploymentView(d)
    if (view.kind !== 'reserved' || !view.reservedUntil) return false
    const ts = Date.parse(view.reservedUntil)
    return Number.isFinite(ts) && ts > now && ts - now <= EXPIRY_WINDOW_MS
  })

  const failedDeployments = deployments.filter((d) => d.state === 'failed')
  const failedJobs = jobs.filter((j) => j.state === 'failed')
  const failedEvals = evalRuns.filter((r) => r.state === 'failed')

  const activeJobs = jobs.filter((j) => isTrainingActive(j.state))
  const activeEvals = evalRuns.filter((r) => isEvalActive(r.state))
  const activeDeployments = deployments.filter((d) => isDeploymentPollable(d.state))
  const hasActiveQueue = activeJobs.length > 0 || activeEvals.length > 0 || activeDeployments.length > 0

  const alertItems: Array<{ id: string; label: string; badge: string; variant: 'warning' | 'danger'; to: string }> = [
    ...expiringDeployments.map((d) => ({
      id: `exp:${d.id}`,
      label: t('consoleUx.dashboard.expiringSoon', { name: d.name }),
      badge: t('consoleUx.dashboard.renewAction'),
      variant: 'warning' as const,
      to: `/deployments/${d.id}`,
    })),
    ...failedDeployments.slice(0, 3).map((d) => ({
      id: `dep-fail:${d.id}`,
      label: t('consoleUx.dashboard.failedDeployment', { name: d.name }),
      badge: humanStateLabel(d.state, { t, domain: 'deployment' }).label,
      variant: 'danger' as const,
      to: `/deployments/${d.id}`,
    })),
    ...failedJobs.slice(0, 3).map((j) => ({
      id: `job-fail:${j.id}`,
      label: t('consoleUx.dashboard.failedTraining', { id: shortId(j.id) }),
      badge: humanStateLabel(j.state, { t, domain: 'training' }).label,
      variant: 'danger' as const,
      to: `/training/${j.id}`,
    })),
    ...failedEvals.slice(0, 3).map((r) => ({
      id: `eval-fail:${r.id}`,
      label: t('consoleUx.dashboard.failedEval', { id: shortId(r.id) }),
      badge: humanStateLabel(r.state, { t, domain: 'eval' }).label,
      variant: 'danger' as const,
      to: `/eval/${r.id}`,
    })),
  ]

  const panelCount = (alertItems.length > 0 ? 1 : 0) + (hasActiveQueue ? 1 : 0)

  const quickActions = [
    { to: '/models?new=1', label: t('models.importModel'), icon: Box, primary: false },
    { to: '/deployments?new=1', label: t('deployments.list.newDeploy'), icon: Rocket, primary: true },
    { to: '/playground', label: t('nav.integration'), icon: Play, primary: false },
    { to: '/training?new=1', label: t('training.submit.title'), icon: GraduationCap, primary: false },
    { to: '/eval?new=1', label: t('eval.submit.title'), icon: Scale, primary: false },
  ]

  return (
    <div className="border-b border-enterprise-border bg-enterprise-bg">
      <div className="flex flex-wrap items-center gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
        <span className="mr-1 font-mono text-eyebrow uppercase text-enterprise-subtle">
          {t('consoleUx.dashboard.quickActions')}
        </span>
        {quickActions.map((a) => {
          const Icon = a.icon
          return (
            <Link
              key={a.to}
              to={a.to}
              className={
                a.primary
                  ? 'inline-flex h-8 items-center gap-1.5 rounded-full bg-enterprise-indigo px-3.5 text-xs font-medium text-white transition-colors hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'
                  : 'inline-flex h-8 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-bg px-3 text-xs font-medium text-enterprise-text transition-colors hover:border-enterprise-dim hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'
              }
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{a.label}</span>
            </Link>
          )
        })}
      </div>

      {alertItems.length > 0 || hasActiveQueue ? (
        <BlueprintGrid cols={panelCount === 2 ? 2 : 1} className="border-0 gap-px bg-enterprise-border">
          {alertItems.length > 0 ? (
            <BlueprintGridCell className="bg-enterprise-surface p-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-enterprise-warning" aria-hidden="true" />
                <h2 className="text-section text-enterprise-text">{t('consoleUx.dashboard.attentionTitle')}</h2>
                <Badge variant="warning" className="font-mono text-xs tabular-nums">{alertItems.length}</Badge>
              </div>
              <ul className="mt-2 divide-y divide-enterprise-border">
                {alertItems.slice(0, 5).map((item) => (
                  <li key={item.id}>
                    <Link
                      to={item.to}
                      className="flex items-center justify-between gap-2 py-2 text-xs text-enterprise-text hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                    >
                      <span className="min-w-0 truncate">{item.label}</span>
                      <Badge variant={item.variant} className="shrink-0 font-mono text-xs">{item.badge}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            </BlueprintGridCell>
          ) : null}

          {hasActiveQueue ? (
            <BlueprintGridCell className="bg-enterprise-surface p-4">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-enterprise-indigo landing-status-pulse" aria-hidden="true" />
                <h2 className="text-section text-enterprise-text">{t('consoleUx.dashboard.activeQueueTitle')}</h2>
                <Badge variant="outline" className="font-mono text-xs tabular-nums">
                  {activeJobs.length + activeEvals.length + activeDeployments.length}
                </Badge>
              </div>
              <ul className="mt-2 divide-y divide-enterprise-border">
                {activeDeployments.slice(0, 4).map((d) => (
                  <li key={d.id}>
                    <Link
                      to={`/deployments/${d.id}`}
                      className="flex items-center justify-between gap-2 py-2 text-xs text-enterprise-text hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                    >
                      <span className="min-w-0 truncate">{d.name}</span>
                      <Badge variant={stateBadge(d.state)} className="shrink-0 whitespace-nowrap font-mono text-xs">
                        {humanStateLabel(d.state, { t, domain: 'deployment' }).label}
                      </Badge>
                    </Link>
                  </li>
                ))}
                {activeJobs.slice(0, 4).map((j) => (
                  <li key={j.id}>
                    <Link
                      to={`/training/${j.id}`}
                      className="flex items-center justify-between gap-2 py-2 text-xs text-enterprise-text hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                    >
                      <span className="min-w-0 truncate font-mono">
                        {t('nav.tuning')} · {shortId(j.id)} ({j.method})
                      </span>
                      <Badge variant={stateBadge(j.state)} className="shrink-0 font-mono text-xs">
                        {humanStateLabel(j.state, { t, domain: 'training' }).label}
                      </Badge>
                    </Link>
                  </li>
                ))}
                {activeEvals.slice(0, 4).map((r) => (
                  <li key={r.id}>
                    <Link
                      to={`/eval/${r.id}`}
                      className="flex items-center justify-between gap-2 py-2 text-xs text-enterprise-text hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                    >
                      <span className="min-w-0 truncate font-mono">
                        {t('nav.eval')} · {shortId(r.id)} ({r.scorer.type})
                      </span>
                      <Badge variant={stateBadge(r.state, 'eval')} className="shrink-0 font-mono text-xs">
                        {humanStateLabel(r.state, { t, domain: 'eval' }).label}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            </BlueprintGridCell>
          ) : null}
        </BlueprintGrid>
      ) : null}
    </div>
  )
}

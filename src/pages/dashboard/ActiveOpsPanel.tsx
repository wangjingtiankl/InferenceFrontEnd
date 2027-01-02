import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Box, GraduationCap, Play, Rocket, Scale } from 'lucide-react'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { buttonClasses } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { toDeploymentView } from '@/lib/deploymentView'
import { isEvalActive, isTrainingActive } from '@/lib/states'
import { shortId } from '@/lib/unwrap'
import { explainEvalRunError, explainStoredError } from '@/lib/error-taxonomy'
import type { Deployment, EvalRun, TrainingJob } from '@/types/api'

const EXPIRY_WINDOW_MS = 72 * 3600 * 1000

export function ActiveOpsPanel({
  deployments,
  jobs,
  evalRuns,
  names,
  children,
}: {
  deployments: Deployment[]
  jobs: TrainingJob[]
  evalRuns: EvalRun[]
  names?: ReadonlyMap<string, string>
  children?: React.ReactNode
}) {
  const { t } = useTranslation()
  const [now] = useState(() => Date.now())
  const [handled, setHandled] = useState<ReadonlySet<string>>(() => new Set())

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
  const hasActiveQueue = activeJobs.length > 0 || activeEvals.length > 0

  const alertItems: Array<{ id: string; label: string; cause?: string; badge: string; variant: 'warning' | 'danger'; to: string }> = [
    ...expiringDeployments.map((d) => ({
      id: `exp:${d.id}:${d.reservedUntil}`,
      label: t('consoleUx.dashboard.expiringSoon', { name: d.name }),
      badge: t('consoleUx.dashboard.renewAction'),
      variant: 'warning' as const,
      to: `/deployments/${d.id}`,
    })),
    ...failedDeployments.map((d) => ({
      id: `dep-fail:${d.id}:${d.updatedAt}`,
      label: t('consoleUx.dashboard.failedDeployment', { name: d.name }),
      badge: t('dashboard.nextStep.diagnose'),
      variant: 'danger' as const,
      to: `/deployments/${d.id}`,
    })),
    ...failedJobs.map((j) => ({
      id: `job-fail:${j.id}:${j.updatedAt}`,
      label: t('consoleUx.dashboard.failedTraining', { id: names?.get(j.baseVersionId) ?? shortId(j.id) }),
      cause: explainStoredError(j.error, t, ''),
      badge: t('dashboard.nextStep.diagnose'),
      variant: 'danger' as const,
      to: `/training/${j.id}`,
    })),
    ...failedEvals.map((r) => ({
      id: `eval-fail:${r.id}:${r.updatedAt}`,
      label: t('consoleUx.dashboard.failedEval', { id: names?.get(r.candidateVersionId) ?? shortId(r.id) }),
      cause: r.errorCode ? explainEvalRunError(r.errorCode, t, '') : '',
      badge: t('dashboard.nextStep.diagnose'),
      variant: 'danger' as const,
      to: `/eval/${r.id}`,
    })),
  ]

  const groups = new Map<string, typeof alertItems>()
  const done = alertItems.filter(item => handled.has(item.id))
  for (const item of alertItems) {
    if (handled.has(item.id)) continue
    const key = item.cause || item.id
    const group = groups.get(key)
    if (group) group.push(item)
    else groups.set(key, [item])
  }
  function alertRow(item: typeof alertItems[number]) {
    const checked = handled.has(item.id)
    return <li key={item.id} className="flex items-center gap-4 text-xs">
      <Link to={item.to} className="flex min-w-0 flex-1 items-center justify-between gap-2 py-2 text-enterprise-text hover:text-enterprise-indigo">
        <span className="min-w-0 truncate" title={item.label}>{item.label}</span>
        <Badge variant={item.variant} className="shrink-0 text-xs">{item.badge} →</Badge>
      </Link>
      <button type="button" className="py-2 text-enterprise-muted hover:text-enterprise-indigo" onClick={() => {
        const next = new Set(handled)
        if (checked) next.delete(item.id)
        else next.add(item.id)
        setHandled(next)
      }}>{t(checked ? 'studio.restore' : 'studio.markHandled')}</button>
    </li>
  }

  const panelCount = (alertItems.length > 0 ? 1 : 0) + (hasActiveQueue ? 1 : 0)

  const quickActions = [
    { to: '/models?new=1', label: t('models.importModel'), icon: Box },
    { to: '/deployments?new=1', label: t('deployments.list.newDeploy'), icon: Rocket },
    { to: '/playground', label: t('nav.integration'), icon: Play },
    { to: '/training?new=1', label: t('training.submit.title'), icon: GraduationCap },
    { to: '/eval?new=1', label: t('eval.submit.title'), icon: Scale },
  ]

  const actions = (
      <div className="desk-actions flex flex-wrap items-center gap-2">
        <span className="mr-1 font-mono text-eyebrow uppercase text-enterprise-subtle">
          {t('consoleUx.dashboard.quickActions')}
        </span>
        {quickActions.map((a) => {
          const Icon = a.icon
          return (
            <Link
              key={a.to}
              to={a.to}
              className={cn(buttonClasses('secondary', 'sm'), 'gap-1.5 px-3 text-xs')}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{a.label}</span>
            </Link>
          )
        })}
      </div>
  )
  return (
    <div className="desk-ops">
      {children}
      {alertItems.length > 0 || hasActiveQueue ? (
        <BlueprintGrid cols={panelCount === 2 ? 2 : 1}>
          {alertItems.length > 0 ? (
            <BlueprintGridCell className="desk-attention bg-enterprise-surface p-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-enterprise-warning" aria-hidden="true" />
                <h2 className="text-section text-enterprise-text">{t('consoleUx.dashboard.attentionTitle')}</h2>
                <Badge variant="warning" className="font-mono text-xs tabular-nums">{alertItems.length - done.length}</Badge>
              </div>
              <p className="mt-1 text-xs text-enterprise-muted">{t('studio.attention')}</p>
              <div className="mt-2 max-h-64 divide-y divide-enterprise-border overflow-auto">
                {Array.from(groups, ([key, group]) => <div key={key}>
                  {group[0]?.cause && <p className="pt-2 text-xs font-medium text-enterprise-muted">{group[0].cause}{group.length > 1 ? ` · ${group.length}` : ''}</p>}
                  <ul>{group.map(alertRow)}</ul>
                </div>)}
                {done.length > 0 && <details className="py-2 text-xs text-enterprise-muted">
                  <summary className="cursor-pointer">{t('studio.handled')} · {done.length}</summary>
                  <ul>{done.map(alertRow)}</ul>
                </details>}
              </div>
            </BlueprintGridCell>
          ) : null}

          {hasActiveQueue ? (
            <BlueprintGridCell className="bg-enterprise-surface p-4">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-enterprise-indigo landing-status-pulse" aria-hidden="true" />
                <h2 className="text-section text-enterprise-text">{t('consoleUx.dashboard.activeQueueTitle')}</h2>
                <Badge variant="outline" className="font-mono text-xs tabular-nums">
                  {activeJobs.length + activeEvals.length}
                </Badge>
              </div>
              <ul className="mt-2 divide-y divide-enterprise-border">
                {activeJobs.slice(0, 4).map((j) => (
                  <li key={j.id}>
                    <Link
                      to={`/training/${j.id}`}
                      className="flex items-center justify-between gap-2 py-2 text-xs text-enterprise-text hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                    >
                      <span className="min-w-0 truncate font-mono">
                        {t('nav.tuning')} · {names?.get(j.baseVersionId) ?? shortId(j.id)} ({t(`training.methods.${j.method}`, { defaultValue: j.method })})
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
                        {t('nav.eval')} · {names?.get(r.candidateVersionId) ?? shortId(r.id)} ({t(`eval.scorers.${r.scorer.type}`, { defaultValue: r.scorer.type })})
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
      {actions}
    </div>
  )
}

import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Deployment, EvalRun, TrainingJob } from '@/types/api'
import { useLocale } from '@/stores/locale'
import { formatPrice, formatScore } from '@/lib/format'
import { useVersionModelDisplay } from '@/lib/modelDisplay'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { deriveLatestEvalScenario, deriveProjectSummary, summarizeDeployments } from './projectSummary'

export type PairedComparison = {
  winner: 'candidate' | 'base' | 'tie'
  candidateAvgScore: number
  baseAvgScore: number
  delta: number
}

const linkCls =
  'text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'

export function ProjectSummaryBand({
  projectId,
  candidate,
  jobs,
  runs,
  deployments,
  comparison,
  comparisonLoading,
  pairedRunId,
}: {
  projectId: string
  candidate?: TrainingJob
  jobs: readonly TrainingJob[]
  runs: readonly EvalRun[]
  deployments: readonly Deployment[]
  comparison: PairedComparison | null
  comparisonLoading: boolean
  pairedRunId: string | null
}) {
  const { t } = useTranslation()
  const { locale } = useLocale()

  const summary = deriveProjectSummary(jobs, runs)
  const service = summarizeDeployments(deployments)
  const latestTrained = candidate ?? [...jobs]
    .filter((j) => j.state === 'completed' && j.outputVersionId)
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))[0]
  const outputDisplay = useVersionModelDisplay(
    latestTrained?.outputVersionId ? [latestTrained.outputVersionId] : [],
  )

  const evalCreateTo = latestTrained?.outputVersionId
    ? `/eval?new=1&projectId=${encodeURIComponent(projectId)}&candidateVersionId=${encodeURIComponent(latestTrained.outputVersionId)}${latestTrained.baseVersionId ? `&baseVersionId=${encodeURIComponent(latestTrained.baseVersionId)}` : ''}`
    : `/eval?new=1&projectId=${encodeURIComponent(projectId)}`

  const derivation = deriveLatestEvalScenario({
    outputVersionId: latestTrained?.outputVersionId,
    runs,
    winner: comparison?.winner ?? null,
  })
  const newestCompletedRun = [...runs]
    .filter((r) => r.state === 'completed')
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))[0]
  const matchedRunTo = derivation.matchedRunId ? `/eval/${derivation.matchedRunId}` : pairedRunId ? `/eval/${pairedRunId}` : null

  const feeValue = (cents: number | null) => (cents == null ? '—' : formatPrice(cents / 100, { locale }))

  return (
    <section aria-label={t('projects.summary.title')} className="project-summary">
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="border border-enterprise-border bg-enterprise-surface p-3">
          <p className="text-xs font-medium text-enterprise-muted">{t('projects.summary.outputLabel')}</p>
          {latestTrained?.outputVersionId ? (
            <>
              <p className="mt-1 break-all text-sm font-semibold text-enterprise-text">
                {outputDisplay.get(latestTrained.outputVersionId) ?? latestTrained.outputVersionId}
              </p>
              <Link to={`/training/${latestTrained.id}`} className={`${linkCls} mt-1 inline-block text-xs`}>
                {t('projects.summary.viewJob')}
              </Link>
            </>
          ) : (
            <p className="mt-1 text-sm text-enterprise-muted">{t('projects.summary.noOutput')}</p>
          )}
        </div>

        <div className="border border-enterprise-border bg-enterprise-surface p-3">
          <p className="text-xs font-medium text-enterprise-muted">{t('projects.summary.evalLabel')}</p>
          {comparison && pairedRunId === derivation.matchedRunId ? (
            <p className="mt-1 font-mono text-sm tabular-nums text-enterprise-text">
              <span className="project-score"><small>{t('eval.report.baseLeg')}</small>{formatScore(comparison.baseAvgScore)}</span>
              <span aria-hidden="true"> → </span>
              <span className="project-score"><small>{t('eval.report.candidateLeg')}</small>{formatScore(comparison.candidateAvgScore)}</span>{' '}
              <span className={comparison.delta > 0 ? 'text-enterprise-success' : comparison.delta < 0 ? 'text-enterprise-danger' : 'text-enterprise-muted'}>
                ({comparison.delta > 0 ? '+' : ''}
                {formatScore(comparison.delta)})
              </span>
            </p>
          ) : comparisonLoading ? (
            <p className="mt-1 font-mono text-sm tabular-nums text-enterprise-muted">—</p>
          ) : null}
          <p className="mt-0.5 text-xs text-enterprise-muted">
            {derivation.scenario === 'noOutput'
              ? t('projects.summary.scenarioNoOutput')
              : derivation.scenario === 'none'
                ? t('projects.summary.noEval')
                : t(`projects.summary.scenario${derivation.scenario.charAt(0).toUpperCase()}${derivation.scenario.slice(1)}`)}
          </p>
          {derivation.scenario === 'candidateWin' ? (
            <>
              {matchedRunTo ? (
                <Link to={matchedRunTo} className={`${linkCls} mt-1 inline-block text-xs`}>
                  {t('projects.summary.viewRun')}
                </Link>
              ) : null}
            </>
          ) : derivation.scenario === 'baseWin' ? (
            <>
              {matchedRunTo ? (
                <Link to={matchedRunTo} className={`${linkCls} mt-1 inline-block text-xs`}>
                  {t('projects.chain.scenarioBaseWinCta')}
                </Link>
              ) : null}
              <Link to={`/training?new=1&projectId=${encodeURIComponent(projectId)}`} className={`${linkCls} ml-3 mt-1 inline-block text-xs`}>
                {t('projects.summary.improveTraining')}
              </Link>
            </>
          ) : derivation.scenario === 'tie' || derivation.scenario === 'inconclusive' || derivation.scenario === 'inProgress' ? (
            <>
              {matchedRunTo ? (
                <Link to={matchedRunTo} className={`${linkCls} mt-1 inline-block text-xs`}>
                  {t(`projects.chain.scenario${derivation.scenario.charAt(0).toUpperCase()}${derivation.scenario.slice(1)}Cta`)}
                </Link>
              ) : null}
              {derivation.scenario === 'tie' ? (
                <Link to={evalCreateTo} className={`${linkCls} ml-3 mt-1 inline-block text-xs`}>
                  {t('projects.summary.launchEval')}
                </Link>
              ) : null}
            </>
          ) : derivation.scenario === 'oldOnly' || derivation.scenario === 'none' ? (
            <>
              <Link to={evalCreateTo} className={`${linkCls} mt-1 inline-block text-xs`}>
                {t('projects.summary.launchEval')}
              </Link>
              {derivation.scenario === 'oldOnly' && newestCompletedRun ? (
                <Link to={`/eval/${newestCompletedRun.id}`} className={`${linkCls} ml-3 mt-1 inline-block text-xs`}>
                  {t('projects.summary.viewRun')}
                </Link>
              ) : null}
            </>
          ) : (
            <Link to={`/training?new=1&projectId=${encodeURIComponent(projectId)}`} className={`${linkCls} mt-1 inline-block text-xs`}>
              {t('projects.summary.launchTraining')}
            </Link>
          )}
        </div>

        <div className="border border-enterprise-border bg-enterprise-surface p-3">
          <p className="text-xs font-medium text-enterprise-muted">{t('projects.summary.serviceLabel')}</p>
          {service.total > 0 ? (
            <>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-enterprise-text">
                <span className="font-mono tabular-nums">
                  {t('projects.summary.readyCount', { ready: service.ready, total: service.total })}
                </span>
                {service.latestState ? (
                  <Badge variant={service.latestTermExpired ? 'secondary' : stateBadge(service.latestState)} className="font-mono text-xs">
                    {humanStateLabel(service.latestState, { t, domain: 'deployment' }).label}
                  </Badge>
                ) : null}
                {service.latestTermExpired ? (
                  <Badge variant="secondary" className="font-mono text-xs">
                    {t('deploymentDetail.expiry.expiredTitle')}
                  </Badge>
                ) : null}
              </p>
              <a href="#project-services" className={`${linkCls} mt-1 inline-block text-xs`}>
                {t('projects.summary.viewServices')}
              </a>
            </>
          ) : (
            <p className="mt-1 text-sm text-enterprise-muted">{t('projects.summary.noService')}</p>
          )}
        </div>

        <div className="project-fees border border-enterprise-border bg-enterprise-surface p-3 lg:col-span-3">
          <p className="text-xs font-medium text-enterprise-muted">{t('projects.summary.feesLabel')}</p>
          <dl className="mt-1 space-y-1 text-xs leading-5">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-enterprise-muted">{t('projects.summary.trainingQuoted')}</dt>
              <dd className="font-mono tabular-nums text-enterprise-text">
                {feeValue(summary.trainingQuotedCents)}
                {summary.trainingReserved > 0 ? (
                  <span className="text-enterprise-muted"> {t('projects.summary.reservedSuffix', { n: summary.trainingReserved })}</span>
                ) : null}
                {summary.trainingMissing > 0 ? (
                  <span className="text-enterprise-subtle"> {t('projects.summary.missingSuffix', { n: summary.trainingMissing })}</span>
                ) : null}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-enterprise-muted">{t('projects.summary.evalCharged')}</dt>
              <dd className="font-mono tabular-nums text-enterprise-text">
                {summary.evalChargedCny == null ? '—' : formatPrice(summary.evalChargedCny, { locale })}
                {summary.evalMissing > 0 ? (
                  <span className="text-enterprise-subtle"> {t('projects.summary.missingSuffix', { n: summary.evalMissing })}</span>
                ) : null}
              </dd>
            </div>
          </dl>
          <p className="mt-1.5 text-[11px] leading-4 text-enterprise-subtle">{t('projects.summary.scopeNote')}</p>
          <a href="#project-usage" onClick={() => document.getElementById('project-usage')?.setAttribute('open', '')} className={`${linkCls} mt-0.5 inline-block text-xs`}>
            {t('projects.summary.viewBilling')}
          </a>
        </div>
      </div>

    </section>
  )
}

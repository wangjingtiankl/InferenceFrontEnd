import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Deployment, EvalRun, TrainingJob } from '@/types/api'
import { useLocale } from '@/stores/locale'
import { formatPrice } from '@/lib/format'
import { useVersionModelDisplay } from '@/lib/modelDisplay'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { deriveProjectSummary, summarizeDeployments } from './projectSummary'
import { deriveProjectChain } from './projectChain'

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
  jobs,
  runs,
  deployments,
  comparison,
  comparisonLoading,
  pairedRunId,
}: {
  projectId: string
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
  const latestTrained = [...jobs]
    .filter((j) => j.state === 'completed' && j.outputVersionId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  const outputDisplay = useVersionModelDisplay(
    latestTrained?.outputVersionId ? [latestTrained.outputVersionId] : [],
  )

  const trainingCompleted = jobs.filter((j) => j.state === 'completed').length
  const trainingActive = jobs.filter(
    (j) => j.state !== 'completed' && j.state !== 'failed' && j.state !== 'cancelled',
  ).length
  const evalCompleted = runs.filter((r) => r.state === 'completed').length
  const evalActive = runs.filter((r) => r.state !== 'completed' && r.state !== 'failed').length
  const chain = deriveProjectChain({
    trainingTotal: jobs.length,
    trainingCompleted,
    trainingActive,
    evalTotal: runs.length,
    evalCompleted,
    evalActive,
    deployTotal: deployments.length,
    deployReady: service.ready,
  })
  const evalCreateTo = latestTrained?.outputVersionId
    ? `/eval?new=1&projectId=${encodeURIComponent(projectId)}&candidateVersionId=${encodeURIComponent(latestTrained.outputVersionId)}${latestTrained.baseVersionId ? `&baseVersionId=${encodeURIComponent(latestTrained.baseVersionId)}` : ''}`
    : `/eval?new=1&projectId=${encodeURIComponent(projectId)}`
  const nextTo =
    chain.next === 'dataset'
      ? `/datasets?projectId=${encodeURIComponent(projectId)}`
      : chain.next === 'training'
        ? `/training?new=1&projectId=${encodeURIComponent(projectId)}`
        : chain.next === 'eval'
          ? evalCreateTo
          : chain.next === 'serve'
            ? `/deployments?new=1&projectId=${encodeURIComponent(projectId)}`
            : deployments[0]
              ? `/deployments/${deployments[0].id}`
              : '/deployments'
  const nextCopy: Record<typeof chain.next, { title: string; desc: string; cta: string }> = {
    dataset: {
      title: t('projects.chain.nextDatasetTitle'),
      desc: t('projects.chain.nextDatasetDesc'),
      cta: t('projects.chain.nextDatasetCta'),
    },
    training: {
      title: t('projects.chain.nextTrainingTitle'),
      desc: t('projects.chain.nextTrainingDesc'),
      cta: t('projects.chain.nextTrainingCta'),
    },
    eval: {
      title: t('projects.chain.nextEvalTitle'),
      desc: t('projects.chain.nextEvalDesc'),
      cta: t('projects.chain.nextEvalCta'),
    },
    serve: {
      title: t('projects.chain.nextServeTitle'),
      desc: t('projects.chain.nextServeDesc'),
      cta: t('projects.chain.nextServeCta'),
    },
    done: {
      title: t('projects.chain.nextDoneTitle'),
      desc: t('projects.chain.nextDoneDesc'),
      cta: t('projects.chain.nextDoneCta'),
    },
  }
  const nextC = nextCopy[chain.next]

  const feeValue = (cents: number | null) => (cents == null ? '—' : formatPrice(cents / 100, { locale }))
  const showTotal =
    summary.trainingSettledCents != null &&
    summary.evalChargedCents != null &&
    summary.trainingMissing === 0 &&
    summary.evalMissing === 0

  return (
    <section aria-label={t('projects.summary.title')} className="border-b border-enterprise-border bg-enterprise-bg px-4 py-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
          {comparisonLoading ? (
            <p className="mt-1 font-mono text-sm tabular-nums text-enterprise-muted">—</p>
          ) : comparison ? (
            <>
              <p className="mt-1 font-mono text-sm tabular-nums text-enterprise-text">
                {comparison.candidateAvgScore.toFixed(2)} <span className="text-enterprise-muted">vs</span>{' '}
                {comparison.baseAvgScore.toFixed(2)}{' '}
                <span className={comparison.delta > 0 ? 'text-enterprise-success' : comparison.delta < 0 ? 'text-enterprise-danger' : 'text-enterprise-muted'}>
                  ({comparison.delta > 0 ? '+' : ''}
                  {comparison.delta.toFixed(2)})
                </span>
              </p>
              <p className="mt-0.5 text-xs text-enterprise-muted">{t(`eval.verdict.headline.${comparison.winner}`)}</p>
              {pairedRunId ? (
                <Link to={`/eval/${pairedRunId}`} className={`${linkCls} mt-1 inline-block text-xs`}>
                  {t('projects.summary.viewRun')}
                </Link>
              ) : null}
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-enterprise-muted">{t('projects.summary.noEval')}</p>
              <Link to={evalCreateTo} className={`${linkCls} mt-1 inline-block text-xs`}>
                {t('projects.summary.launchEval')}
              </Link>
            </>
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
                  <Badge variant={stateBadge(service.latestState)} className="font-mono text-xs">
                    {humanStateLabel(service.latestState, { t, domain: 'deployment' }).label}
                  </Badge>
                ) : null}
              </p>
              <Link to="/deployments" className={`${linkCls} mt-1 inline-block text-xs`}>
                {t('projects.summary.viewServices')}
              </Link>
            </>
          ) : (
            <p className="mt-1 text-sm text-enterprise-muted">{t('projects.summary.noService')}</p>
          )}
        </div>

        <div className="border border-enterprise-border bg-enterprise-surface p-3">
          <p className="text-xs font-medium text-enterprise-muted">{t('projects.summary.feesLabel')}</p>
          <dl className="mt-1 space-y-1 text-xs leading-5">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-enterprise-muted">{t('projects.summary.trainingSettled')}</dt>
              <dd className="font-mono tabular-nums text-enterprise-text">
                {feeValue(summary.trainingSettledCents)}
                {summary.trainingMissing > 0 ? (
                  <span className="text-enterprise-subtle"> {t('projects.summary.missingSuffix', { n: summary.trainingMissing })}</span>
                ) : null}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-enterprise-muted">{t('projects.summary.evalCharged')}</dt>
              <dd className="font-mono tabular-nums text-enterprise-text">
                {feeValue(summary.evalChargedCents)}
                {summary.evalMissing > 0 ? (
                  <span className="text-enterprise-subtle"> {t('projects.summary.missingSuffix', { n: summary.evalMissing })}</span>
                ) : null}
              </dd>
            </div>
            {showTotal ? (
              <div className="flex items-baseline justify-between gap-2 border-t border-enterprise-border pt-1">
                <dt className="font-medium text-enterprise-text">{t('projects.summary.totalLabel')}</dt>
                <dd className="font-mono font-semibold tabular-nums text-enterprise-text">
                  {formatPrice(((summary.trainingSettledCents ?? 0) + (summary.evalChargedCents ?? 0)) / 100, { locale })}
                </dd>
              </div>
            ) : null}
          </dl>
          <p className="mt-1.5 text-[11px] leading-4 text-enterprise-subtle">{t('projects.summary.scopeNote')}</p>
          <Link to="/billing" className={`${linkCls} mt-0.5 inline-block text-xs`}>
            {t('projects.summary.viewBilling')}
          </Link>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 border border-enterprise-border bg-enterprise-surface p-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-enterprise-text">{nextC.title}</p>
          <p className="mt-0.5 text-xs leading-5 text-enterprise-muted">{nextC.desc}</p>
        </div>
        <Link
          to={nextTo}
          className="inline-flex min-h-9 items-center rounded-full bg-enterprise-indigo px-4 text-xs font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 motion-reduce:transition-none"
        >
          {nextC.cta}
        </Link>
      </div>
    </section>
  )
}

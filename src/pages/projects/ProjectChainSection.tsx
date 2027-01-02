import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, stateBadge, humanStateLabel } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { formatDateLocale, shortId } from '@/lib/unwrap'
import { formatPrice } from '@/lib/format'
import { deploymentTermExpired } from '@/lib/deploymentView'
import { useLocale } from '@/stores/locale'
import { isEvalActive, isTrainingActive, PLAYGROUND_ENTRY_STATES } from '@/lib/states'
import type { Deployment, EvalRun, TrainingJob } from '@/types/api'
import {
  deriveDatasetRefs,
  deriveDirectDeployments,
  deriveProjectChain,
  deriveVersionHistory,
} from './projectChain'
import { deriveLatestEvalScenario } from './projectSummary'

type StepState = 'done' | 'active' | 'todo'

export function ProjectChainSection({
  projectId,
  projectJobs: jobs,
  evalRuns: runs,
  deployments: services,
  candidate,
  review,
  latestOutputOutcome,
}: {
  projectId: string
  projectJobs: TrainingJob[]
  candidate?: TrainingJob
  review?: { runId: string; summary: string }
  evalRuns: EvalRun[]
  deployments: Deployment[]
  latestOutputOutcome?: 'candidate' | 'base' | 'tie' | null
}) {
  const { t } = useTranslation()
  const projectJobs = candidate ? [candidate] : jobs
  const evalRuns = candidate ? runs.filter(r => r.candidateVersionId === candidate.outputVersionId) : runs
  const deployments = candidate ? services.filter(d => d.versionId === candidate.outputVersionId) : services
  const completedJobs = projectJobs.filter((j) => j.state === 'completed')
  const completedRuns = evalRuns.filter((r) => r.state === 'completed')
  const live = deployments.find(d => PLAYGROUND_ENTRY_STATES.has(d.state) && !deploymentTermExpired(d))
  const activeJob = projectJobs.find(j => isTrainingActive(j.state))
  const activeRun = evalRuns.find(r => isEvalActive(r.state))
  const chain = deriveProjectChain({
    trainingTotal: projectJobs.length,
    trainingCompleted: completedJobs.length,
    trainingActive: activeJob ? 1 : 0,
    evalTotal: evalRuns.length,
    evalCompleted: completedRuns.length,
    evalActive: activeRun ? 1 : 0,
    deployTotal: deployments.length,
    deployReady: live ? 1 : 0,
  })
  const datasetRefs = deriveDatasetRefs(projectJobs, evalRuns)
  const latestTrained = [...completedJobs]
    .filter((j) => j.outputVersionId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  const evalParams = latestTrained
    ? `projectId=${encodeURIComponent(projectId)}&candidateVersionId=${encodeURIComponent(latestTrained.outputVersionId as string)}${latestTrained.baseVersionId ? `&baseVersionId=${encodeURIComponent(latestTrained.baseVersionId)}` : ''}`
    : `projectId=${encodeURIComponent(projectId)}`
  const derivation = deriveLatestEvalScenario({
    outputVersionId: latestTrained?.outputVersionId,
    runs,
    winner: latestOutputOutcome ?? null,
  })
  const scenarioActive = derivation.scenario !== 'noOutput' && deployments.length === 0
  const service = live ?? deployments[0]
  const serviceTo = service ? `/deployments/${service.id}` : '/deployments'
  const dataTo = `/datasets?projectId=${encodeURIComponent(projectId)}`
  const trainingTo = activeJob ? `/training/${activeJob.id}` : `/training?new=1&projectId=${encodeURIComponent(projectId)}`
  const evalTo = derivation.matchedRunId ? `/eval/${derivation.matchedRunId}` : `/eval?new=1&${evalParams}`
  const serveTo =
    latestTrained?.outputVersionId != null
      ? `/deployments?new=1&modelId=${encodeURIComponent(latestTrained.baseModelId)}&versionId=${encodeURIComponent(latestTrained.outputVersionId)}&projectId=${encodeURIComponent(projectId)}`
      : `/deployments?new=1&projectId=${encodeURIComponent(projectId)}`
  const targets: Record<typeof chain.next, string> = {
    dataset: dataTo, training: trainingTo, eval: evalTo, serve: serveTo, inspect: serviceTo, done: serviceTo,
  }
  const reviewFirst = review && !service && !activeRun && derivation.matchedRunId === review.runId
  const nextTo = scenarioActive ? evalTo : targets[chain.next]
  const stepBadgeLabel: Record<StepState, string> = {
    done: t('projects.chain.stepDone'),
    active: t('projects.chain.stepActive'),
    todo: t('projects.chain.stepTodo'),
  }
  const stepBadge = (s: StepState) => (
    <Badge
      variant={s === 'done' ? 'success' : s === 'active' ? 'info' : 'outline'}
      className="shrink-0 font-mono text-xs"
    >
      {stepBadgeLabel[s]}
    </Badge>
  )
  const nextCopy: Record<typeof chain.next, { title: string; desc: string; cta: string }> = {
    dataset: {
      title: t('projects.chain.nextDatasetTitle'),
      desc: t('projects.chain.nextDatasetDesc'),
      cta: t('projects.chain.nextDatasetCta'),
    },
    training: activeJob ? {
      title: t('dashboard.nextStep.trainingTitle'),
      desc: t('dashboard.nextStep.trainingDesc'),
      cta: t('dashboard.nextStep.jobCta'),
    } : {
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
    inspect: {
      title: t('projects.chain.inspectTitle'),
      desc: t('projects.chain.inspectDesc'),
      cta: t('dashboard.nextStep.serviceCta'),
    },
    done: {
      title: t('projects.chain.nextDoneTitle'),
      desc: t('projects.chain.nextDoneDesc'),
      cta: t('projects.chain.nextDoneCta'),
    },
  }
  const scenarioKey =
    derivation.scenario === 'noOutput'
      ? null
      : derivation.scenario === 'none'
        ? 'None'
        : derivation.scenario === 'oldOnly'
          ? 'OldOnly'
          : derivation.scenario === 'inProgress'
            ? 'InProgress'
            : derivation.scenario === 'inconclusive'
              ? 'Inconclusive'
              : derivation.scenario === 'tie'
                ? 'Tie'
                : derivation.scenario === 'baseWin'
                  ? 'BaseWin'
                  : 'CandidateWin'
  const nextC =
    scenarioActive && scenarioKey
      ? {
          title:
            derivation.scenario === 'none' || derivation.scenario === 'oldOnly'
              ? t('projects.chain.nextEvalTitle')
              : t(`projects.chain.scenario${scenarioKey}Title`),
          desc:
            derivation.scenario === 'none'
              ? t('projects.chain.nextEvalDesc')
              : t(`projects.chain.scenario${scenarioKey}Desc`),
          cta:
            derivation.scenario === 'none' || derivation.scenario === 'oldOnly'
              ? t('projects.chain.nextEvalCta')
              : t(`projects.chain.scenario${scenarioKey}Cta`),
        }
      : nextCopy[chain.next]
  const trainingRecord = activeJob ?? latestTrained ?? projectJobs[0]
  const evalRecord = activeRun ?? evalRuns.find(r => r.id === derivation.matchedRunId) ?? evalRuns[0]
  const steps: Array<{ label: string; state: StepState; detail: string; href: string; needsReview?: boolean }> = [
    {
      label: t('projects.chain.stepData'),
      href: dataTo,
      state: datasetRefs.length > 0 ? 'done' : chain.next === 'dataset' ? 'active' : 'todo',
      detail:
        datasetRefs.length > 0
          ? t('projects.chain.dataRefsDetail', {
              count: datasetRefs.length,
              trainUses: datasetRefs.reduce((s, r) => s + r.trainingUses, 0),
              evalUses: datasetRefs.reduce((s, r) => s + r.evalUses, 0),
            })
          : t('projects.chain.dataGuideShort'),
    },
    {
      label: t('projects.chain.stepTraining'),
      href: trainingRecord ? `/training/${trainingRecord.id}` : trainingTo,
      state: chain.training,
      needsReview: chain.training === 'active' && !activeJob,
      detail: `${t('projects.chain.trainingCount', { count: projectJobs.length })} · ${t('projects.chain.trainingCompletedCount', { count: completedJobs.length })}`,
    },
    {
      label: t('projects.chain.stepEval'),
      href: evalRecord ? `/eval/${evalRecord.id}` : evalTo,
      state: chain.eval,
      needsReview: chain.eval === 'active' && !activeRun,
      detail: `${t('projects.chain.evalCount', { count: evalRuns.length })} · ${t('projects.chain.evalCompletedCount', { count: completedRuns.length })}`,
    },
    {
      label: t('projects.chain.stepServe'),
      href: service ? serviceTo : serveTo,
      state: chain.serve,
      needsReview: chain.next === 'inspect',
      detail: t('projects.chain.serveCount', { count: deployments.length }),
    },
  ]
  return (
    <section aria-label={t('projects.chain.ariaLabel')} className="project-chain bg-enterprise-surface px-4 py-3">
      <h2 className="text-sm font-semibold text-enterprise-text">{t('projects.chain.title')}</h2>
      <ol className="mt-2 grid grid-cols-2 gap-2 xl:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.label} data-state={s.state} className="min-w-0">
            <Link to={s.href}>
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={
                    s.state === 'done'
                      ? 'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-enterprise-indigo font-mono text-xs text-enterprise-on-accent'
                      : s.state === 'active'
                        ? 'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-enterprise-indigo font-mono text-xs text-enterprise-indigo'
                        : 'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-enterprise-border-strong font-mono text-xs text-enterprise-subtle'
                  }
                >
                  {i + 1}
                </span>
                <span className="text-sm font-medium text-enterprise-text">{s.label}</span>
                {s.needsReview ? <Badge variant="warning">{t('consoleUx.dashboard.attentionTitle')}</Badge> : stepBadge(s.state)}
              </div>
              <p className="mt-1.5 text-xs leading-5 text-enterprise-muted">{s.detail}</p>
            </Link>
          </li>
        ))}
      </ol>
      {datasetRefs.length > 0 ? (
        <details className="project-sources">
          <summary>{t('projects.chain.usedDatasetsTitle')} · {datasetRefs.length}</summary>
          <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1.5">
            {datasetRefs.map((r) => (
              <li key={r.datasetId} className="flex items-center gap-2 text-xs">
                <CopyableId id={r.datasetId} len={10} />
                <span className="text-enterprise-muted">
                  {t('projects.chain.datasetRefLine', { training: r.trainingUses, eval: r.evalUses })}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-xs leading-5 text-enterprise-dim">{t('projects.chain.dataRefNote')}</p>
        </details>
      ) : null}
      <div className="project-action mt-3 flex flex-wrap items-center gap-3 border border-enterprise-border bg-enterprise-bg p-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-enterprise-text">{reviewFirst ? t('studio.review') : nextC.title}</p>
          <p className="mt-0.5 text-xs leading-5 text-enterprise-muted">{reviewFirst ? review.summary : nextC.desc}</p>
        </div>
        <Link
          to={nextTo}
          className="inline-flex min-h-9 items-center rounded-full bg-enterprise-indigo px-4 text-xs font-medium text-enterprise-on-accent hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 motion-reduce:transition-none"
        >
          {nextC.cta}
        </Link>
      </div>
    </section>
  )
}

export function VersionHistorySection({
  jobs,
  evalRuns,
  deployments,
}: {
  jobs: TrainingJob[]
  evalRuns: EvalRun[]
  deployments: Deployment[]
}) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const rows = deriveVersionHistory(jobs, evalRuns, deployments)
  const direct = deriveDirectDeployments(jobs, deployments)
  const linkCls =
    'text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'
  return (
    <section aria-label={t('projects.chain.versionsTitle')} className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-semibold text-enterprise-text">{t('projects.chain.versionsTitle')}</h2>
        <Badge variant="outline" className="font-mono text-xs tabular-nums">{rows.length}</Badge>
      </div>
      {rows.length === 0 && direct.length === 0 ? (
        <p className="mt-2 text-xs text-enterprise-muted">{t('projects.chain.versionsEmpty')}</p>
      ) : (
        <ul className="mt-2 space-y-3">
          {rows.map((row) => {
            return (
              <li key={row.job.id} className="border border-enterprise-border bg-enterprise-bg p-3 text-xs">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <span className="text-enterprise-muted">{t('projects.chain.versionOutput')}</span>
                  <CopyableId id={row.outputVersionId} len={12} />
                  <span className="font-mono text-enterprise-muted">{row.job.method}</span>
                  <Badge variant={stateBadge(row.job.state)} className="shrink-0 font-mono text-xs" title={row.job.state}>
                    {humanStateLabel(row.job.state, { t, domain: 'training' }).label}
                  </Badge>
                  <span className="font-mono text-enterprise-muted">{formatDateLocale(row.job.createdAt, locale)}</span>
                  <Link to={`/training/${row.job.id}`} className={`ml-auto ${linkCls}`}>
                    {t('projects.chain.versionJob')}
                  </Link>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-enterprise-muted">
                  <span className="inline-flex items-center gap-1.5">
                    {t('projects.chain.versionBase')} <CopyableId id={row.job.baseVersionId} len={8} />
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    {t('projects.chain.versionDataset')} <CopyableId id={row.job.datasetId} len={8} />
                  </span>
                  <span>
                    {t('projects.chain.versionTrainingFee')}{' '}
                    {row.trainingCents != null ? (
                      <span className="font-mono tabular-nums text-enterprise-text">
                        {formatPrice(row.trainingCents / 100, { locale })}
                      </span>
                    ) : (
                      '—'
                    )}
                    {row.job.quote?.chargedOn === 'reserved_window' ? (
                      <span className="ml-1 text-enterprise-subtle">({t('projects.chain.versionFeeReservedWindow')})</span>
                    ) : null}
                  </span>
                  <span>
                    {t('projects.chain.versionEvalFee')}{' '}
                    {row.evalChargedCny != null ? (
                      <span className="font-mono tabular-nums text-enterprise-text">{formatPrice(row.evalChargedCny, { locale })}</span>
                    ) : (
                      '—'
                    )}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <span className="text-enterprise-muted">{t('projects.chain.versionEvals')}</span>
                  {row.evals.length === 0 ? (
                    <span className="text-enterprise-muted">{t('projects.chain.versionNoEval')}</span>
                  ) : (
                    row.evals.map((r) => (
                      <Link key={r.id} to={`/eval/${r.id}`} className={linkCls}>
                        {shortId(r.id)} · {humanStateLabel(r.state, { t, domain: 'eval' }).label} · {t('projects.chain.versionEvalLink')}
                      </Link>
                    ))
                  )}
                  <span className="text-enterprise-muted">{t('projects.chain.versionDeploys')}</span>
                  {row.deployments.length === 0 ? (
                    <span className="text-enterprise-muted">{t('projects.chain.versionNoDeploy')}</span>
                  ) : (
                    row.deployments.map((d) => (
                      <Link key={d.id} to={`/deployments/${d.id}`} className={linkCls}>
                        {d.name} · {humanStateLabel(d.state, { t, domain: 'deployment' }).label} · {t('projects.chain.versionDeployLink')}
                      </Link>
                    ))
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {direct.length > 0 ? (
        <div className="mt-3">
          <h3 className="text-xs font-semibold text-enterprise-text">{t('projects.chain.versionDirectTitle')}</h3>
          <ul className="mt-1.5 space-y-1.5 text-xs">
            {direct.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Link to={`/deployments/${d.id}`} className={`font-mono ${linkCls}`}>{d.name}</Link>
                <CopyableId id={d.versionId} len={8} />
                <Badge variant={stateBadge(d.state)} className="shrink-0 font-mono text-xs" title={d.state}>
                  {humanStateLabel(d.state, { t, domain: 'deployment' }).label}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  )
}

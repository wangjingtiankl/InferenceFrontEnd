import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, stateBadge, humanStateLabel } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { formatDateLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { isEvalActive, isTrainingActive, PLAYGROUND_ENTRY_STATES } from '@/lib/states'
import type { Deployment, EvalRun, TrainingJob } from '@/types/api'
import { deriveProjectChain } from './projectChain'

type StepState = 'done' | 'active' | 'todo' | 'unknown'

export function ProjectChainSection({
  projectId,
  projectJobs,
  evalRuns,
  deployments,
}: {
  projectId: string
  projectJobs: TrainingJob[]
  evalRuns: EvalRun[]
  deployments: Deployment[]
}) {
  const { t } = useTranslation()
  const completedJobs = projectJobs.filter((j) => j.state === 'completed')
  const completedRuns = evalRuns.filter((r) => r.state === 'completed')
  const chain = deriveProjectChain({
    trainingTotal: projectJobs.length,
    trainingCompleted: completedJobs.length,
    trainingActive: projectJobs.filter((j) => isTrainingActive(j.state)).length,
    evalTotal: evalRuns.length,
    evalCompleted: completedRuns.length,
    evalActive: evalRuns.filter((r) => isEvalActive(r.state)).length,
    deployTotal: deployments.length,
    deployReady: deployments.filter((d) => PLAYGROUND_ENTRY_STATES.has(d.state)).length,
  })
  const nextTo =
    chain.next === 'dataset'
      ? `/datasets?projectId=${encodeURIComponent(projectId)}`
      : chain.next === 'training'
        ? `/training?new=1&projectId=${encodeURIComponent(projectId)}`
        : chain.next === 'eval'
          ? `/eval?new=1&projectId=${encodeURIComponent(projectId)}`
          : chain.next === 'serve'
            ? `/deployments?new=1&projectId=${encodeURIComponent(projectId)}`
            : deployments[0]
              ? `/deployments/${deployments[0].id}`
              : '/deployments'
  const stepBadgeLabel: Record<StepState, string> = {
    done: t('projects.chain.stepDone'),
    active: t('projects.chain.stepActive'),
    todo: t('projects.chain.stepTodo'),
    unknown: t('projects.chain.stepUnknown'),
  }
  const stepBadge = (s: StepState) => (
    <Badge
      variant={s === 'done' ? 'success' : s === 'active' ? 'warning' : 'outline'}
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
  const steps: Array<{ label: string; state: StepState; detail: string; href?: string }> = [
    {
      label: t('projects.chain.stepData'),
      state: 'unknown',
      detail: t('projects.chain.dataUnknownHint'),
      href: `/datasets?projectId=${encodeURIComponent(projectId)}`,
    },
    {
      label: t('projects.chain.stepTraining'),
      state: chain.training,
      detail: `${t('projects.chain.trainingCount', { count: projectJobs.length })} · ${t('projects.chain.trainingCompletedCount', { count: completedJobs.length })}`,
    },
    {
      label: t('projects.chain.stepEval'),
      state: chain.eval,
      detail: `${t('projects.chain.evalCount', { count: evalRuns.length })} · ${t('projects.chain.evalCompletedCount', { count: completedRuns.length })}`,
    },
    {
      label: t('projects.chain.stepServe'),
      state: chain.serve,
      detail: t('projects.chain.serveCount', { count: deployments.length }),
    },
  ]
  return (
    <section aria-label={t('projects.chain.ariaLabel')} className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
      <h2 className="text-sm font-semibold text-enterprise-text">{t('projects.chain.title')}</h2>
      <ol className="mt-2 flex flex-wrap items-stretch gap-2">
        {steps.map((s, i) => (
          <li key={s.label} className="flex min-w-0 items-center gap-2">
            <div className="border border-enterprise-border bg-enterprise-bg px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-enterprise-subtle">{i + 1}</span>
                <span className="text-sm font-medium text-enterprise-text">{s.label}</span>
                {stepBadge(s.state)}
              </div>
              <p className="mt-1 max-w-[28rem] text-xs leading-5 text-enterprise-muted">{s.detail}</p>
              {s.href ? (
                <Link to={s.href} className="mt-1 inline-flex text-xs text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                  {t('projects.chain.dataAction')}
                </Link>
              ) : null}
            </div>
            {i < steps.length - 1 ? <span aria-hidden="true" className="text-enterprise-dim">→</span> : null}
          </li>
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap items-center gap-3 border border-enterprise-border bg-enterprise-bg p-3">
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

export function VersionHistorySection({ jobs }: { jobs: TrainingJob[] }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  return (
    <section aria-label={t('projects.chain.versionsTitle')} className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-semibold text-enterprise-text">{t('projects.chain.versionsTitle')}</h2>
        <Badge variant="outline" className="font-mono text-xs tabular-nums">{jobs.length}</Badge>
      </div>
      {jobs.length === 0 ? (
        <p className="mt-2 text-xs text-enterprise-muted">{t('projects.chain.versionsEmpty')}</p>
      ) : (
        <ul className="mt-2 divide-y divide-enterprise-border">
          {jobs.map((j) => (
            <li key={j.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-xs">
              <span className="text-enterprise-muted">{t('projects.chain.versionOutput')}</span>
              <CopyableId id={j.outputVersionId!} len={12} />
              <span className="font-mono text-enterprise-muted">{j.method}</span>
              <Badge variant={stateBadge(j.state)} className="shrink-0 font-mono text-xs" title={j.state}>
                {humanStateLabel(j.state, { t, domain: 'training' }).label}
              </Badge>
              <span className="font-mono text-enterprise-muted">{formatDateLocale(j.createdAt, locale)}</span>
              <Link to={`/training/${j.id}`} className="ml-auto text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                {t('projects.chain.versionJob')}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

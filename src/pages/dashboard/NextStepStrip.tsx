import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ArrowUpRight, Box, GraduationCap, Scale, Radio } from 'lucide-react'
import { buttonClasses } from '@/components/ui/button'
import { shortId } from '@/lib/unwrap'
import { useVersionModelDisplay } from '@/lib/modelDisplay'
import type { Deployment, EvalRun, Model, TrainingJob } from '@/types/api'
import { HeroLightField } from '../landing/fx/HeroLightField'
import { deriveNextStep, latest } from './nextStep'

export function NextStepStrip({ models, jobs, runs, deployments }: {
  models: readonly Model[]
  jobs: readonly TrainingJob[]
  runs: readonly EvalRun[]
  deployments: readonly Deployment[]
}) {
  const { t } = useTranslation()
  const job = latest(jobs)
  const run = latest(runs)
  const service = latest(deployments)
  const model = latest(models)
  const step = deriveNextStep(job, run, service)
  const names = useVersionModelDisplay([run?.candidateVersionId, job?.baseVersionId])
  const trained = job && (names.get(job.baseVersionId) ?? models.find(m => m.id === job.baseModelId)?.name ?? shortId(job.id))
  const evaluated = run && (names.get(run.candidateVersionId) ?? shortId(run.id))
  if (!step) return null
  const recent = [
    model && { icon: Box, label: t('nav.models'), to: `/models/${model.id}`, value: model.name },
    job && { icon: GraduationCap, label: t('nav.tuning'), to: `/training/${job.id}`, value: trained },
    run && { icon: Scale, label: t('nav.eval'), to: `/eval/${run.id}`, value: evaluated },
    service && { icon: Radio, label: t('nav.deploy'), to: `/deployments/${service.id}`, value: service.name },
  ]
  const subject = step.kind === 'training' || step.kind === 'eval'
    ? trained
    : step.kind === 'review' || step.kind === 'run' ? evaluated : service?.name
  return (
    <section className="desk-focus" aria-label={t('dashboard.nextStep.eyebrow')}>
      <div className="desk-prompt">
        <HeroLightField variant="closing" />
        <p>{t('dashboard.nextStep.eyebrow')} · {subject}</p>
        <h2>{t(`dashboard.nextStep.${step.kind}Title`)}</h2>
        <p>{t(`dashboard.nextStep.${step.kind}Desc`)}</p>
        <Link to={step.to} className={buttonClasses('default', 'sm')}>
          {step.kind === 'training' ? t('dashboard.nextStep.jobCta') : t(`dashboard.nextStep.${step.kind}Cta`)}
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
      <nav className="desk-recent" aria-label={t('dashboard.recent')}>
        <h2>{t('dashboard.recent')}</h2>
        {recent.map(item => item && (
          <Link key={item.to} to={item.to}>
            <item.icon size={16} aria-hidden="true" />
            <span>{item.label}</span>
            <strong title={item.value}>{item.value}</strong>
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        ))}
      </nav>
    </section>
  )
}

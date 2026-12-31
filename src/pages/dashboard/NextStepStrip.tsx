import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ArrowUpRight, Box, GraduationCap, Scale, Radio } from 'lucide-react'
import { buttonClasses } from '@/components/ui/button'
import { humanStateLabel } from '@/components/ui/badge'
import { shortId } from '@/lib/unwrap'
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
  if (!step) return null
  const cards: { icon: typeof Box; label: string; to: string; value?: string; detail?: string }[] = [
    { icon: Box, label: t('nav.models'), to: model ? `/models/${model.id}` : '/models', value: model?.name },
    { icon: GraduationCap, label: t('nav.tuning'), to: job ? `/training/${job.id}` : '/training',
      value: job && humanStateLabel(job.state, { t, domain: 'training' }).label, detail: job && shortId(job.id) },
    { icon: Scale, label: t('nav.eval'), to: run ? `/eval/${run.id}` : '/eval',
      value: run && humanStateLabel(run.state, { t, domain: 'eval' }).label, detail: run && shortId(run.id) },
    { icon: Radio, label: t('nav.deploy'), to: service ? `/deployments/${service.id}` : '/deployments',
      value: service && humanStateLabel(service.state, { t, domain: 'deployment' }).label, detail: service?.name },
  ]
  return (
    <section className="desk-focus" aria-label={t('dashboard.nextStep.eyebrow')}>
      <div className="desk-prompt">
        <HeroLightField variant="closing" />
        <p>{t('dashboard.nextStep.eyebrow')}</p>
        <h2>{t(`dashboard.nextStep.${step.kind}Title`)}</h2>
        <p>{t(`dashboard.nextStep.${step.kind}Desc`)}</p>
        <Link to={step.to} className={buttonClasses('default', 'sm')}>
          {step.kind === 'training' ? t('dashboard.nextStep.jobCta') : t(`dashboard.nextStep.${step.kind}Cta`)}
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
      <h2 className="sr-only">{t('dashboard.recent')}</h2>
      <div className="desk-recent">
        {cards.map(({ icon: Icon, label, to, value, detail }) => (
          <Link key={to} to={to}>
            <span><Icon size={16} aria-hidden="true" />{label}<ArrowUpRight size={14} aria-hidden="true" /></span>
            <strong title={value}>{value || t('common.noData')}</strong>
            {detail && <small title={detail}>{detail}</small>}
          </Link>
        ))}
      </div>
    </section>
  )
}

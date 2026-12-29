import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight } from 'lucide-react'
import { NEXT_STEP_TO, type NextStepId } from './nextStep'

const stepCtaClass =
  'inline-flex min-h-9 items-center gap-1.5 rounded-full bg-enterprise-indigo px-4 text-xs font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg motion-reduce:transition-none'

export function NextStepStrip({ step }: { step: NextStepId }) {
  const { t } = useTranslation()
  const copy: Record<NextStepId, { title: string; desc: string; cta: string }> = {
    dataset: {
      title: t('dashboard.nextStep.datasetTitle'),
      desc: t('dashboard.nextStep.datasetDesc'),
      cta: t('dashboard.nextStep.datasetCta'),
    },
    models: {
      title: t('dashboard.nextStep.modelsTitle'),
      desc: t('dashboard.nextStep.modelsDesc'),
      cta: t('dashboard.nextStep.modelsCta'),
    },
    deployBase: {
      title: t('dashboard.nextStep.deployBaseTitle'),
      desc: t('dashboard.nextStep.deployBaseDesc'),
      cta: t('dashboard.nextStep.deployBaseCta'),
    },
    training: {
      title: t('dashboard.nextStep.trainingTitle'),
      desc: t('dashboard.nextStep.trainingDesc'),
      cta: t('dashboard.nextStep.trainingCta'),
    },
    eval: {
      title: t('dashboard.nextStep.evalTitle'),
      desc: t('dashboard.nextStep.evalDesc'),
      cta: t('dashboard.nextStep.evalCta'),
    },
    deployTuned: {
      title: t('dashboard.nextStep.deployTunedTitle'),
      desc: t('dashboard.nextStep.deployTunedDesc'),
      cta: t('dashboard.nextStep.deployTunedCta'),
    },
    playground: {
      title: t('dashboard.nextStep.playgroundTitle'),
      desc: t('dashboard.nextStep.playgroundDesc'),
      cta: t('dashboard.nextStep.playgroundCta'),
    },
  }
  const c = copy[step]
  return (
    <section
      aria-label={t('dashboard.nextStep.eyebrow')}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3"
    >
      <div className="min-w-0 flex-1">
        <p className="font-mono text-eyebrow uppercase text-enterprise-subtle">
          {t('dashboard.nextStep.eyebrow')}
        </p>
        <p className="text-sm font-semibold text-enterprise-text">{c.title}</p>
        <p className="mt-0.5 text-xs leading-5 text-enterprise-muted">{c.desc}</p>
      </div>
      <Link to={NEXT_STEP_TO[step]} className={stepCtaClass}>
        {c.cta}
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </section>
  )
}

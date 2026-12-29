import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Check } from 'lucide-react'
import { buttonClasses } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function StepRow({
  n,
  title,
  done,
  current,
  children,
}: {
  n: number
  title: string
  done: boolean
  current: boolean
  children?: React.ReactNode
}) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span
        aria-hidden="true"
        className={
          done
            ? 'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-enterprise-indigo text-enterprise-on-accent'
            : current
              ? 'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-enterprise-indigo font-mono text-xs font-semibold text-enterprise-indigo'
              : 'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-enterprise-border-strong font-mono text-xs text-enterprise-subtle'
        }
      >
        {done ? <Check className="h-3.5 w-3.5" /> : n}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm', current ? 'font-semibold text-enterprise-text' : 'font-medium text-enterprise-muted')}>{title}</p>
        {children}
      </div>
    </li>
  )
}

export function FirstTrainGuide({
  datasetsCount,
  baseReady,
}: {
  datasetsCount: number
  baseReady: boolean | null
}) {
  const { t } = useTranslation()
  const dataDone = datasetsCount > 0
  const baseDone = baseReady === true
  const currentStep = !dataDone ? 1 : !baseDone ? 2 : 3
  const linkClass =
    'text-xs text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'
  return (
    <section aria-label={t('dashboard.firstTrain.eyebrow')} className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
      <p className="font-mono text-eyebrow uppercase text-enterprise-subtle">{t('dashboard.firstTrain.eyebrow')}</p>
      <h2 className="mt-1 text-base font-bold tracking-tight text-enterprise-text">{t('dashboard.firstTrain.title')}</h2>
      <ol className="mt-2 divide-y divide-enterprise-border-subtle">
        <StepRow n={1} title={t('dashboard.firstTrain.stepData')} done={dataDone} current={currentStep === 1}>
          <p className="mt-0.5 text-xs leading-5 text-enterprise-muted">
            {dataDone ? t('dashboard.firstTrain.stepDataReady') : t('dashboard.firstTrain.stepDataTodo')}
          </p>
          {currentStep === 1 ? (
            <>
              <p className="mt-2 flex flex-wrap items-center gap-3">
                <Link to="/datasets" className={buttonClasses('default', 'sm')}>
                  {t('dashboard.firstTrain.uploadData')}
                </Link>
                <a href="/samples/first-finetune.jsonl" download className={linkClass}>
                  {t('dashboard.firstTrain.sampleDownload')}
                </a>
              </p>
              <p className="mt-2 text-xs leading-5 text-enterprise-dim">{t('dashboard.firstTrain.sampleNote')}</p>
            </>
          ) : null}
        </StepRow>
        <StepRow n={2} title={t('dashboard.firstTrain.stepBase')} done={baseDone} current={currentStep === 2}>
          <p className="mt-0.5 text-xs leading-5 text-enterprise-muted">
            {baseDone
              ? t('dashboard.firstTrain.stepBaseReady')
              : baseReady === null
                ? t('dashboard.firstTrain.stepBaseChecking')
                : t('dashboard.firstTrain.stepBaseTodo')}
          </p>
          {currentStep === 2 && baseReady === false ? (
            <p className="mt-2">
              <Link to="/models?new=1" className={buttonClasses('default', 'sm')}>
                {t('dashboard.firstTrain.importModel')}
              </Link>
            </p>
          ) : null}
        </StepRow>
        <StepRow n={3} title={t('dashboard.firstTrain.stepQuote')} done={false} current={currentStep === 3}>
          <p className="mt-0.5 text-xs leading-5 text-enterprise-muted">{t('dashboard.firstTrain.stepQuoteTodo')}</p>
          {currentStep === 3 ? (
            <>
              <p className="mt-2">
                <Link to="/training?new=1" className={buttonClasses('default', 'sm')}>
                  {t('dashboard.firstTrain.openWizard')}
                </Link>
              </p>
              <p className="mt-2 text-xs leading-5 text-enterprise-dim">{t('dashboard.firstTrain.evalNote')}</p>
            </>
          ) : null}
        </StepRow>
      </ol>
      <p className="mt-1">
        <Link to="/deployments?new=1" className={linkClass}>
          {t('dashboard.firstTrain.directDeploy')} →
        </Link>
      </p>
    </section>
  )
}

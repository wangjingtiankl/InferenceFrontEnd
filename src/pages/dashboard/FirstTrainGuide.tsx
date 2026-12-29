import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Check } from 'lucide-react'
import { buttonClasses } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function StepRow({
  n,
  title,
  done,
  children,
}: {
  n: number
  title: string
  done: boolean
  children?: React.ReactNode
}) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span
        aria-hidden="true"
        className={
          done
            ? 'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-enterprise-indigo text-enterprise-on-accent'
            : 'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-enterprise-border-strong font-mono text-xs text-enterprise-subtle'
        }
      >
        {done ? <Check className="h-3.5 w-3.5" /> : n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-enterprise-text">{title}</p>
        {children}
      </div>
    </li>
  )
}

export function FirstTrainGuide({
  datasetsCount,
  versionedModelsCount,
}: {
  datasetsCount: number
  versionedModelsCount: number
}) {
  const { t } = useTranslation()
  const dataDone = datasetsCount > 0
  const baseDone = versionedModelsCount > 0
  const linkClass =
    'text-xs text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'
  return (
    <section aria-label={t('dashboard.firstTrain.eyebrow')} className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
      <p className="font-mono text-eyebrow uppercase text-enterprise-subtle">{t('dashboard.firstTrain.eyebrow')}</p>
      <h2 className="mt-1 text-base font-bold tracking-tight text-enterprise-text">{t('dashboard.firstTrain.title')}</h2>
      <p className="mt-1 max-w-[65ch] text-xs leading-5 text-enterprise-muted">{t('dashboard.firstTrain.desc')}</p>
      <ol className="mt-2 divide-y divide-enterprise-border-subtle">
        <StepRow n={1} title={t('dashboard.firstTrain.stepData')} done={dataDone}>
          <p className="mt-0.5 text-xs leading-5 text-enterprise-muted">
            {dataDone ? t('dashboard.firstTrain.stepDataReady') : t('dashboard.firstTrain.stepDataTodo')}
          </p>
          {!dataDone ? (
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <a href="/samples/first-finetune.jsonl" download className={linkClass}>
                {t('dashboard.firstTrain.sampleDownload')}
              </a>
              <Link to="/datasets" className={linkClass}>
                {t('dashboard.firstTrain.uploadData')}
              </Link>
            </p>
          ) : null}
          <p className={cn('mt-1.5 text-xs leading-5 text-enterprise-dim')}>
            {t('dashboard.firstTrain.sampleNote')}
          </p>
        </StepRow>
        <StepRow n={2} title={t('dashboard.firstTrain.stepBase')} done={baseDone}>
          <p className="mt-0.5 text-xs leading-5 text-enterprise-muted">
            {baseDone ? t('dashboard.firstTrain.stepBaseReady') : t('dashboard.firstTrain.stepBaseTodo')}
          </p>
          {!baseDone ? (
            <p className="mt-1.5">
              <Link to="/models?new=1" className={linkClass}>
                {t('dashboard.firstTrain.importModel')}
              </Link>
            </p>
          ) : null}
        </StepRow>
        <StepRow n={3} title={t('dashboard.firstTrain.stepQuote')} done={false}>
          <p className="mt-0.5 text-xs leading-5 text-enterprise-muted">{t('dashboard.firstTrain.stepQuoteTodo')}</p>
          <p className="mt-2">
            <Link to="/training?new=1" className={cn(buttonClasses('default', 'sm'), 'gap-1.5')}>
              {t('dashboard.firstTrain.openWizard')}
            </Link>
          </p>
          <p className="mt-2 text-xs leading-5 text-enterprise-dim">{t('dashboard.firstTrain.evalNote')}</p>
        </StepRow>
      </ol>
    </section>
  )
}

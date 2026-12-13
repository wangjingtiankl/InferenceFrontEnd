import { Fragment, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GraduationCap, Layers, Rocket, ScanSearch, Upload, X, ZoomIn } from 'lucide-react'
import { IconButton } from '@/components/ui/icon-button'
import { Modal } from '@/components/ui/modal'
import type { LucideIcon } from 'lucide-react'
import { RevealGrid, SectionHeader } from './chrome'
import { UseCaseDirectory } from './UseCaseDirectory'
import { BENCHMARK_PROOFS, DELIVERY_RECORDS, sectionIndex } from './content'
import { cardCls, sectionShell, tileIcon } from './shared'

const STEPS: ReadonlyArray<{ icon: LucideIcon; titleKey: string; descKey: string }> = [
  { icon: Upload, titleKey: 'stepImport.title', descKey: 'stepImport.desc' },
  { icon: ScanSearch, titleKey: 'stepSizing.title', descKey: 'stepSizing.desc' },
  { icon: Rocket, titleKey: 'stepDeploy.title', descKey: 'stepDeploy.desc' },
]

export function MechanismSection() {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const proofItems = [
    {
      key: 'deploy',
      src: `/media/console-deploy-quote.${locale}.png`,
      width: 975,
      height: locale === 'zh' ? 726 : 774,
    },
    {
      key: 'eval',
      src: `/media/console-eval-report.${locale}.png`,
      width: 1150,
      height: 700,
    },
  ] as const
  const [preview, setPreview] = useState<(typeof proofItems)[number] | null>(null)
  const closePreviewRef = useRef<HTMLButtonElement>(null)
  return (
    <section id="mechanism" aria-labelledby="mechanism-title" className={sectionShell}>
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.mechanism.eyebrow'))}
          index={sectionIndex('mechanism')}
          title={String(t('landing.mechanism.title'))}
          subtitle={String(t('landing.mechanism.subtitle'))}
          titleId="mechanism-title"
        />
      </div>
      <div className="mx-auto mt-10 grid max-w-5xl gap-4 px-4 sm:px-6 lg:grid-cols-2">
        {proofItems.map((item) => (
          <figure key={item.key} className={`${cardCls} overflow-hidden`}>
            <button
              type="button"
              onClick={() => setPreview(item)}
              aria-label={String(t(`landing.mechanism.proof.${item.key}.alt`))}
              className="group relative block aspect-[16/10] w-full overflow-hidden bg-black text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-enterprise-indigo"
            >
              <img
                src={item.src}
                alt={String(t(`landing.mechanism.proof.${item.key}.alt`))}
                width={item.width}
                height={item.height}
                loading="eager"
                decoding="async"
                className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.02] motion-reduce:transition-none"
              />
              <span className="absolute left-3 top-3 rounded-pill border border-white/20 bg-black/70 px-2.5 py-1 font-sans text-xs text-white">
                {t(`landing.mechanism.proof.${item.key}.annotation`)}
              </span>
              <span className="absolute bottom-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-pill border border-white/20 bg-black/70 text-white">
                <ZoomIn className="h-4 w-4" aria-hidden="true" />
              </span>
            </button>
            <figcaption className="p-5">
              <h3 className="font-serif text-lg leading-tight tracking-tight text-enterprise-text">
                {t(`landing.mechanism.proof.${item.key}.title`)}
              </h3>
              <p className="mt-2 text-sm leading-6 text-enterprise-muted">
                {t(`landing.mechanism.proof.${item.key}.desc`)}
              </p>
            </figcaption>
          </figure>
        ))}
      </div>

      <div className="mx-auto mt-4 max-w-5xl px-4 sm:px-6">
        <div className="border border-enterprise-border bg-enterprise-surface shadow-hairline">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-enterprise-border px-5 py-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="border border-enterprise-indigo/40 bg-enterprise-indigo/10 px-2 py-0.5 font-sans text-xs font-medium text-enterprise-indigo">
                {t('landing.mechanism.benchmark.badge')}
              </span>
              <h3 className="font-sans text-base font-semibold text-enterprise-text">
                {t('landing.mechanism.benchmark.title')}
              </h3>
            </div>
            <p className="font-sans text-xs leading-5 text-enterprise-subtle">
              {t('landing.mechanism.benchmark.note')}
            </p>
          </div>
          <div className="hidden border-b border-enterprise-border bg-enterprise-bg px-5 py-2.5 font-sans text-xs text-enterprise-subtle md:grid md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1fr)] md:gap-4">
            <span>{t('landing.mechanism.benchmark.colScenario')}</span>
            <span>{t('landing.mechanism.benchmark.colMetric')}</span>
            <span>{t('landing.mechanism.benchmark.colDeliverable')}</span>
          </div>
          <ul className="divide-y divide-enterprise-border">
            {BENCHMARK_PROOFS.map((row) => (
              <li
                key={row.scenarioKey}
                className="grid gap-1.5 px-5 py-3.5 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1fr)] md:items-center md:gap-4"
              >
                <div className="min-w-0">
                  <p className="font-sans text-sm font-medium text-enterprise-text">
                    {t(`landing.mechanism.benchmark.${row.scenarioKey}`)}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-enterprise-subtle">
                    {t(`landing.mechanism.benchmark.${row.modelKey}`)}
                  </p>
                </div>
                <p className="font-mono text-xs font-medium tabular-nums text-enterprise-indigo sm:text-sm">
                  {t(`landing.mechanism.benchmark.${row.metricKey}`)}
                </p>
                <p className="font-sans text-sm text-enterprise-muted">
                  {t(`landing.mechanism.benchmark.${row.deliverableKey}`)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mx-auto mt-4 max-w-5xl px-4 sm:px-6">
        <div className="border border-enterprise-border bg-enterprise-surface shadow-hairline">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-enterprise-border px-5 py-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="border border-enterprise-border bg-enterprise-bg px-2 py-0.5 font-sans text-xs font-medium text-enterprise-muted">
                {t('landing.mechanism.deliveryRecords.badge')}
              </span>
              <h3 className="font-sans text-base font-semibold text-enterprise-text">
                {t('landing.mechanism.deliveryRecords.title')}
              </h3>
            </div>
            <p className="font-sans text-xs leading-5 text-enterprise-subtle">
              {t('landing.mechanism.deliveryRecords.note')}
            </p>
          </div>
          <div className="grid gap-px bg-enterprise-border lg:grid-cols-3">
            {DELIVERY_RECORDS.map((rec) => (
              <article key={rec.roleKey} className="flex flex-col bg-enterprise-surface p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-sans text-sm font-semibold text-enterprise-text">
                    {t(`landing.mechanism.deliveryRecords.${rec.roleKey}`)}
                  </p>
                  <span className="font-mono text-xs text-enterprise-indigo">
                    {t(`landing.mechanism.deliveryRecords.${rec.specKey}`)}
                  </span>
                </div>
                <p className="mt-2.5 text-sm leading-6 text-enterprise-muted">
                  {t(`landing.mechanism.deliveryRecords.${rec.summaryKey}`)}
                </p>
                <p className="mt-3 font-mono text-xs font-medium tabular-nums text-enterprise-text">
                  {t(`landing.mechanism.deliveryRecords.${rec.metricKey}`)}
                </p>
                <p className="mt-auto border-t border-enterprise-border pt-3 font-sans text-xs text-enterprise-subtle">
                  {t(`landing.mechanism.deliveryRecords.${rec.handoverKey}`)}
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>

      <RevealGrid className="mt-12 flex flex-col gap-3 px-4 sm:px-6 lg:flex-row lg:items-stretch lg:gap-0">
        {STEPS.map((s, i) => {
          const Icon = s.icon
          return (
            <Fragment key={s.titleKey}>
              <div className={`${cardCls} min-w-0 flex-1 p-5 sm:p-6`}>
                <div className="flex items-center justify-between">
                  <span className={tileIcon}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs tabular-nums text-enterprise-indigo">{String(i + 1).padStart(2, '0')}</span>
                </div>
                <h3 className="mt-4 font-serif text-lg leading-tight tracking-tight text-enterprise-text">
                  {t(`landing.mechanism.${s.titleKey}`)}
                </h3>
                <p className="mt-2 text-sm leading-6 text-enterprise-muted">{t(`landing.mechanism.${s.descKey}`)}</p>
              </div>
              {i < STEPS.length - 1 ? (
                <div aria-hidden="true" className="group flex items-center justify-center px-1 text-enterprise-indigo lg:px-2">
                  <span className="hidden lg:inline"><span className="landing-chev text-lg leading-none">→</span></span>
                  <span className="text-lg leading-none lg:hidden">↓</span>
                </div>
              ) : null}
            </Fragment>
          )
        })}
      </RevealGrid>

      <div className="mt-3 px-4 sm:px-6">
        <div className="grid gap-px border border-enterprise-border bg-enterprise-border lg:grid-cols-2">
          <div className="flex items-start gap-3 bg-enterprise-surface p-5">
            <span className={tileIcon}>
              <Layers className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="font-sans text-sm font-semibold text-enterprise-text">
                {t('landing.mechanism.scaleLimits.title')}
              </h3>
              <p className="mt-1.5 text-sm leading-6 text-enterprise-muted">
                {t('landing.mechanism.scaleLimits.families')} {t('landing.mechanism.scaleLimits.fineTuneBase')}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 bg-enterprise-surface p-5">
            <span className={tileIcon}>
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="font-sans text-sm font-semibold text-enterprise-text">
                {t('landing.mechanism.evalGate.title')}
              </h3>
              <p className="mt-1.5 text-sm leading-6 text-enterprise-muted">{t('landing.mechanism.evalGate.desc')}</p>
              <p className="mt-1.5 font-sans text-xs text-enterprise-subtle">{t('landing.mechanism.evalGate.foot')}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-12">
        <div className="px-4 sm:px-6">
          <SectionHeader
            eyebrow={String(t('landing.mechanism.useCase.eyebrow'))}
            title={String(t('landing.mechanism.useCase.title'))}
            subtitle={String(t('landing.mechanism.useCase.subtitle'))}
            align="left"
          />
        </div>
        <div className="px-4 sm:px-6">
          <UseCaseDirectory />
        </div>
      </div>
      <Modal
        open={preview !== null}
        onClose={() => setPreview(null)}
        label={preview ? String(t(`landing.mechanism.proof.${preview.key}.title`)) : ''}
        initialFocusRef={closePreviewRef}
        backdropClassName="bg-black/80"
        className="w-full max-w-6xl border border-enterprise-border bg-black"
      >
        <div className="flex h-11 items-center justify-between gap-2 border-b border-white/10 px-4">
          <h2 className="truncate font-sans text-sm font-semibold text-white">
            {preview ? t(`landing.mechanism.proof.${preview.key}.title`) : ''}
          </h2>
          <IconButton
            ref={closePreviewRef}
            type="button"
            onClick={() => setPreview(null)}
            aria-label={t('common.close')}
            className="text-white/70 hover:text-white focus-visible:ring-white/40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
        {preview ? (
          <img
            src={preview.src}
            alt={String(t(`landing.mechanism.proof.${preview.key}.alt`))}
            width={preview.width}
            height={preview.height}
            className="block h-auto max-h-[80vh] w-full object-contain"
          />
        ) : null}
      </Modal>
    </section>
  )
}

import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Layers, Rocket, ScanSearch, Upload, X, ZoomIn } from 'lucide-react'
import { IconButton } from '@/components/ui/icon-button'
import { Modal } from '@/components/ui/modal'
import type { LucideIcon } from 'lucide-react'
import { RevealGrid, SectionHeader } from './chrome'
import { BENCHMARK_PROOFS, sectionIndex } from './content'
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
      route: '/deployments/new',
      src: `/media/console-deploy-quote.${locale}.png`,
      width: 975,
      height: locale === 'zh' ? 726 : 774,
    },
    {
      key: 'eval',
      route: '/eval/evr_pass',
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

        <RevealGrid className="mt-10 grid gap-px border border-enterprise-border bg-enterprise-border lg:grid-cols-3">
          {STEPS.map((s, i) => {
            const Icon = s.icon
            return (
              <div
                key={s.titleKey}
                className="group relative flex min-w-0 flex-col bg-enterprise-surface p-6 transition-colors duration-fast hover:bg-enterprise-raised"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={tileIcon}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-enterprise-indigo">
                    <span>{String(i + 1).padStart(2, '0')}</span>
                    {i < STEPS.length - 1 ? (
                      <span aria-hidden="true" className="hidden text-enterprise-subtle lg:inline">→</span>
                    ) : null}
                  </div>
                </div>
                <h3 className="mt-5 font-serif text-lg font-semibold leading-tight tracking-tight text-enterprise-text">
                  {t(`landing.mechanism.${s.titleKey}`)}
                </h3>
                <p className="mt-2 text-sm leading-6 text-enterprise-muted">{t(`landing.mechanism.${s.descKey}`)}</p>
              </div>
            )
          })}
        </RevealGrid>

        <div className="mt-4 flex items-start gap-3.5 border border-enterprise-border bg-enterprise-surface p-5 sm:items-center">
          <span className={tileIcon}>
            <Layers className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-sans text-sm font-semibold text-enterprise-text">
              {t('landing.mechanism.scaleLimits.title')}
            </h3>
            <p className="mt-1 text-sm leading-6 text-enterprise-muted">
              {t('landing.mechanism.scaleLimits.families')} {t('landing.mechanism.scaleLimits.fineTuneBase')}
            </p>
          </div>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          {proofItems.map((item) => (
            <figure key={item.key} className={`${cardCls} flex flex-col overflow-hidden`}>
              <div className="flex items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-bg px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-2 w-2 rounded-full bg-enterprise-border-strong" />
                    <span className="h-2 w-2 rounded-full bg-enterprise-border-strong" />
                    <span className="h-2 w-2 rounded-full bg-enterprise-border-strong" />
                  </span>
                  <span className="truncate font-mono text-xs text-enterprise-subtle">{item.route}</span>
                </div>
                <span className="shrink-0 border border-enterprise-indigo/40 bg-enterprise-indigo/10 px-2 py-0.5 font-sans text-xs font-medium text-enterprise-indigo">
                  {t(`landing.mechanism.proof.${item.key}.annotation`)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreview(item)}
                aria-label={String(t(`landing.mechanism.proof.${item.key}.alt`))}
                className="group relative block w-full overflow-hidden border-b border-enterprise-border bg-enterprise-raised px-3 pt-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-enterprise-indigo sm:px-4 sm:pt-4"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden border border-b-0 border-enterprise-border-strong bg-enterprise-surface">
                  <img
                    src={item.src}
                    alt={String(t(`landing.mechanism.proof.${item.key}.alt`))}
                    width={item.width}
                    height={item.height}
                    loading="eager"
                    decoding="async"
                    className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.02] motion-reduce:transition-none"
                  />
                  <div aria-hidden="true" className="landing-proof-fade pointer-events-none absolute inset-x-0 bottom-0 h-16" />
                </div>
                <span className="absolute bottom-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-pill border border-enterprise-border-strong bg-enterprise-bg/90 text-enterprise-text transition-colors duration-fast group-hover:border-enterprise-indigo group-hover:text-enterprise-indigo sm:bottom-4 sm:right-5">
                  <ZoomIn className="h-4 w-4" aria-hidden="true" />
                </span>
              </button>
              <figcaption className="flex-1 p-5 sm:p-6">
                <h3 className="font-serif text-lg font-semibold leading-tight tracking-tight text-enterprise-text">
                  {t(`landing.mechanism.proof.${item.key}.title`)}
                </h3>
                <p className="mt-2 text-sm leading-6 text-enterprise-muted">
                  {t(`landing.mechanism.proof.${item.key}.desc`)}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>

        <div className="mt-6 border border-enterprise-border bg-enterprise-surface">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-enterprise-border px-5 py-4 sm:px-6">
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
          <div className="hidden border-b border-enterprise-border bg-enterprise-bg px-5 py-2.5 font-mono text-xs text-enterprise-subtle sm:px-6 md:grid md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1fr)] md:gap-4">
            <span>{t('landing.mechanism.benchmark.colScenario')}</span>
            <span>{t('landing.mechanism.benchmark.colMetric')}</span>
            <span>{t('landing.mechanism.benchmark.colDeliverable')}</span>
          </div>
          <ul className="divide-y divide-enterprise-border">
            {BENCHMARK_PROOFS.map((row) => (
              <li
                key={row.scenarioKey}
                className="grid gap-1.5 px-5 py-4 transition-colors duration-fast hover:bg-enterprise-raised sm:px-6 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1fr)] md:items-center md:gap-4"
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
      <Modal
        open={preview !== null}
        onClose={() => setPreview(null)}
        label={preview ? String(t(`landing.mechanism.proof.${preview.key}.title`)) : ''}
        initialFocusRef={closePreviewRef}
        backdropClassName="bg-black/80"
        className="w-full max-w-6xl border border-enterprise-border-strong bg-enterprise-bg"
      >
        <div className="flex h-11 items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-surface px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <h2 className="truncate font-sans text-sm font-semibold text-enterprise-text">
              {preview ? t(`landing.mechanism.proof.${preview.key}.title`) : ''}
            </h2>
            {preview ? (
              <span className="hidden font-mono text-xs text-enterprise-subtle sm:inline">{preview.route}</span>
            ) : null}
          </div>
          <IconButton
            ref={closePreviewRef}
            type="button"
            onClick={() => setPreview(null)}
            aria-label={t('common.close')}
            className="text-enterprise-muted hover:text-enterprise-text focus-visible:ring-enterprise-indigo"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
        {preview ? (
          <div className="bg-enterprise-raised p-3 sm:p-5">
            <img
              src={preview.src}
              alt={String(t(`landing.mechanism.proof.${preview.key}.alt`))}
              width={preview.width}
              height={preview.height}
              className="mx-auto block h-auto max-h-[78vh] w-full border border-enterprise-border object-contain"
            />
          </div>
        ) : null}
      </Modal>
    </section>
  )
}

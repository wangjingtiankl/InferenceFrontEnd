import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { GraduationCap, Layers, Rocket, ScanSearch, Upload } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { RevealGrid, SectionHeader } from './chrome'
import { UseCaseDirectory } from './UseCaseDirectory'
import { sectionIndex } from './content'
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
      <RevealGrid className="mt-16 flex flex-col gap-3 px-4 sm:px-6 lg:flex-row lg:items-stretch lg:gap-0">
        {STEPS.map((s, i) => {
          const Icon = s.icon
          return (
            <Fragment key={s.titleKey}>
              <div className={`${cardCls} min-w-0 flex-1 p-6`}>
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

      <div className="mx-auto mt-16 grid max-w-5xl gap-4 px-4 sm:px-6 lg:grid-cols-2">
        {proofItems.map((item) => (
          <figure key={item.key} className={`${cardCls} overflow-hidden`}>
            <a
              href={item.src}
              target="_blank"
              rel="noreferrer"
              className="block bg-enterprise-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-enterprise-indigo"
            >
              <img
                src={item.src}
                alt={String(t(`landing.mechanism.proof.${item.key}.alt`))}
                width={item.width}
                height={item.height}
                loading="lazy"
                decoding="async"
                className="block h-auto w-full border-b border-enterprise-border"
              />
            </a>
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

      <div className="mx-auto mt-16 grid max-w-4xl gap-3 px-4 sm:px-6 lg:grid-cols-2">
        <div className={cardCls + ' flex flex-col p-6'}>
          <div className="flex items-center gap-3">
            <span className={tileIcon}>
              <Layers className="h-4 w-4" aria-hidden="true" />
            </span>
            <h3 className="font-serif text-lg leading-tight tracking-tight text-enterprise-text">
              {t('landing.mechanism.scaleLimits.title')}
            </h3>
          </div>
          <p className="mt-4 text-sm leading-7 text-enterprise-muted">{t('landing.mechanism.scaleLimits.families')}</p>
          <p className="mt-2 text-sm leading-7 text-enterprise-muted">{t('landing.mechanism.scaleLimits.fineTuneBase')}</p>
        </div>
        <div className={cardCls + ' flex flex-col p-6'}>
          <div className="flex items-center gap-3">
            <span className={tileIcon}>
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
            </span>
            <h3 className="font-serif text-lg leading-tight tracking-tight text-enterprise-text">
              {t('landing.mechanism.evalGate.title')}
            </h3>
          </div>
          <p className="mt-4 text-sm leading-7 text-enterprise-muted">{t('landing.mechanism.evalGate.desc')}</p>
          <p className="mt-auto pt-4 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.mechanism.evalGate.foot')}</p>
        </div>
      </div>

      <div className="mt-16">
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
    </section>
  )
}

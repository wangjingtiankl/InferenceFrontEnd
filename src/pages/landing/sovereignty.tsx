import { useTranslation } from 'react-i18next'
import { Download, ShieldCheck } from 'lucide-react'
import { SectionHeader } from './chrome'
import { DELIVERABLE_ARTIFACTS, sectionIndex } from './content'
import { sectionShellAlt } from './shared'

export function SovereigntySection() {
  const { t } = useTranslation()
  return (
    <section id="sovereignty" aria-labelledby="sovereignty-title" className={sectionShellAlt}>
      <div className="px-4 sm:px-6">
        <div className="max-w-3xl">
          <SectionHeader
            eyebrow={String(t('landing.sovereignty.eyebrow'))}
            index={sectionIndex('sovereignty')}
            title={String(t('landing.sovereignty.title'))}
            align="left"
            titleId="sovereignty-title"
          />
          <p className="mt-5 whitespace-pre-line text-sm leading-7 text-enterprise-muted sm:text-base">
            {t('landing.sovereignty.boundary')}
          </p>
        </div>

        <div className="mt-10 grid gap-8 border-t border-enterprise-border pt-8 sm:grid-cols-2 lg:gap-12">
          <div className="flex min-w-0 items-start gap-3">
            <Download className="mt-1 h-4 w-4 shrink-0 text-enterprise-indigo" aria-hidden="true" />
            <p className="text-sm leading-7 text-enterprise-text">{t('landing.sovereignty.retrieval')}</p>
          </div>
          <div className="flex min-w-0 items-start gap-3">
            <ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-enterprise-indigo" aria-hidden="true" />
            <p className="text-sm leading-7 text-enterprise-text">{t('landing.sovereignty.noStore')}</p>
          </div>
        </div>

        <div className="mt-12">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4">
            <h3 className="font-sans text-sm font-semibold text-enterprise-text">
              {t('landing.sovereignty.artifacts.title')}
            </h3>
            <p className="font-sans text-xs leading-5 text-enterprise-subtle">
              {t('landing.sovereignty.artifacts.subtitle')}
            </p>
          </div>
          <ul className="divide-y divide-enterprise-border border-y border-enterprise-border">
            {DELIVERABLE_ARTIFACTS.map((item) => (
              <li
                key={item.fileKey}
                className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:gap-6"
              >
                <div className="flex items-baseline gap-3 sm:w-72 sm:shrink-0">
                  <span className="w-16 shrink-0 font-sans text-xs font-semibold text-enterprise-text">
                    {t(`landing.sovereignty.artifacts.${item.roleKey}`)}
                  </span>
                  <span className="font-mono text-xs font-medium text-enterprise-indigo">
                    {t(`landing.sovereignty.artifacts.${item.fileKey}`)}
                  </span>
                </div>
                <span className="font-sans text-sm leading-6 text-enterprise-muted">
                  {t(`landing.sovereignty.artifacts.${item.descKey}`)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

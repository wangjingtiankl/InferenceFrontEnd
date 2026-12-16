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
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-10">
          <div className="min-w-0 lg:col-span-5">
            <SectionHeader
              eyebrow={String(t('landing.sovereignty.eyebrow'))}
              index={sectionIndex('sovereignty')}
              title={String(t('landing.sovereignty.title'))}
              align="left"
              titleId="sovereignty-title"
            />
          </div>
          <p className="min-w-0 whitespace-pre-line border-l-2 border-enterprise-indigo pl-4 text-sm leading-6 text-enterprise-muted lg:col-span-7">
            {t('landing.sovereignty.boundary')}
          </p>
        </div>

        <div className="mt-8 border border-enterprise-border bg-enterprise-surface">
          <div className="grid divide-y divide-enterprise-border border-b border-enterprise-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <div className="flex min-w-0 items-start gap-3 p-5 sm:p-6">
              <Download className="mt-1 h-4 w-4 shrink-0 text-enterprise-indigo" aria-hidden="true" />
              <p className="text-sm leading-6 text-enterprise-text">{t('landing.sovereignty.retrieval')}</p>
            </div>
            <div className="flex min-w-0 items-start gap-3 p-5 sm:p-6">
              <ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-enterprise-indigo" aria-hidden="true" />
              <p className="text-sm leading-6 text-enterprise-text">{t('landing.sovereignty.noStore')}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-enterprise-border bg-enterprise-bg px-5 py-3 sm:px-6">
            <h3 className="font-sans text-sm font-semibold text-enterprise-text">
              {t('landing.sovereignty.artifacts.title')}
            </h3>
            <p className="font-sans text-xs leading-5 text-enterprise-subtle">
              {t('landing.sovereignty.artifacts.subtitle')}
            </p>
          </div>
          <ul className="divide-y divide-enterprise-border">
            {DELIVERABLE_ARTIFACTS.map((item) => (
              <li
                key={item.fileKey}
                className="flex flex-col gap-1 px-5 py-3.5 transition-colors duration-fast hover:bg-enterprise-raised sm:flex-row sm:items-baseline sm:gap-5 sm:px-6"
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

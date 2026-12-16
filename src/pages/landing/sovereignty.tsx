import { useTranslation } from 'react-i18next'
import { Download, ShieldCheck } from 'lucide-react'
import { SectionHeader } from './chrome'
import { DELIVERABLE_ARTIFACTS, sectionIndex } from './content'
import { sectionShellAlt, tileIcon } from './shared'

export function SovereigntySection() {
  const { t } = useTranslation()
  return (
    <section id="sovereignty" aria-labelledby="sovereignty-title" className={sectionShellAlt}>
      <div className="grid gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-start lg:gap-10">
        <div className="min-w-0 lg:col-span-5">
          <SectionHeader
            eyebrow={String(t('landing.sovereignty.eyebrow'))}
            index={sectionIndex('sovereignty')}
            title={String(t('landing.sovereignty.title'))}
            align="left"
            titleId="sovereignty-title"
          />
          <div className="mt-6 border border-enterprise-border border-l-2 border-l-enterprise-indigo bg-enterprise-surface p-5 sm:p-6">
            <p className="whitespace-pre-line text-sm leading-7 text-enterprise-muted">
              {t('landing.sovereignty.boundary')}
            </p>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-7">
          <div className="grid gap-px border border-enterprise-border bg-enterprise-border sm:grid-cols-2">
            <div className="flex min-w-0 flex-col bg-enterprise-surface p-6 transition-colors duration-fast hover:bg-enterprise-raised">
              <span className={tileIcon}>
                <Download className="h-4 w-4" aria-hidden="true" />
              </span>
              <p className="mt-4 text-sm leading-7 text-enterprise-text sm:text-base">{t('landing.sovereignty.retrieval')}</p>
            </div>
            <div className="flex min-w-0 flex-col bg-enterprise-surface p-6 transition-colors duration-fast hover:bg-enterprise-raised">
              <span className={tileIcon}>
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <p className="mt-4 text-sm leading-7 text-enterprise-text sm:text-base">{t('landing.sovereignty.noStore')}</p>
            </div>
          </div>

          <div className="mt-4 border border-enterprise-border bg-enterprise-surface">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-enterprise-border bg-enterprise-bg px-5 py-3.5 sm:px-6">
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
                  className="flex flex-col gap-1.5 px-5 py-4 transition-colors duration-fast hover:bg-enterprise-raised sm:flex-row sm:items-baseline sm:gap-4 sm:px-6"
                >
                  <div className="flex flex-wrap items-center gap-2 sm:w-64 sm:shrink-0">
                    <span className="border border-enterprise-border-strong bg-enterprise-bg px-1.5 py-0.5 font-sans text-xs font-medium text-enterprise-text">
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
      </div>
    </section>
  )
}

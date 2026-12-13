import { useTranslation } from 'react-i18next'
import { Download, ShieldCheck } from 'lucide-react'
import { SectionHeader } from './chrome'
import { DELIVERABLE_ARTIFACTS, sectionIndex } from './content'
import { sectionShellPapered } from './shared'

export function SovereigntySection() {
  const { t } = useTranslation()
  return (
    <section id="sovereignty" aria-labelledby="sovereignty-title" className={sectionShellPapered}>
      <div className="landing-paper" aria-hidden="true" />
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.sovereignty.eyebrow'))}
          index={sectionIndex('sovereignty')}
          title={String(t('landing.sovereignty.title'))}
          align="left"
          titleId="sovereignty-title"
        />
      </div>
      <div className="mx-auto mt-10 max-w-4xl px-4 sm:px-6">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col rounded-none border border-enterprise-border bg-enterprise-surface p-6 shadow-hairline">
            <span className="inline-flex h-9 w-9 items-center justify-center border border-enterprise-border bg-enterprise-bg text-enterprise-indigo">
              <Download className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="mt-4 text-base leading-7 text-enterprise-text">{t('landing.sovereignty.retrieval')}</p>
          </div>
          <div className="flex min-w-0 flex-col rounded-none border border-enterprise-border bg-enterprise-surface p-6 shadow-hairline">
            <span className="inline-flex h-9 w-9 items-center justify-center border border-enterprise-border bg-enterprise-bg text-enterprise-indigo">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="mt-4 text-base leading-7 text-enterprise-text">{t('landing.sovereignty.noStore')}</p>
          </div>
        </div>
        <p className="mt-3 whitespace-pre-line border border-enterprise-border bg-enterprise-bg p-6 text-sm leading-7 text-enterprise-muted">
          {t('landing.sovereignty.boundary')}
        </p>
        <div className="mt-3 border border-enterprise-border bg-enterprise-surface shadow-hairline">
          <div className="border-b border-enterprise-border px-5 py-4 sm:px-6">
            <h3 className="font-sans text-sm font-semibold text-enterprise-text">
              {t('landing.sovereignty.artifacts.title')}
            </h3>
            <p className="mt-1 font-sans text-xs leading-5 text-enterprise-subtle">
              {t('landing.sovereignty.artifacts.subtitle')}
            </p>
          </div>
          <ul className="divide-y divide-enterprise-border">
            {DELIVERABLE_ARTIFACTS.map((item) => (
              <li
                key={item.fileKey}
                className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-baseline sm:gap-4 sm:px-6"
              >
                <span className="font-mono text-xs font-medium text-enterprise-indigo sm:w-64 sm:shrink-0">
                  {t(`landing.sovereignty.artifacts.${item.fileKey}`)}
                </span>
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

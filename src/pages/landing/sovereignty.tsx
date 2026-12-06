import { useTranslation } from 'react-i18next'
import { Download, ShieldCheck } from 'lucide-react'
import { SectionHeader } from './chrome'
import { sectionIndex } from './content'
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
      </div>
    </section>
  )
}

import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { REGISTRATION_CLOSED } from '@/lib/constants'
import { SectionHeader } from './chrome'
import { sectionInner, sectionShellAlt } from './shared'
import { sectionIndex } from './content'

export function FaqSection() {
  const { t } = useTranslation()
  const items = t('landing.faq.items', { returnObjects: true }) as unknown as Array<{ q: string; a: string }>

  return (
    <section id="faq" aria-labelledby="faq-title" className={sectionShellAlt}>
      <div className={`${sectionInner} grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12`}>
        <div className="min-w-0 lg:sticky lg:top-24 lg:col-span-5">
          <SectionHeader
            eyebrow={String(t('landing.faq.kicker'))}
            index={sectionIndex('faq')}
            title={String(t('landing.faq.title'))}
            subtitle={String(t('landing.faq.subtitle'))}
            titleId="faq-title"
          />
        </div>
        <div className="min-w-0 divide-y divide-enterprise-border border-y border-enterprise-border lg:col-span-7">
          {items.map((item, idx) => {
            const answer = REGISTRATION_CLOSED && idx === items.length - 1 ? t('landing.faq.inviteOnlyAnswer') : item.a
            return (
              <details key={item.q} className="group transition-colors duration-fast">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left font-sans text-base font-semibold text-enterprise-text marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                  <span className="flex min-w-0 items-baseline gap-3">
                    <span className="font-mono text-xs tabular-nums text-enterprise-subtle" aria-hidden="true">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span>{item.q}</span>
                  </span>
                  <Plus className="h-4 w-4 shrink-0 text-enterprise-indigo transition-transform duration-fast group-open:rotate-45 motion-reduce:transition-none" aria-hidden="true" />
                </summary>
                <p className="pb-5 pl-7 font-sans text-sm leading-7 text-enterprise-muted">{answer}</p>
              </details>
            )
          })}
        </div>
      </div>
    </section>
  )
}

import { useTranslation } from 'react-i18next'
import { REGISTRATION_CLOSED } from '@/lib/constants'
import { SectionHeader } from './chrome'
import { sectionInner, sectionShellAlt } from './shared'
import { sectionIndex } from './content'

export function FaqSection() {
  const { t } = useTranslation()
  const items = t('landing.faq.items', { returnObjects: true }) as unknown as Array<{ q: string; a: string }>

  return (
    <section id="faq" aria-labelledby="faq-title" className={sectionShellAlt}>
      <div className={sectionInner}>
        <SectionHeader
          eyebrow={String(t('landing.faq.kicker'))}
          index={sectionIndex('faq')}
          title={String(t('landing.faq.title'))}
          subtitle={String(t('landing.faq.subtitle'))}
          titleId="faq-title"
        />
        <div className="mt-12 grid gap-px border border-enterprise-border bg-enterprise-border md:grid-cols-2">
          {items.map((item, idx) => {
            const answer = REGISTRATION_CLOSED && idx === items.length - 1 ? t('landing.faq.inviteOnlyAnswer') : item.a
            return (
              <article key={item.q} className="min-w-0 bg-enterprise-bg p-6 sm:p-8">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs tabular-nums text-enterprise-indigo" aria-hidden="true">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h3 className="font-sans text-base font-semibold leading-6 text-enterprise-text">
                    {item.q}
                  </h3>
                </div>
                <p className="mt-3 font-sans text-sm leading-7 text-enterprise-muted">{answer}</p>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

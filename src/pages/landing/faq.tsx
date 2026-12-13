import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { REGISTRATION_CLOSED } from '@/lib/constants'
import { cardCls, sectionShellPapered } from './shared'
import { sectionIndex } from './content'

export function FaqSection() {
  const { t } = useTranslation()
  const items = t('landing.faq.items', { returnObjects: true }) as unknown as Array<{ q: string; a: string }>

  return (
    <section id="faq" aria-labelledby="faq-title" className={sectionShellPapered}>
      <div className="landing-paper" aria-hidden="true" />
      <div className="grid gap-8 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12">
        <div>
          <p className="font-sans text-sm font-medium text-enterprise-indigo"><span aria-hidden="true">{sectionIndex('faq')} / </span>{t('landing.faq.kicker')}</p>
          <h2 id="faq-title" className="mt-3 font-serif text-3xl font-bold tracking-tight text-enterprise-text sm:text-4xl">
            {t('landing.faq.title')}
          </h2>
          <p className="mt-3 max-w-[36ch] font-sans text-sm leading-7 text-enterprise-muted">{t('landing.faq.subtitle')}</p>
        </div>
        <div className={cardCls + ' divide-y divide-enterprise-border px-5 sm:px-6'}>
          {items.map((item, idx) => {
            const answer = REGISTRATION_CLOSED && idx === items.length - 1 ? t('landing.faq.inviteOnlyAnswer') : item.a
            return (
              <details key={item.q} className="group py-1">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left font-sans text-base font-semibold text-enterprise-text marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                  <span>{item.q}</span>
                  <Plus className="h-4 w-4 shrink-0 text-enterprise-muted transition-transform group-open:rotate-45 motion-reduce:transition-none" aria-hidden="true" />
                </summary>
                <p className="pb-5 pr-6 font-sans text-sm leading-7 text-enterprise-muted">{answer}</p>
              </details>
            )
          })}
        </div>
      </div>
    </section>
  )
}

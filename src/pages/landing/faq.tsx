import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown } from 'lucide-react'
import { REGISTRATION_CLOSED } from '@/lib/constants'
import { SectionHeader } from './chrome'
import { landingFrame, landingSectionAlt } from './shared'
import { sectionIndex } from './content'

export function FaqSection() {
  const { t } = useTranslation()
  const [openMap, setOpenMap] = useState<Record<number, boolean>>({})
  const items = t('landing.faq.items', { returnObjects: true }) as unknown as Array<{ q: string; a: string }>

  const toggle = (idx: number) => {
    setOpenMap((prev) => ({ ...prev, [idx]: !prev[idx] }))
  }

  return (
    <section id="faq" aria-labelledby="faq-title" className={landingSectionAlt}>
      <div className={landingFrame}>
        <SectionHeader
          eyebrow={String(t('landing.faq.kicker'))}
          index={sectionIndex('faq')}
          title={String(t('landing.faq.title'))}
          titleId="faq-title"
        />
        <div className="mt-10 max-w-[820px] divide-y divide-enterprise-border border-y border-enterprise-border">
          {items.map((item, idx) => {
            const isOpen = Boolean(openMap[idx])
            const answer = REGISTRATION_CLOSED && idx === items.length - 1 ? t('landing.faq.inviteOnlyAnswer') : item.a
            return (
              <div key={item.q} className="min-w-0">
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${idx}`}
                    onClick={() => toggle(idx)}
                    className="flex w-full items-center justify-between gap-4 py-5 text-left transition-colors duration-fast hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                  >
                    <span className="flex items-baseline gap-3 font-sans text-base font-medium leading-6 text-enterprise-text">
                      <span className="font-mono text-xs tabular-nums text-enterprise-subtle" aria-hidden="true">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{item.q}</span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-enterprise-subtle transition-transform duration-fast motion-reduce:transition-none ${isOpen ? 'rotate-180 text-enterprise-indigo' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                {isOpen ? (
                  <p
                    id={`faq-panel-${idx}`}
                    className="motion-fade pb-5 pl-7 font-sans text-sm leading-7 text-enterprise-muted"
                  >
                    {answer}
                  </p>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

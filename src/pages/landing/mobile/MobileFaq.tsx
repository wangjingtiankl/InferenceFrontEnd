import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { REGISTRATION_CLOSED } from '@/lib/constants'
import { sectionIndex } from '../content'
import { EASE_EDITORIAL } from '../fx/primitives'
import { MobileSectionHead, mobileFrame } from './MobilePrimitives'

export function MobileFaq() {
  const { t } = useTranslation()
  const [openMap, setOpenMap] = useState<Record<number, boolean>>({ 0: true })
  const items = t('landing.faq.items', { returnObjects: true }) as unknown as Array<{ q: string; a: string }>

  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="landing-section-alt scroll-mt-14 border-b border-enterprise-border py-16"
    >
      <div className={mobileFrame}>
        <MobileSectionHead
          index={sectionIndex('faq')}
          eyebrow={String(t('landing.faq.kicker'))}
          title={String(t('landing.faq.title'))}
          titleId="faq-title"
        />

        <div className="mt-10 divide-y divide-enterprise-border border-y border-enterprise-border">
          {items.map((item, idx) => {
            const isOpen = Boolean(openMap[idx])
            const answer = REGISTRATION_CLOSED && idx === items.length - 1 ? t('landing.faq.inviteOnlyAnswer') : item.a
            return (
              <div key={item.q} className={isOpen ? 'ldg-m-row-selected' : undefined}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${idx}`}
                    onClick={() => setOpenMap((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                    className="flex min-h-14 w-full items-center justify-between gap-3 px-2 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-enterprise-indigo"
                  >
                    <span className="flex items-baseline gap-3 font-sans text-[15px] font-medium leading-6 text-enterprise-text">
                      <span
                        className={`shrink-0 font-mono text-xs tabular-nums ${isOpen ? 'font-semibold text-enterprise-indigo' : 'text-enterprise-subtle'}`}
                        aria-hidden="true"
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{item.q}</span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-enterprise-subtle transition-transform duration-fast ${isOpen ? 'rotate-180 text-enterprise-indigo' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {isOpen ? (
                    <motion.div
                      id={`faq-panel-${idx}`}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                      className="overflow-hidden"
                    >
                      <p className="pb-4 pl-8 pr-2 font-sans text-sm leading-6 text-enterprise-muted">
                        {answer}
                      </p>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

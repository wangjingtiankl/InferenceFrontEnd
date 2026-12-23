import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { REGISTRATION_CLOSED } from '@/lib/constants'
import { SectionHeader } from './chrome'
import { EASE_EDITORIAL } from './fx/primitives'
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
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
          <div className="min-w-0 lg:sticky lg:top-24 lg:col-span-5">
            <SectionHeader
              eyebrow={String(t('landing.faq.kicker'))}
              index={sectionIndex('faq')}
              title={String(t('landing.faq.title'))}
              titleId="faq-title"
            />
          </div>
          <div className="min-w-0 divide-y divide-enterprise-border border-y border-enterprise-border lg:col-span-7">
            {items.map((item, idx) => {
              const isOpen = Boolean(openMap[idx])
              const answer = REGISTRATION_CLOSED && idx === items.length - 1 ? t('landing.faq.inviteOnlyAnswer') : item.a
              return (
                <div
                  key={item.q}
                  className={`relative min-w-0 transition-colors duration-fast ${isOpen ? 'bg-enterprise-indigo/[0.03]' : 'hover:bg-enterprise-raised/30'}`}
                >
                  <motion.span
                    aria-hidden="true"
                    initial={false}
                    animate={{ scaleY: isOpen ? 1 : 0, opacity: isOpen ? 1 : 0 }}
                    transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                    style={{ transformOrigin: 'top' }}
                    className="absolute inset-y-0 left-0 w-[2px] bg-enterprise-indigo"
                  />
                  <h3>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`faq-panel-${idx}`}
                      onClick={() => toggle(idx)}
                      className="flex w-full items-center justify-between gap-4 px-3 py-5 text-left transition-colors duration-fast hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                    >
                      <span className="flex items-baseline gap-3 font-sans text-base font-medium leading-6 text-enterprise-text">
                        <span
                          className={`font-mono text-xs tabular-nums transition-colors duration-fast ${isOpen ? 'text-enterprise-indigo' : 'text-enterprise-subtle'}`}
                          aria-hidden="true"
                        >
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
                  <AnimatePresence initial={false}>
                    {isOpen ? (
                      <motion.div
                        id={`faq-panel-${idx}`}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.26, ease: EASE_EDITORIAL }}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 pl-10 pr-4 font-sans text-sm leading-7 text-enterprise-muted">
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
      </div>
    </section>
  )
}

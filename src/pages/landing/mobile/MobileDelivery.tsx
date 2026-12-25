import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, Cloud, PackageCheck, ShieldCheck } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { PrivateTopologyDiagram } from '../PricingCharts'
import { sectionIndex, type ContactInquiry, type DeliveryTrack } from '../content'
import { EASE_EDITORIAL } from '../fx/primitives'
import { secondaryBtn } from '../shared'
import { MobileSectionHead, mobileWideFrame } from './MobilePrimitives'

const PRIMARY_OFFERS: ReadonlyArray<{
  key: 'dedicated' | 'handover'
  track: DeliveryTrack
  icon: LucideIcon
}> = [
  { key: 'dedicated', track: 'cloudDedicated', icon: Cloud },
  { key: 'handover', track: 'managedHandover', icon: PackageCheck },
]

export function MobileDelivery({ onOpenContact }: { onOpenContact: (inquiry?: ContactInquiry) => void }) {
  const { t } = useTranslation()
  const [showOnPrem, setShowOnPrem] = useState(false)

  return (
    <section
      id="delivery"
      aria-labelledby="delivery-title"
      className="scroll-mt-14 border-b border-enterprise-border bg-enterprise-bg py-16"
    >
      <div className={mobileWideFrame}>
        <MobileSectionHead
          index={sectionIndex('delivery')}
          eyebrow={String(t('landing.delivery.eyebrow'))}
          title={String(t('landing.delivery.title'))}
          subtitle={String(t('landing.delivery.subtitle'))}
          titleId="delivery-title"
        />

        <p className="mt-4 font-mono text-xs text-enterprise-subtle">
          {t('landing.delivery.icpStrip')}
        </p>
      </div>

      <div id="delivery-matrix" className="mx-auto mt-8 max-w-[840px] space-y-5 md:grid md:grid-cols-2 md:gap-5 md:space-y-0 md:px-6">
        {PRIMARY_OFFERS.map(({ key, track, icon: Icon }, idx) => {
          const p = (suffix: string) => t(`landing.delivery.offers.${key}.${suffix}`)
          const bullets = [p('b1'), p('b2'), p('b3')]
          const isPrimary = key === 'dedicated'
          return (
            <div
              key={key}
              className={`${isPrimary ? 'ldg-m-slab-hot ldg-m-dossier' : 'ldg-m-slab'} relative flex flex-col justify-between overflow-hidden px-4 py-7 sm:px-6 md:border-x md:border-enterprise-border`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1 select-none font-mono text-[68px] font-bold leading-none tracking-tighter text-enterprise-indigo/[0.06]"
              >
                {`0${idx + 1}`}
              </span>
              <div className="relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                  <span className="inline-flex items-center gap-2 font-semibold text-enterprise-indigo">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{p('tag')}</span>
                  </span>
                  <span className="border border-enterprise-border bg-enterprise-bg/75 px-1.5 py-0.5 text-[10px] text-enterprise-subtle">
                    {p('scope')}
                  </span>
                </div>
                <h3 className="mt-3.5 font-serif text-2xl font-bold tracking-tight text-enterprise-text">
                  {p('title')}
                </h3>
                <p className="mt-2 font-sans text-sm leading-6 text-enterprise-muted">
                  {p('desc')}
                </p>
                <ul className="mt-5 space-y-2.5 border-t border-enterprise-border pt-4 font-sans text-sm leading-6 text-enterprise-text">
                  {bullets.map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-enterprise-indigo" aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-6 space-y-2">
                <button
                  type="button"
                  onClick={() => onOpenContact({ track })}
                  className={
                    isPrimary
                      ? 'ldg-cta-optical inline-flex h-12 w-full items-center justify-center rounded-none bg-enterprise-inverse px-6 text-sm font-semibold text-enterprise-on-inverse transition-all duration-fast hover:opacity-90 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'
                      : `${secondaryBtn} h-12 w-full active:scale-[0.985]`
                  }
                >
                  <span>{p('cta')}</span>
                  <span aria-hidden="true" className="ml-2">→</span>
                </button>
                <p className="font-mono text-xs text-enterprise-subtle">{p('meta')}</p>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mx-auto mt-6 max-w-[840px] border-y border-enterprise-border px-4 sm:px-6 md:border-x">
        <button
          type="button"
          aria-expanded={showOnPrem}
          aria-controls="mobile-onprem-topology"
          onClick={() => setShowOnPrem((v) => !v)}
          className="flex min-h-14 w-full items-center justify-between gap-3 py-3 text-left font-sans text-xs font-medium text-enterprise-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
        >
          <span>{t('landing.delivery.onPremToggle')}</span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 transition-transform duration-fast ${showOnPrem ? 'rotate-180 text-enterprise-indigo' : ''}`}
            aria-hidden="true"
          />
        </button>
        <AnimatePresence initial={false}>
          {showOnPrem ? (
            <motion.div
              id="mobile-onprem-topology"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.26, ease: EASE_EDITORIAL }}
              className="overflow-hidden"
            >
              <div className="space-y-4 pb-5">
                <p className="font-sans text-xs leading-6 text-enterprise-muted">
                  {t('landing.delivery.footNote')}
                </p>
                <PrivateTopologyDiagram />
                <button
                  type="button"
                  onClick={() => onOpenContact({ track: 'privateLicense' })}
                  className={`${secondaryBtn} w-full active:scale-[0.985]`}
                >
                  {t('landing.delivery.cta')} →
                </button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      <p className={`${mobileWideFrame} mt-5 font-sans text-xs leading-5 text-enterprise-subtle`}>
        {t('landing.delivery.procurement')}
      </p>
    </section>
  )
}

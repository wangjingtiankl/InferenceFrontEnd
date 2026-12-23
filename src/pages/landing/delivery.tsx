import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, Cloud, PackageCheck, ShieldCheck } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { RevealGrid, SectionHeader } from './chrome'
import { EASE_EDITORIAL, MagneticWrap, SpotlightFrame } from './fx/primitives'
import { PrivateTopologyDiagram } from './PricingCharts'
import { sectionIndex, type ContactInquiry, type DeliveryTrack } from './content'
import { landingFrame, landingSection, primaryBtn, secondaryBtn } from './shared'

const PRIMARY_OFFERS: ReadonlyArray<{
  key: 'dedicated' | 'handover'
  track: DeliveryTrack
  icon: LucideIcon
}> = [
  { key: 'dedicated', track: 'cloudDedicated', icon: Cloud },
  { key: 'handover', track: 'managedHandover', icon: PackageCheck },
]

export function DeliverySection({ onOpenContact }: { onOpenContact: (inquiry?: ContactInquiry) => void }) {
  const { t } = useTranslation()
  const [showOnPrem, setShowOnPrem] = useState(false)

  return (
    <section id="delivery" aria-labelledby="delivery-title" className={landingSection}>
      <div className={landingFrame}>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeader
            eyebrow={String(t('landing.delivery.eyebrow'))}
            index={sectionIndex('delivery')}
            title={String(t('landing.delivery.title'))}
            subtitle={String(t('landing.delivery.subtitle'))}
            titleId="delivery-title"
          />
          <span className="self-start border border-enterprise-border bg-enterprise-surface px-3 py-1.5 font-mono text-xs text-enterprise-muted lg:self-end">
            {t('landing.delivery.icpStrip')}
          </span>
        </div>

        <SpotlightFrame id="delivery-matrix" className="landing-panel mt-10 border border-enterprise-border bg-enterprise-surface">
          <RevealGrid className="grid divide-y divide-enterprise-border lg:grid-cols-2 lg:divide-x lg:divide-y-0">
            {PRIMARY_OFFERS.map(({ key, track, icon: Icon }) => {
              const p = (suffix: string) => t(`landing.delivery.offers.${key}.${suffix}`)
              const bullets = [p('b1'), p('b2'), p('b3')]
              const isPrimary = key === 'dedicated'
              return (
                <div key={key} className="ldg-brackets group flex min-w-0 flex-col justify-between p-6 transition-colors duration-fast hover:bg-enterprise-raised/25 sm:p-8">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-enterprise-indigo">
                        <Icon
                          className="h-4 w-4 shrink-0 transition-transform duration-fast group-hover:scale-110 motion-reduce:transform-none"
                          aria-hidden="true"
                        />
                        <span>{p('tag')}</span>
                      </span>
                      <span className="border border-enterprise-border bg-enterprise-bg px-2 py-0.5 font-mono text-[11px] text-enterprise-subtle">
                        {p('scope')}
                      </span>
                    </div>
                    <h3 className="mt-3 font-sans text-lg font-semibold text-enterprise-text">
                      {p('title')}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-enterprise-muted">
                      {p('desc')}
                    </p>
                    <ul className="mt-4 space-y-2 border-t border-enterprise-border pt-4 text-sm leading-6 text-enterprise-text">
                      {bullets.map((line) => (
                        <li key={line} className="flex items-start gap-2">
                          <ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-enterprise-indigo" aria-hidden="true" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-enterprise-border pt-5">
                    {isPrimary ? (
                      <MagneticWrap>
                        <button
                          type="button"
                          onClick={() => onOpenContact({ track })}
                          className={`${primaryBtn} group`}
                        >
                          {p('cta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                        </button>
                      </MagneticWrap>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenContact({ track })}
                        className={`${secondaryBtn} group`}
                      >
                        {p('cta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                      </button>
                    )}
                    <span className="font-mono text-xs text-enterprise-subtle">
                      {p('meta')}
                    </span>
                  </div>
                </div>
              )
            })}
          </RevealGrid>

          <div className="border-t border-enterprise-border bg-enterprise-bg/60 px-6 py-4 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                aria-expanded={showOnPrem}
                aria-controls="private-onprem-topology"
                onClick={() => setShowOnPrem((v) => !v)}
                className="inline-flex items-center gap-2 font-sans text-xs font-medium text-enterprise-muted transition-colors duration-fast hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:text-sm"
              >
                <span>{t('landing.delivery.onPremToggle')}</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-fast motion-reduce:transition-none ${showOnPrem ? 'rotate-180 text-enterprise-indigo' : ''}`}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                onClick={() => onOpenContact({ track: 'privateLicense' })}
                className="font-mono text-xs font-medium text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                {t('landing.delivery.cta')} →
              </button>
            </div>

            <AnimatePresence initial={false}>
              {showOnPrem ? (
                <motion.div
                  id="private-onprem-topology"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3, ease: EASE_EDITORIAL }}
                  className="overflow-hidden"
                >
                  <div className="mt-4 space-y-3">
                    <p className="text-xs leading-6 text-enterprise-muted">
                      {t('landing.delivery.footNote')}
                    </p>
                    <PrivateTopologyDiagram />
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </SpotlightFrame>

        <p className="mt-5 font-sans text-xs leading-5 text-enterprise-subtle">
          {t('landing.delivery.procurement')}
        </p>
      </div>
    </section>
  )
}

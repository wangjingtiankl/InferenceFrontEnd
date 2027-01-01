import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { MotionConfig } from 'motion/react'
import { X } from 'lucide-react'
import { publicSizeIntervals, publicTableStartingRow, type PublicTier } from '@/lib/publicRateCard'
import type { PublicAnnouncement } from '@/lib/resources/announcements'
import { announcementBody, announcementPublicActionPath, announcementTitle } from '@/lib/resources/announcements'
import { useScrolled } from '../chrome'
import type { ContactInquiry } from '../content'
import type { Industry } from '../trial'
import { statusDot } from '../shared'
import { MobileSignalTerminal } from './MobileSignalTerminal'
import { MobileMechanism } from './MobileMechanism'
import { MobileSovereignty } from './MobileSovereignty'
import { MobileCompare } from './MobileCompare'
import { MobilePricing } from './MobilePricing'
import { MobileDelivery } from './MobileDelivery'
import { MobileFaq } from './MobileFaq'
import { MobileClosingAndFooter } from './MobileClosingAndFooter'
import { MobileBottomDock, MobileHeader, mobileFrame } from './MobilePrimitives'

function defaultMobilePricingSelection(): { modelSizeB: number; tier: PublicTier } {
  const starting = publicTableStartingRow()
  const fallbackSize = publicSizeIntervals().find((item) => item.prices.length > 0)?.maxSizeB ?? 7
  return {
    modelSizeB: starting?.workload.modelSizeB ?? fallbackSize,
    tier: 'day',
  }
}

export function LandingMobile({
  story,
  extra,
  industry,
  resource,
  resourceNav,
  resourcesMounted,
  navLinks,
  activeSection,
  announcementVisible,
  topAnnouncement,
  inviteOnly,
  onCloseAnnouncement,
  onAnchorNavigate,
  onWatchDemo,
  onOpenContact,
  pastHero,
}: {
  story: ReactNode
  extra: ReactNode
  industry: Industry
  resource: string
  resourceNav: ReactNode
  resourcesMounted: (node: HTMLDivElement | null) => void
  navLinks: ReadonlyArray<{ href: string; label: string }>
  activeSection: string | null
  announcementVisible: boolean
  topAnnouncement: PublicAnnouncement | null
  inviteOnly: boolean
  onCloseAnnouncement: () => void
  onAnchorNavigate: (href: string) => void
  onWatchDemo: () => void
  onOpenContact: (inquiry?: ContactInquiry) => void
  pastHero: boolean
}) {
  const { t, i18n } = useTranslation()
  const [navOpen, setNavOpen] = useState(false)
  const [closingVisible, setClosingVisible] = useState(false)
  const [planVisible, setPlanVisible] = useState(false)
  const [selectedPricing, setSelectedPricing] = useState<{ modelSizeB: number; tier: PublicTier }>(
    defaultMobilePricingSelection,
  )
  const scrolled = useScrolled(16)
  const lang = i18n.language ?? 'zh'
  const dockVisible = pastHero && !navOpen && !closingVisible && !planVisible

  const onPricingSelectionChange = useCallback((modelSizeB: number, tier: PublicTier) => {
    setSelectedPricing((prev) =>
      prev.modelSizeB === modelSizeB && prev.tier === tier ? prev : { modelSizeB, tier },
    )
  }, [])

  useEffect(() => {
    const closing = document.getElementById('closing')
    const plan = document.getElementById('plan')
    if (!closing || !plan || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === plan) setPlanVisible(entry.isIntersecting)
          else setClosingVisible(entry.isIntersecting)
        }
      },
      { threshold: 0.12 },
    )
    observer.observe(closing)
    observer.observe(plan)
    return () => observer.disconnect()
  }, [])

  return (
    <MotionConfig reducedMotion="user">
      <div className="landing-shell min-h-screen overflow-x-clip bg-enterprise-bg text-enterprise-text antialiased">
        <div aria-hidden="true" className="ldg-m-grain" />

        {announcementVisible && topAnnouncement ? (
          <div className="relative z-40 border-b border-enterprise-border bg-enterprise-raised font-sans text-xs leading-5 text-enterprise-muted">
            <div className={`${mobileFrame} flex min-h-11 items-center justify-between gap-2 py-1.5`}>
              <div className="min-w-0 flex-1 line-clamp-2">
                    <span className="mr-1.5 inline-flex items-center gap-1.5">
                      <span className={statusDot} aria-hidden="true" />
                      <span className="text-enterprise-subtle">[{t(`announcements.kind.${topAnnouncement.kind}`)}]</span>
                      <span className="text-enterprise-text">{announcementTitle(topAnnouncement, lang)}</span>
                    </span>
                    {announcementBody(topAnnouncement, lang) ? (
                      <span className="text-enterprise-muted">{` · ${announcementBody(topAnnouncement, lang)}`}</span>
                    ) : null}
                    {announcementPublicActionPath(topAnnouncement) &&
                    !/^\/(?:en\/)?(?:login|register)(?:[?#]|$)/.test(announcementPublicActionPath(topAnnouncement)!) ? (
                      <Link
                        to={announcementPublicActionPath(topAnnouncement)!}
                        className="ml-2 inline-block text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                      >
                        {t('announcements.cta')}
                      </Link>
                    ) : null}
              </div>
              <button
                type="button"
                onClick={onCloseAnnouncement}
                aria-label={t('landing.closeAnnouncement')}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center text-enterprise-subtle active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}

        <MobileHeader
          inviteOnly={inviteOnly}
          navLinks={navLinks}
          activeSection={activeSection}
          navOpen={navOpen}
          dockVisible={dockVisible && activeSection !== (resource === 'mechanism-benchmarks' ? 'mechanism' : resource)}
          onToggleNav={() => setNavOpen((v) => !v)}
          onCloseNav={() => setNavOpen(false)}
          onAnchorNavigate={onAnchorNavigate}
          onOpenContact={onOpenContact}
          scrolled={scrolled}
        />

        <main>
          {story}
          <div id="landing-resources" hidden={!resource}>
            {resourceNav}
            {resource && <div key={resource} ref={resourcesMounted}>
              {extra}
              {resource === 'api' && <div id="api"><MobileSignalTerminal industry={industry} onWatchDemo={onWatchDemo} /></div>}
              {resource.startsWith('mechanism') && <MobileMechanism />}
              {resource === 'sovereignty' && <MobileSovereignty />}
              {resource === 'compare' && <MobileCompare />}
              {resource === 'pricing' && <MobilePricing
                onOpenContact={onOpenContact}
                onAnchorNavigate={onAnchorNavigate}
                onSelectionChange={onPricingSelectionChange}
              />}
              {resource === 'delivery' && <MobileDelivery onOpenContact={onOpenContact} />}
              {resource === 'faq' && <MobileFaq />}
            </div>}
          </div>
        </main>
        <MobileClosingAndFooter
          onWatchDemo={onWatchDemo}
          onOpenContact={onOpenContact}
          onAnchorNavigate={onAnchorNavigate}
        />

        <MobileBottomDock
          visible={dockVisible}
          activeSection={activeSection}
          selectedPricing={selectedPricing}
          onOpenContact={onOpenContact}
          onWatchDemo={onWatchDemo}
        />
      </div>
    </MotionConfig>
  )
}

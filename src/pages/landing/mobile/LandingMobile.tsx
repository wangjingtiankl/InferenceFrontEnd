import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { MotionConfig } from 'motion/react'
import { X } from 'lucide-react'
import { publicSizeIntervals, publicTableStartingRow, type PublicTier } from '@/lib/publicRateCard'
import type { PublicAnnouncement } from '@/lib/resources/announcements'
import { announcementBody, announcementPublicActionPath, announcementTitle } from '@/lib/resources/announcements'
import { useScrolled } from '../chrome'
import type { ContactInquiry } from '../content'
import { statusDot } from '../shared'
import { MobileHero } from './MobileHero'
import { HeroCompare } from '../HeroCompare'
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
  const [selectedPricing, setSelectedPricing] = useState<{ modelSizeB: number; tier: PublicTier }>(
    defaultMobilePricingSelection,
  )
  const scrolled = useScrolled(16)
  const lang = i18n.language ?? 'zh'
  const dockVisible = pastHero && !navOpen && !closingVisible

  const onPricingSelectionChange = useCallback((modelSizeB: number, tier: PublicTier) => {
    setSelectedPricing((prev) =>
      prev.modelSizeB === modelSizeB && prev.tier === tier ? prev : { modelSizeB, tier },
    )
  }, [])

  useEffect(() => {
    const closing = document.getElementById('closing')
    if (!closing || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry) setClosingVisible(entry.isIntersecting)
      },
      { threshold: 0.12 },
    )
    observer.observe(closing)
    return () => observer.disconnect()
  }, [])

  return (
    <MotionConfig reducedMotion="user">
      <div className="landing-shell min-h-screen overflow-x-clip bg-enterprise-bg text-enterprise-text antialiased">
        <div aria-hidden="true" className="ldg-m-grain" />

        {announcementVisible ? (
          <div className="relative z-40 border-b border-enterprise-border bg-enterprise-raised font-sans text-xs leading-5 text-enterprise-muted">
            <div className={`${mobileFrame} flex min-h-11 items-center justify-between gap-2 py-1.5`}>
              <div className="min-w-0 flex-1 line-clamp-2">
                {topAnnouncement ? (
                  <>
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
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-enterprise-text">
                    <span className={statusDot} aria-hidden="true" />
                    <span>{t(inviteOnly ? 'landing.inviteOnly' : 'landing.newUserGift')}</span>
                  </span>
                )}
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
          navLinks={navLinks}
          activeSection={activeSection}
          navOpen={navOpen}
          dockVisible={dockVisible}
          onToggleNav={() => setNavOpen((v) => !v)}
          onCloseNav={() => setNavOpen(false)}
          onAnchorNavigate={onAnchorNavigate}
          onOpenContact={onOpenContact}
          scrolled={scrolled}
        />

        <MobileHero
          onWatchDemo={onWatchDemo}
          onOpenContact={onOpenContact}
          onAnchorNavigate={onAnchorNavigate}
        />
        <section className="border-b border-enterprise-border bg-enterprise-bg">
          <div className={`${mobileFrame} flex flex-col items-center py-16 text-center`}>
            <p className="inline-flex items-center gap-2.5 font-sans text-xs font-medium tracking-wider text-enterprise-indigo">
              <span aria-hidden="true" className="landing-hero-eyebrow-sq" />
              <span>{t('landing.heroCompareScreen.eyebrow')}</span>
            </p>
            <h2 className="mt-4 font-serif text-[26px] font-bold leading-tight tracking-[-0.02em] text-enterprise-text">
              {t('landing.heroCompareScreen.title')}
            </h2>
            <p className="mt-3 max-w-[36ch] font-sans text-sm leading-6 text-enterprise-muted">
              {t('landing.heroCompareScreen.lead')}
            </p>
            <div className="mt-8 w-full text-left">
              <HeroCompare onAnchorNavigate={onAnchorNavigate} />
            </div>
          </div>
        </section>
        <MobileSignalTerminal onWatchDemo={onWatchDemo} />
        <MobileMechanism />
        <MobileSovereignty />
        <MobileCompare />
        <MobilePricing
          onOpenContact={onOpenContact}
          onAnchorNavigate={onAnchorNavigate}
          onSelectionChange={onPricingSelectionChange}
        />
        <MobileDelivery onOpenContact={onOpenContact} />
        <MobileFaq />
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

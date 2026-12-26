import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, ChevronDown, Link2, Menu, MessageCircle, Play, X } from 'lucide-react'
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react'
import { Logo } from '@/components/Logo'
import { PublicLink } from '@/components/PublicLink'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { PUBLIC_TABLE_ASSUMPTION, type PublicTier } from '@/lib/publicRateCard'
import { copyText } from '@/lib/unwrap'
import { prefersReducedMotion } from '@/lib/motion'
import { EASE_EDITORIAL, SPRING_SNAPPY } from '../fx/primitives'
import { LANDING_SECTIONS, type ContactInquiry, type LandingSectionId } from '../content'
import { navLinkMobile } from '../shared'

export const mobileFrame = 'mx-auto w-full max-w-[680px] px-4 sm:px-6'
export const mobileWideFrame = 'mx-auto w-full max-w-[840px] px-4 sm:px-6'

export function useCopyDesktopLink() {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [])

  const copy = useCallback(async () => {
    const url = typeof window === 'undefined' ? '/' : window.location.href
    if (await copyText(url)) {
      setCopied(true)
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => setCopied(false), 2200)
    }
  }, [])

  return { copied, copy }
}

export function MobileSectionHead({
  index,
  eyebrow,
  title,
  subtitle,
  titleId,
  className = '',
}: {
  index: string
  eyebrow: string
  title: string
  subtitle?: string
  titleId: string
  className?: string
}) {
  const reduced = prefersReducedMotion()
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.5, ease: EASE_EDITORIAL }}
      className={`max-w-[38ch] ${className}`}
    >
      <div className="inline-flex items-center gap-2.5 font-mono text-xs tracking-wide" aria-hidden="true">
        <span className="font-semibold tabular-nums text-enterprise-indigo">{index}</span>
        <span className="h-px w-6 bg-enterprise-indigo/80" />
        <span className="font-sans text-xs font-medium text-enterprise-subtle">{eyebrow}</span>
      </div>
      <h2
        id={titleId}
        className="ldg-m-section-title mt-3.5 font-serif font-bold leading-[1.08] tracking-[-0.035em] text-enterprise-text text-balance break-words"
      >
        {title}
      </h2>
      {subtitle ? (
        <p className="mt-3 font-sans text-sm leading-6 text-enterprise-muted">
          {subtitle}
        </p>
      ) : null}
    </motion.div>
  )
}

export function MobileHeader({
  navLinks,
  activeSection,
  navOpen,
  dockVisible,
  onToggleNav,
  onCloseNav,
  onAnchorNavigate,
  onOpenContact,
  scrolled,
}: {
  navLinks: ReadonlyArray<{ href: string; label: string }>
  activeSection: string | null
  navOpen: boolean
  dockVisible: boolean
  onToggleNav: () => void
  onCloseNav: () => void
  onAnchorNavigate: (href: string) => void
  onOpenContact: (inquiry?: ContactInquiry) => void
  scrolled: boolean
}) {
  const { t } = useTranslation()
  const { copied, copy } = useCopyDesktopLink()
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 32, restDelta: 0.001 })
  const reduced = prefersReducedMotion()

  const sectionIdx = activeSection
    ? LANDING_SECTIONS.indexOf(activeSection as LandingSectionId)
    : -1
  const matchedNav = activeSection
    ? navLinks.find((item) => item.href === `#${activeSection}`)
    : undefined
  const waypointIndex = sectionIdx >= 0 ? String(sectionIdx + 1).padStart(2, '0') : '01'
  const waypointLabel = matchedNav
    ? matchedNav.label
    : activeSection === 'faq'
      ? String(t('landing.nav.faq'))
      : (navLinks[0]?.label ?? String(t('landing.nav.mechanism')))
  const drawerLinks = [
    ...navLinks,
    ...(navLinks.some((item) => item.href === '#faq') ? [] : [{ href: '#faq', label: String(t('landing.nav.faq')) }]),
  ]

  useEffect(() => {
    if (!navOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseNav()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [navOpen, onCloseNav])

  return (
    <header className={`landing-nav border-b ${scrolled || navOpen ? 'landing-nav--scrolled border-enterprise-border' : 'border-transparent'}`}>
      <div className="mx-auto flex h-14 w-full max-w-[840px] items-center justify-between gap-2 px-4 sm:px-6">
        <PublicLink
          to="/"
          onClick={onCloseNav}
          className="inline-flex min-h-11 min-w-0 items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
        >
          <Logo className="h-7 w-auto" />
        </PublicLink>

        <div className="flex shrink-0 items-center gap-2">
          {dockVisible ? (
            <motion.button
              key={`waypoint-${waypointIndex}`}
              type="button"
              initial={reduced ? false : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
              onClick={onToggleNav}
              className="ldg-m-waypoint inline-flex h-10 max-w-[168px] items-center gap-2 rounded-none px-2.5 font-mono text-xs text-enterprise-text transition-colors duration-fast hover:border-enterprise-indigo/60 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 bg-enterprise-indigo landing-status-pulse" />
              <span className="shrink-0 font-semibold tabular-nums text-enterprise-indigo">{waypointIndex}</span>
              <span className="truncate font-sans text-xs font-medium text-enterprise-text">{waypointLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-enterprise-subtle" aria-hidden="true" />
            </motion.button>
          ) : (
            <motion.button
              key="header-contact"
              type="button"
              initial={reduced ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
              onClick={() => {
                onCloseNav()
                onOpenContact({ track: 'cloudDedicated' })
              }}
              className="inline-flex h-10 items-center justify-center rounded-none bg-enterprise-inverse px-3.5 text-xs font-semibold tracking-wide text-enterprise-on-inverse transition-all duration-fast hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {t('landing.nav.contact')}
            </motion.button>
          )}
          <button
            type="button"
            aria-label={navOpen ? t('landing.nav.closeNav') : t('landing.nav.openNav')}
            aria-expanded={navOpen}
            aria-controls="mobile-nav"
            onClick={onToggleNav}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-none border border-enterprise-border bg-enterprise-surface/85 text-enterprise-muted transition-all duration-fast hover:text-enterprise-text active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            {navOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <motion.div
        aria-hidden="true"
        className="landing-scroll-progress landing-scroll-progress-glow"
        style={{ scaleX }}
      />

      <AnimatePresence initial={false}>
        {navOpen ? (
          <motion.div
            key="mobile-nav-backdrop"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
            onClick={onCloseNav}
            className="fixed inset-x-0 bottom-0 top-14 z-30 bg-black/55 backdrop-blur-[2px]"
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {navOpen ? (
          <motion.nav
            key="mobile-nav-drawer"
            id="mobile-nav"
            aria-label={t('landing.nav.mobileNav')}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
            className="absolute inset-x-0 top-full z-40 h-[calc(100dvh-3.5rem)] overflow-y-auto border-b border-enterprise-border-strong bg-enterprise-bg shadow-hairline"
          >
            <div className="mx-auto flex min-h-full max-w-[840px] flex-col">
              <div className="flex flex-col divide-y divide-enterprise-border/60 px-2 py-1 sm:px-4">
                {drawerLinks.map((l, idx) => {
                  const targetId = l.href.replace(/^#/, '')
                  const isActive = activeSection === targetId
                  return (
                    <motion.a
                      key={l.href}
                      href={l.href}
                      aria-current={isActive ? 'location' : undefined}
                      initial={reduced ? false : { opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2, delay: idx * 0.025, ease: EASE_EDITORIAL }}
                      onClick={() => {
                        onCloseNav()
                        onAnchorNavigate(l.href)
                      }}
                      className={`${navLinkMobile} flex min-h-12 items-center justify-between ${
                        isActive ? 'ldg-m-row-selected' : ''
                      }`}
                    >
                      <span className="flex items-baseline gap-3">
                        <span className={`font-mono text-xs tabular-nums ${isActive ? 'font-semibold text-enterprise-indigo' : 'text-enterprise-indigo/80'}`}>
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className={isActive ? 'font-semibold text-enterprise-text' : 'text-enterprise-text'}>
                          {l.label}
                        </span>
                      </span>
                      <span aria-hidden="true" className={`font-mono text-xs ${isActive ? 'text-enterprise-indigo' : 'text-enterprise-subtle'}`}>
                        →
                      </span>
                    </motion.a>
                  )
                })}
                <PublicLink
                  to="/docs"
                  onClick={onCloseNav}
                  className={`${navLinkMobile} flex min-h-12 items-center justify-between`}
                >
                  <span className="flex items-baseline gap-3">
                    <span className="font-mono text-xs text-enterprise-subtle">↗</span>
                    <span className="text-enterprise-text">{t('landing.nav.docs')}</span>
                  </span>
                  <span aria-hidden="true" className="font-mono text-xs text-enterprise-subtle">→</span>
                </PublicLink>
              </div>

              <div className="mt-auto shrink-0 space-y-3 border-t border-enterprise-border px-4 py-4 sm:px-6">
                <button
                  type="button"
                  onClick={() => void copy()}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-none border border-enterprise-border-strong bg-enterprise-surface text-xs font-medium text-enterprise-text transition-transform duration-fast active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                >
                  {copied ? <Check className="h-4 w-4 text-enterprise-success" aria-hidden="true" /> : <Link2 className="h-4 w-4 text-enterprise-indigo" aria-hidden="true" />}
                  <span>{t(copied ? 'landing.mobile.copiedLink' : 'landing.mobile.copyLink')}</span>
                </button>
                <div className="flex items-center justify-between">
                  <LanguageSwitch sharp />
                  <ThemeToggle sharp />
                </div>
              </div>
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  )
}

export function MobileBottomDock({
  visible,
  activeSection,
  selectedPricing,
  onOpenContact,
  onWatchDemo,
}: {
  visible: boolean
  activeSection: string | null
  selectedPricing: { modelSizeB: number; tier: PublicTier }
  onOpenContact: (inquiry?: ContactInquiry) => void
  onWatchDemo: () => void
}) {
  const { t } = useTranslation()
  const { copied, copy } = useCopyDesktopLink()
  const inPricing = activeSection === 'pricing'

  const onPrimaryClick = () => {
    if (inPricing) {
      onOpenContact({
        modelSizeB: selectedPricing.modelSizeB,
        contextTokens: PUBLIC_TABLE_ASSUMPTION.contextTokens,
        peakConcurrency: PUBLIC_TABLE_ASSUMPTION.peakConcurrency,
        tier: selectedPricing.tier,
        track: 'selfServe',
      })
      return
    }
    onOpenContact({ track: 'cloudDedicated' })
  }

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          initial={{ y: 76, opacity: 0, scale: 0.96 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 76, opacity: 0, scale: 0.96 }}
          transition={SPRING_SNAPPY}
          role="region"
          aria-label={String(t('landing.mobileBar.label'))}
          className="ldg-m-safe-bottom-float fixed inset-x-3 z-30 mx-auto max-w-[460px] print:hidden"
        >
          <AnimatePresence>
            {copied ? (
              <motion.div
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
                className="ldg-m-toast mb-2 flex items-center justify-center gap-2 px-3 py-2 font-mono text-xs text-enterprise-text backdrop-blur-md"
              >
                <Check className="h-3.5 w-3.5 shrink-0 text-enterprise-success" aria-hidden="true" />
                <span>{t('landing.mobile.copiedLink')}</span>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <div className="ldg-m-dock flex items-center gap-1.5 p-1.5 backdrop-blur-md">
            <button
              type="button"
              onClick={onPrimaryClick}
              className="ldg-cta-optical inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-none bg-enterprise-inverse px-3.5 text-sm font-semibold text-enterprise-on-inverse transition-all duration-fast hover:opacity-90 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{t('landing.contactCta')}</span>
              {inPricing ? (
                <span className="shrink-0 font-mono text-[11px] font-medium opacity-75">
                  {`· ≤${selectedPricing.modelSizeB}B ${String(t(`landing.pricing.tier.${selectedPricing.tier}`))}`}
                </span>
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => void copy()}
              aria-label={String(t(copied ? 'landing.mobile.copiedLinkShort' : 'landing.mobile.copyLinkShort'))}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-none bg-enterprise-surface text-enterprise-text transition-all duration-fast hover:bg-enterprise-raised active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {copied ? <Check className="h-4 w-4 text-enterprise-success" aria-hidden="true" /> : <Link2 className="h-4 w-4 text-enterprise-indigo" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={onWatchDemo}
              aria-label={String(t('landing.hero.watchDemo'))}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-none bg-enterprise-surface text-enterprise-text transition-all duration-fast hover:bg-enterprise-raised active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              <Play className="h-4 w-4 fill-current text-enterprise-indigo" aria-hidden="true" />
            </button>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

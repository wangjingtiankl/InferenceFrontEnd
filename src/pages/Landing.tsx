import '../styles/public-redesign.css'
import { lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigationType } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { MotionConfig, motion } from 'motion/react'
import { SPRING_SNAPPY } from './landing/fx/primitives'
import { useAuth } from '@/stores/auth'
import { AUTH_CLOSED, REGISTRATION_CLOSED } from '@/lib/constants'
import { SK } from '@/lib/storageKeys'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { PublicLink } from '@/components/PublicLink'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { Logo } from '@/components/Logo'
import { DemoVideoModal } from '@/components/DemoVideoModal'
import { ContactModal } from '@/components/ContactModal'
import { captureReferralCode } from '@/lib/acquisition'
import { initLandingRum } from '@/lib/rum'
import { announcementsKeys, announcementTitle, announcementBody, announcementPublicActionPath, fetchPublicAnnouncements } from '@/lib/resources/announcements'
import { LANDING_SECTIONS, sectionIndex, type ContactInquiry } from './landing/content'
import { ScrollProgress, SectionRail, useActiveSection, useScrolled } from './landing/chrome'
import {
  consumeLandingScroll, useSignupCta, navLinkDesktop, navLinkDesktopActive,
  navPill, footerLink, beianLink, railInner, sectionInner, statusDot,
} from './landing/shared'
import { HeroSection, HeroCompareSection } from './landing/hero'
import { MechanismSection } from './landing/mechanism'
import { applyLandingMeta } from './landing/meta'
import { DeferredSection } from './landing/DeferredSection'
import { LandingMobile } from './landing/mobile/LandingMobile'
import { useIsMobileViewport } from './landing/mobile/useIsMobileViewport'

const SovereigntySection = lazy(() => import('./landing/sovereignty').then((m) => ({ default: m.SovereigntySection })))
const CompareSection = lazy(() => import('./landing/compare').then((m) => ({ default: m.CompareSection })))
const PricingSection = lazy(() => import('./landing/pricing').then((m) => ({ default: m.PricingSection })))
const DeliverySection = lazy(() => import('./landing/delivery').then((m) => ({ default: m.DeliverySection })))
const FaqSection = lazy(() => import('./landing/faq').then((m) => ({ default: m.FaqSection })))
const ClosingSection = lazy(() => import('./landing/closing').then((m) => ({ default: m.ClosingSection })))

const HASH_TARGETS = new Set(['mechanism', 'sovereignty', 'compare', 'pricing', 'delivery', 'faq', 'closing'])

function readInitialHashTarget(): string | null {
  if (typeof window === 'undefined') return null
  const raw = window.location.hash.replace(/^#/, '')
  return HASH_TARGETS.has(raw) ? raw : null
}

export function Landing() {
  const { t, i18n } = useTranslation()
  const navigationType = useNavigationType()
  const { refresh } = useAuth()
  const { user, onSignupCta } = useSignupCta()
  const isMobile = useIsMobileViewport()
  const inviteOnly = REGISTRATION_CLOSED && !user
  const [demoOpen, setDemoOpen] = useState(false)
  const [contactOpen, setContactOpen] = useState(false)
  const [contactInquiry, setContactInquiry] = useState<ContactInquiry | null>(null)
  const [pastHero, setPastHero] = useState(false)
  const scrolled = useScrolled(16)
  const activeSection = useActiveSection(LANDING_SECTIONS)
  const initialHash = readInitialHashTarget()
  const [forceSections, setForceSections] = useState<boolean>(() => initialHash !== null)
  const pendingHashRef = useRef<string | null>(initialHash)

  const openContact = useCallback((inquiry?: ContactInquiry) => {
    setContactInquiry(inquiry ?? null)
    setContactOpen(true)
  }, [])

  const alignHashTarget = useCallback((targetId?: string) => {
    const id = targetId ?? pendingHashRef.current
    if (!id) return
    const el = document.getElementById(id)
    if (!el) return
    el.scrollIntoView({ behavior: 'auto' })
  }, [])

  const onSectionMounted = useCallback((sectionId: string) => {
    if (!pendingHashRef.current) return
    requestAnimationFrame(() => {
      alignHashTarget()
      if (pendingHashRef.current === sectionId) {
        window.setTimeout(() => {
          alignHashTarget(sectionId)
          if (pendingHashRef.current === sectionId) pendingHashRef.current = null
        }, 120)
      }
    })
  }, [alignHashTarget])

  const onAnchorNavigate = useCallback((href: string) => {
    const id = href.replace(/^#/, '')
    if (!HASH_TARGETS.has(id)) return
    pendingHashRef.current = id
    setForceSections(true)
    requestAnimationFrame(() => alignHashTarget(id))
  }, [alignHashTarget])
  const announcementsQ = useQuery({
    queryKey: announcementsKeys.public,
    queryFn: fetchPublicAnnouncements,
    enabled: !inviteOnly,
    staleTime: 5 * 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  })
  const topAnnouncement = inviteOnly ? null : announcementsQ.data?.[0] ?? null

  const [dismissedAnnouncement, setDismissedAnnouncement] = useState<string | null>(() => {
    try {
      return typeof window !== 'undefined' ? window.sessionStorage.getItem(SK.landingAnnouncementClosed) : null
    } catch {
      return null
    }
  })

  useEffect(() => {
    void refresh()
    captureReferralCode(window.location.search)
    initLandingRum()
  }, [refresh])

  useEffect(() => {
    const onHashChange = () => {
      const target = readInitialHashTarget()
      if (!target) return
      pendingHashRef.current = target
      setForceSections(true)
      requestAnimationFrame(() => alignHashTarget(target))
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [alignHashTarget])

  useEffect(() => {
    if (!pendingHashRef.current) return
    const timer = window.setTimeout(() => {
      alignHashTarget()
      pendingHashRef.current = null
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [forceSections, alignHashTarget])

  useEffect(() => {
    const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
    applyLandingMeta({
      title: String(t('landing.meta.title')),
      description: String(t('landing.meta.description')),
      locale,
    })
  }, [i18n.language, t])

  useEffect(() => {
    const y = consumeLandingScroll()
    if (y === null || navigationType !== 'POP') return
    const frame = requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'instant' }))
    return () => cancelAnimationFrame(frame)
  }, [navigationType])

  useEffect(() => {
    for (const id of LANDING_SECTIONS) {
      const el = document.getElementById(id)
      if (!el) continue
      if (activeSection === id) el.dataset.active = 'true'
      else delete el.dataset.active
    }
  }, [activeSection])

  useEffect(() => {
    const hero = document.getElementById('hero')
    if (!hero || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry) setPastHero(!entry.isIntersecting)
      },
      { threshold: 0.05 },
    )
    observer.observe(hero)
    return () => observer.disconnect()
  }, [isMobile])

  const closeAnnouncement = () => {
    const key = topAnnouncement?.id ?? 'static'
    setDismissedAnnouncement(key)
    try {
      window.sessionStorage.setItem(SK.landingAnnouncementClosed, key)
    } catch {
    }
  }

  const announcementVisible = topAnnouncement
    ? dismissedAnnouncement !== topAnnouncement.id
    : inviteOnly && dismissedAnnouncement !== 'static'

  const railSections = useMemo(
    () =>
      LANDING_SECTIONS.map((id) => ({
        id,
        index: sectionIndex(id),
        label: String(t(`landing.${id}.title`)),
      })),
    [t],
  )

  const NAV_LINKS: ReadonlyArray<{ href: string; label: string }> = [
    { href: '#mechanism', label: t('landing.nav.mechanism') },
    { href: '#sovereignty', label: t('landing.nav.sovereignty') },
    { href: '#compare', label: t('landing.nav.compare') },
    { href: '#pricing', label: t('landing.nav.pricing') },
    { href: '#delivery', label: t('landing.nav.delivery') },
  ]

  const lang = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'

  return (
    <>
    {isMobile ? (
      <LandingMobile
        navLinks={NAV_LINKS}
        activeSection={activeSection}
        announcementVisible={announcementVisible}
        topAnnouncement={topAnnouncement}
        inviteOnly={inviteOnly}
        onCloseAnnouncement={closeAnnouncement}
        onAnchorNavigate={onAnchorNavigate}
        onWatchDemo={() => setDemoOpen(true)}
        onOpenContact={openContact}
        pastHero={pastHero}
      />
    ) : (
    <MotionConfig reducedMotion="user">
    <div className="landing-shell min-h-screen overflow-x-clip bg-enterprise-bg text-enterprise-text antialiased">
      {announcementVisible ? (
        <div className="border-b border-enterprise-border bg-enterprise-raised font-sans text-[13px] leading-5 text-enterprise-muted">
          <div className={`${sectionInner} flex min-h-11 min-w-0 items-center justify-between gap-3 py-2 sm:min-h-11`}>
            <div className="min-w-0 flex-1 truncate sm:whitespace-normal sm:line-clamp-2">
              {topAnnouncement ? (
                <>
                  <span className="mr-2 inline-flex items-center gap-1.5">
                    <span className={statusDot} aria-hidden="true" />
                    <span className="text-enterprise-subtle">[{t(`announcements.kind.${topAnnouncement.kind}`)}]</span>
                    <span className="text-enterprise-text">{announcementTitle(topAnnouncement, i18n.language ?? 'zh')}</span>
                  </span>
                  {announcementBody(topAnnouncement, i18n.language ?? 'zh') ? (
                    <>
                      <span className="hidden mx-2 text-enterprise-subtle sm:inline" aria-hidden="true">·</span>
                      <span className="hidden sm:inline">{announcementBody(topAnnouncement, i18n.language ?? 'zh')}</span>
                    </>
                  ) : null}
                  {announcementPublicActionPath(topAnnouncement) ? (
                    <Link
                      to={announcementPublicActionPath(topAnnouncement)!}
                      className="hidden text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo md:ml-2 md:inline"
                    >
                      {t('announcements.cta')}
                    </Link>
                  ) : null}
                </>
              ) : (
                <>
                  <span className="mr-2 inline-flex items-center gap-1.5">
                    <span className={statusDot} aria-hidden="true" />
                    <span className="text-enterprise-text">{t(inviteOnly ? 'landing.inviteOnly' : 'landing.newUserGift')}</span>
                  </span>
                  <span className="hidden mx-2 text-enterprise-subtle sm:inline" aria-hidden="true">·</span>
                  <span className="hidden sm:inline">{t('landing.coldStart')}</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={closeAnnouncement}
              aria-label={t('landing.closeAnnouncement')}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center text-enterprise-subtle transition-transform duration-fast hover:-translate-y-px hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none sm:h-7 sm:w-7"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      <header className={`landing-nav border-b border-enterprise-border ${scrolled ? 'landing-nav--scrolled' : ''}`}>
        <div className={`${sectionInner} flex h-16 min-w-0 items-center justify-between gap-4`}>
          <div className="flex min-w-0 items-center gap-3">
            <PublicLink to="/" className="flex min-w-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              <span className="flex min-w-0 items-center gap-2.5 text-xs tracking-wide text-enterprise-text">
                <Logo className="h-8 w-auto sm:h-9" />
              </span>
            </PublicLink>
          </div>
          <nav className="flex items-center gap-1.5 sm:gap-2" aria-label={t('landing.nav.mainNav')}>
            <div className="hidden items-center gap-1 lg:flex">
              {NAV_LINKS.map((l) => {
                const targetId = l.href.replace(/^#/, '')
                const isActive = activeSection === targetId
                return (
                  <a
                    key={l.href}
                    href={l.href}
                    onClick={() => onAnchorNavigate(l.href)}
                    aria-current={isActive ? 'location' : undefined}
                    className={isActive ? navLinkDesktopActive : navLinkDesktop}
                  >
                    {l.label}
                    {isActive ? (
                      <motion.span
                        layoutId="landing-nav-underline"
                        transition={SPRING_SNAPPY}
                        aria-hidden="true"
                        className="absolute inset-x-2 -bottom-0.5 h-[2px] bg-enterprise-indigo"
                      />
                    ) : null}
                  </a>
                )
              })}
              <PublicLink to="/docs" className={navLinkDesktop}>{t('landing.nav.docs')}</PublicLink>
              <button type="button" onClick={() => openContact()} className={navLinkDesktop}>{t('landing.nav.contact')}</button>
            </div>
            <span aria-hidden="true" className="mx-1 hidden h-4 w-px bg-enterprise-border lg:inline-block" />
            <LanguageSwitch compact sharp className="hidden sm:inline-flex" />
            <ThemeToggle compact sharp className="hidden sm:inline-flex" />
            {user ? (
              <Link to="/dashboard" className={`${navPill} ml-1`}>{t('landing.nav.console')}</Link>
            ) : AUTH_CLOSED ? null : (
              <>
                <span aria-hidden="true" className="mx-1 hidden h-4 w-px bg-enterprise-border lg:inline-block" />
                <PublicLink to="/login" className={navLinkDesktop}>{t('auth.login')}</PublicLink>
                {!REGISTRATION_CLOSED ? (
                  <PublicLink to="/register" onClick={onSignupCta} className={`${navPill} hidden lg:inline-flex`}>{t('landing.nav.register')}</PublicLink>
                ) : null}
              </>
            )}
          </nav>
        </div>
        <ScrollProgress />
      </header>

      <HeroSection onWatchDemo={() => setDemoOpen(true)} onOpenContact={openContact} onAnchorNavigate={onAnchorNavigate} />
      <HeroCompareSection onAnchorNavigate={onAnchorNavigate} />
      <MechanismSection />
      <DeferredSection id="sovereignty" minHeight={420} forceVisible={forceSections} onRendered={() => onSectionMounted('sovereignty')}>
        <SovereigntySection />
      </DeferredSection>
      <DeferredSection id="compare" minHeight={680} forceVisible={forceSections} onRendered={() => onSectionMounted('compare')}>
        <CompareSection />
      </DeferredSection>
      <DeferredSection id="pricing" minHeight={820} forceVisible={forceSections} onRendered={() => onSectionMounted('pricing')}>
        <PricingSection onOpenContact={openContact} />
      </DeferredSection>
      <DeferredSection id="delivery" minHeight={540} forceVisible={forceSections} onRendered={() => onSectionMounted('delivery')}>
        <DeliverySection onOpenContact={openContact} />
      </DeferredSection>
      <DeferredSection id="faq" minHeight={480} forceVisible={forceSections} onRendered={() => onSectionMounted('faq')}>
        <FaqSection />
      </DeferredSection>
      <DeferredSection id="closing" minHeight={420} forceVisible={forceSections} onRendered={() => onSectionMounted('closing')}>
        <ClosingSection onOpenContact={openContact} />
      </DeferredSection>

      <footer>
        <div className={`${railInner} grid gap-10 py-12 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr]`}>
          <div className="min-w-0">
            <span className="flex items-center gap-2.5 text-xs tracking-wide text-enterprise-text">
              <Logo className="h-9 w-auto" />
            </span>
            <p className="mt-4 max-w-[32ch] font-sans text-sm leading-6 text-enterprise-muted">{t('landing.hero.subtitle')}</p>
            <p className="mt-3 font-sans text-xs leading-5 text-enterprise-subtle">{t('landing.footer.entity')}</p>
          </div>
          {([
            { titleKey: 'colProduct', items: [
              { label: t('landing.nav.mechanism'), href: '#mechanism' },
              { label: t('landing.nav.sovereignty'), href: '#sovereignty' },
              { label: t('landing.nav.compare'), href: '#compare' },
              { label: t('landing.nav.pricing'), href: '#pricing' },
              { label: t('landing.nav.delivery'), href: '#delivery' },
              { label: t('landing.nav.faq'), href: '#faq' },
            ] },
            { titleKey: 'colResources', items: [
              { label: t('landing.nav.docs'), href: '/docs' },
              { label: t('landing.footer.security'), href: '#sovereignty' },
              { label: t('landing.hero.watchDemo'), action: 'demo' as const },
              ...(AUTH_CLOSED || REGISTRATION_CLOSED || user ? [] : [{ label: t('landing.nav.register'), href: '/register' }]),
            ] },
            { titleKey: 'colCompany', items: [
              { label: t('landing.nav.contact'), action: 'contact' as const },
              { label: t('landing.footer.email'), href: `mailto:${String(t('landing.contact.email'))}`, external: true },
            ] },
            { titleKey: 'colLegal', items: [
              { label: t('landing.footer.terms'), href: '/terms' },
              { label: t('landing.footer.privacy'), href: '/privacy' },
            ] },
          ]).map((group) => (
            <nav key={group.titleKey} aria-label={String(t(`landing.footer.${group.titleKey}`))}>
              <h4 className="text-sm font-semibold text-enterprise-text">{t(`landing.footer.${group.titleKey}`)}</h4>
              <ul className="mt-3 flex flex-col gap-2 font-sans text-sm">
                {group.items.map((item) => (
                  <li key={item.label}>
                    {'action' in item && item.action === 'demo' ? (
                      <button type="button" onClick={() => setDemoOpen(true)} className={`text-left ${footerLink}`}>{item.label}</button>
                    ) : 'action' in item && item.action === 'contact' ? (
                      <button type="button" onClick={() => openContact()} className={`text-left ${footerLink}`}>{item.label}</button>
                    ) : 'external' in item && item.external ? (
                      <a href={item.href} target="_blank" rel="noreferrer" className={footerLink}>{item.label}</a>
                    ) : (
                      <PublicLink to={item.href!} onClick={() => onAnchorNavigate(item.href!)} className={footerLink}>{item.label}</PublicLink>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="border-t border-enterprise-border">
          <div className={`${railInner} flex flex-wrap items-center gap-x-4 gap-y-2 py-4 font-sans text-sm text-enterprise-subtle`}>
            <span>{t('landing.footer.copy')}</span>
            <LanguageSwitch compact sharp />
            <div className="flex flex-wrap gap-x-4 gap-y-2 sm:ml-auto">
              <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer" className={beianLink}>{t('landing.footer.icp')}</a>
              <a href="http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=51015602002020" target="_blank" rel="noreferrer" className={beianLink}>{t('landing.footer.gongan')}</a>
            </div>
          </div>
        </div>
      </footer>
      <SectionRail
        sections={railSections}
        navLabel={String(t('landing.nav.sectionRail'))}
        activeId={activeSection}
        onNavigate={onAnchorNavigate}
      />
    </div>
    </MotionConfig>
    )}
      <DemoVideoModal
        open={demoOpen}
        onClose={() => setDemoOpen(false)}
        lang={lang}
      />
      <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} inquiry={contactInquiry} />
    </>
  )
}

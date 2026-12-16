import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigationType } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Menu, MessageCircle, Play, X } from 'lucide-react'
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
import { ScrollProgress, SectionRail, useActiveSection } from './landing/chrome'
import {
  consumeLandingScroll,
  usePrimaryCta,
  useSignupCta,
  navLinkDesktop,
  navLinkDesktopActive,
  navLinkMobile,
  navPill,
  primaryBtn,
  footerLink,
  beianLink,
  statusDot,
} from './landing/shared'
import { HeroSection } from './landing/hero'
import { MechanismSection } from './landing/mechanism'
import { applyLandingMeta } from './landing/meta'
import { DeferredSection } from './landing/DeferredSection'

const SovereigntySection = lazy(() => import('./landing/sovereignty').then((m) => ({ default: m.SovereigntySection })))
const CompareSection = lazy(() => import('./landing/compare').then((m) => ({ default: m.CompareSection })))
const PricingSection = lazy(() => import('./landing/pricing').then((m) => ({ default: m.PricingSection })))
const FaqSection = lazy(() => import('./landing/faq').then((m) => ({ default: m.FaqSection })))
const ClosingSection = lazy(() => import('./landing/closing').then((m) => ({ default: m.ClosingSection })))
const SECTION_FALLBACK = <div aria-hidden="true" className="min-h-[640px]" />

const HASH_TARGETS = new Set(['mechanism', 'sovereignty', 'compare', 'pricing', 'faq', 'closing'])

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
  const primaryCta = usePrimaryCta()
  const inviteOnly = REGISTRATION_CLOSED && !user
  const [demoOpen, setDemoOpen] = useState(false)
  const [contactOpen, setContactOpen] = useState(false)
  const [contactInquiry, setContactInquiry] = useState<ContactInquiry | null>(null)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [pastHero, setPastHero] = useState(false)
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
    }, 350)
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
  }, [])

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
    { href: '#compare', label: t('landing.nav.compare') },
    { href: '#pricing', label: t('landing.nav.pricing') },
    { href: '#faq', label: t('landing.nav.faq') },
  ]

  return (
    <div className="landing-shell min-h-screen overflow-x-clip bg-enterprise-bg text-enterprise-text antialiased">
      <div className="mx-auto max-w-[1200px] border-x border-enterprise-border bg-enterprise-bg">
        {announcementVisible ? (
          <div className="flex min-h-11 min-w-0 items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-raised px-4 py-2 font-mono text-xs leading-5 text-enterprise-muted sm:min-h-14">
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
        ) : null}

        <header className="landing-nav flex h-16 min-w-0 items-center justify-between gap-4 border-b border-enterprise-border px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <PublicLink to="/" className="flex min-w-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              <span className="flex min-w-0 items-center gap-2.5 text-xs tracking-wide text-enterprise-text">
                <Logo className="h-9 w-auto sm:h-10" />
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
                  </a>
                )
              })}
              <PublicLink to="/docs" className={navLinkDesktop}>{t('landing.nav.docs')}</PublicLink>
              <button type="button" onClick={() => openContact()} className={navLinkDesktop}>{t('landing.nav.contact')}</button>
            </div>
            <span aria-hidden="true" className="mx-1 hidden h-4 w-px bg-enterprise-border lg:inline-block" />
            <LanguageSwitch compact className="hidden sm:inline-flex" />
            <ThemeToggle compact className="hidden sm:inline-flex" />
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
            <button
              type="button"
              aria-label={mobileNavOpen ? t('landing.nav.closeNav') : t('landing.nav.openNav')}
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-nav"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-enterprise-border bg-enterprise-bg text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo lg:hidden"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </nav>
          <ScrollProgress />
        </header>
        {mobileNavOpen ? (
          <nav id="mobile-nav" aria-label={t('landing.nav.mobileNav')} className="border-b border-enterprise-border bg-enterprise-bg lg:hidden">
            <div className="flex flex-col py-1">
              {NAV_LINKS.map((l) => (
                <a key={l.href} href={l.href} onClick={() => { setMobileNavOpen(false); onAnchorNavigate(l.href) }} className={navLinkMobile}>{l.label}</a>
              ))}
              <PublicLink to="/docs" onClick={() => setMobileNavOpen(false)} className={navLinkMobile}>{t('landing.nav.docs')}</PublicLink>
              <button type="button" onClick={() => { setMobileNavOpen(false); openContact() }} className={`text-left ${navLinkMobile}`}>{t('landing.nav.contact')}</button>
              {user || AUTH_CLOSED ? null : (
                <PublicLink to="/login" onClick={() => setMobileNavOpen(false)} className={navLinkMobile}>{t('auth.login')}</PublicLink>
              )}
            </div>
            <div className="flex items-center px-4 py-3 border-t border-enterprise-border">
              <LanguageSwitch />
              <ThemeToggle className="ml-2" />
            </div>
          </nav>
        ) : null}

        <HeroSection onWatchDemo={() => setDemoOpen(true)} onOpenContact={() => openContact()} />
        <MechanismSection onWatchDemo={() => setDemoOpen(true)} />
        <DeferredSection id="sovereignty" minHeight={520} forceVisible={forceSections} onRendered={() => alignHashTarget()}>
          <Suspense fallback={SECTION_FALLBACK}>
            <SovereigntySection />
          </Suspense>
        </DeferredSection>
        <DeferredSection id="compare" minHeight={680} forceVisible={forceSections} onRendered={() => alignHashTarget()}>
          <Suspense fallback={SECTION_FALLBACK}>
            <CompareSection />
          </Suspense>
        </DeferredSection>
        <DeferredSection id="pricing" minHeight={980} forceVisible={forceSections} onRendered={() => alignHashTarget()}>
          <Suspense fallback={SECTION_FALLBACK}>
            <PricingSection onOpenContact={openContact} />
          </Suspense>
        </DeferredSection>
        <DeferredSection id="faq" minHeight={480} forceVisible={forceSections} onRendered={() => alignHashTarget()}>
          <Suspense fallback={SECTION_FALLBACK}>
            <FaqSection />
          </Suspense>
        </DeferredSection>
        <DeferredSection id="closing" minHeight={420} forceVisible={forceSections} onRendered={() => alignHashTarget()}>
          <Suspense fallback={SECTION_FALLBACK}>
            <ClosingSection onOpenContact={() => openContact()} />
          </Suspense>
        </DeferredSection>

        <footer className="border-t border-enterprise-border pb-16 lg:pb-0">
          <div className="grid gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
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
                { label: t('landing.nav.faq'), href: '#faq' },
              ] },
              { titleKey: 'colResources', items: [
                { label: t('landing.nav.docs'), href: '/docs' },
                { label: t('landing.nav.faq'), href: '#faq' },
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
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-enterprise-border px-4 py-4 font-sans text-sm text-enterprise-subtle sm:px-6">
            <span>{t('landing.footer.copy')}</span>
            <div className="flex flex-wrap gap-x-4 gap-y-2 sm:ml-auto">
              <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer" className={beianLink}>{t('landing.footer.icp')}</a>
              <a href="http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=51015602002020" target="_blank" rel="noreferrer" className={beianLink}>{t('landing.footer.gongan')}</a>
            </div>
          </div>
        </footer>
      </div>
      <div aria-hidden="true" className="pointer-events-none fixed bottom-2 left-2 z-30 hidden h-3.5 w-3.5 border-b border-l border-enterprise-border-strong lg:block print:hidden" />
      <div aria-hidden="true" className="pointer-events-none fixed bottom-2 right-2 z-30 hidden h-3.5 w-3.5 border-b border-r border-enterprise-border-strong lg:block print:hidden" />
      <SectionRail
        sections={railSections}
        navLabel={String(t('landing.nav.sectionRail'))}
        activeId={activeSection}
        onNavigate={onAnchorNavigate}
      />
      {pastHero && !mobileNavOpen ? (
        <div
          role="region"
          aria-label={String(t('landing.mobileBar.label'))}
          className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t border-enterprise-border bg-enterprise-bg/95 px-4 py-2.5 backdrop-blur lg:hidden print:hidden"
        >
          {!primaryCta.closed ? (
            <PublicLink to={primaryCta.to} onClick={primaryCta.onClick} className={`${primaryBtn} flex-1`}>
              {String(t(primaryCta.labelKey))} <span aria-hidden="true" className="ml-1">→</span>
            </PublicLink>
          ) : (
            <button type="button" onClick={() => openContact()} className={`${primaryBtn} flex-1`}>
              {t('landing.contactCta')} <span aria-hidden="true" className="ml-1">→</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setDemoOpen(true)}
            aria-label={String(t('landing.hero.watchDemo'))}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface text-enterprise-text transition-colors duration-fast hover:border-enterprise-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => openContact()}
            aria-label={String(t('landing.nav.contact'))}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface text-enterprise-text transition-colors duration-fast hover:border-enterprise-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
      <DemoVideoModal
        open={demoOpen}
        onClose={() => setDemoOpen(false)}
        lang={(i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'}
      />
      <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} inquiry={contactInquiry} />
    </div>
  )
}

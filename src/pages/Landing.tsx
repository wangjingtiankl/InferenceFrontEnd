import '../styles/public-redesign.css'
import '../styles/landing-ridge.css'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigationType } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, ArrowRight, ChevronDown, X } from 'lucide-react'
import { MotionConfig } from 'motion/react'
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
import { LANDING_SECTIONS, type ContactInquiry, type LandingSectionId } from './landing/content'
import { useActiveSection, useScrolled } from './landing/chrome'
import { consumeLandingScroll, useSignupCta, navLinkDesktop, navPill, footerLink, beianLink, railInner, sectionInner, statusDot } from './landing/shared'
import { HeroCompare, TestRecords, useTrial } from './landing/HeroCompare'
import { ModelFamilyGrid } from './landing/ModelFamilyGrid'
import { ApiExample, ClosingSection } from './landing/closing'
import { applyLandingMeta } from './landing/meta'
import { LandingMobile } from './landing/mobile/LandingMobile'
import { useIsMobileViewport } from './landing/mobile/useIsMobileViewport'

const MechanismSection = lazy(() => import('./landing/mechanism').then(m => ({ default: m.MechanismSection })))
const SovereigntySection = lazy(() => import('./landing/sovereignty').then((m) => ({ default: m.SovereigntySection })))
const CompareSection = lazy(() => import('./landing/compare').then((m) => ({ default: m.CompareSection })))
const PricingSection = lazy(() => import('./landing/pricing').then((m) => ({ default: m.PricingSection })))
const DeliverySection = lazy(() => import('./landing/delivery').then((m) => ({ default: m.DeliverySection })))
const FaqSection = lazy(() => import('./landing/faq').then((m) => ({ default: m.FaqSection })))
const STORY = ['workflow', 'evaluation', 'guide', 'plan'] as const
const EXTRAS = ['models', 'api', 'lab'] as const
type Topic = LandingSectionId | typeof EXTRAS[number]
const QUESTIONS = [
  { key: 'start', topics: ['models', 'mechanism'] },
  { key: 'verify', topics: ['lab'] },
  { key: 'budget', topics: ['pricing', 'compare'] },
  { key: 'use', topics: ['api', 'sovereignty'] },
  { key: 'help', topics: ['delivery', 'faq'] },
] as const satisfies ReadonlyArray<{ key: string; topics: readonly Topic[] }>
const ALL_SECTIONS = [...STORY, ...LANDING_SECTIONS, ...EXTRAS]
const HASH_TARGETS = new Set<string>([...ALL_SECTIONS, 'examples', 'trial', 'resources', 'closing', 'mechanism-benchmarks'])
const DETAILS = new Set<string>([...LANDING_SECTIONS, ...EXTRAS, 'mechanism-benchmarks'])

function readInitialHashTarget(): string | null {
  if (typeof window === 'undefined') return null
  const raw = window.location.hash.replace(/^#/, '')
  return HASH_TARGETS.has(raw) ? raw : null
}

export function Landing() {
  const { t, i18n } = useTranslation()
  const navigationType = useNavigationType()
  const { search } = useLocation()
  const { refresh } = useAuth()
  const { user, onSignupCta } = useSignupCta()
  const isMobile = useIsMobileViewport()
  const inviteOnly = REGISTRATION_CLOSED && !user
  const [demoOpen, setDemoOpen] = useState(false)
  const [contactOpen, setContactOpen] = useState(false)
  const [contactInquiry, setContactInquiry] = useState<ContactInquiry | null>(null)
  const [pastHero, setPastHero] = useState(false)
  const scrolled = useScrolled(16)
  const [resource, setResource] = useState(() => {
    const id = readInitialHashTarget() ?? ''
    return DETAILS.has(id) ? id : ''
  })
  const expanded = !!resource
  const trial = useTrial()
  const activeSection = useActiveSection(expanded ? ALL_SECTIONS : STORY)
  const pendingHash = useRef(readInitialHashTarget())
  const restoreY = useRef<number | null>(null)
  const questionTopic = useRef('')
  const openContact = useCallback((inquiry?: ContactInquiry) => {
    setContactInquiry(inquiry ?? null)
    setContactOpen(true)
  }, [])
  const alignSection = useCallback(() => {
    if (restoreY.current !== null && (document.getElementById('pricing') || document.getElementById('compare'))) {
      window.scrollTo({ top: restoreY.current, behavior: 'instant' })
      restoreY.current = null
      pendingHash.current = null
    }
    const target = pendingHash.current && document.getElementById(pendingHash.current)
    if (target) {
      const link = target.id === 'resources' && questionTopic.current
        ? target.querySelector<HTMLAnchorElement>(`a[href="#${questionTopic.current}"]`) : null
      if (link) {
        link.closest('details')!.open = true
        link.focus({ preventScroll: true })
        link.scrollIntoView({ block: 'center', behavior: 'instant' })
        questionTopic.current = ''
      } else if (DETAILS.has(target.id)) {
        if (!document.activeElement?.closest('#resource-nav')) {
          document.getElementById('resource-nav')?.focus({ preventScroll: true })
        }
        target.scrollIntoView({ behavior: 'instant' })
      } else {
        target.scrollIntoView({ behavior: 'auto' })
      }
      pendingHash.current = null
    }
  }, [])
  const onAnchorNavigate = useCallback((href: string) => {
    const hash = href.replace(/^#/, '')
    const id = !hash && questionTopic.current ? 'resources' : hash
    if (!DETAILS.has(id) && id !== 'resources') questionTopic.current = ''
    setResource(DETAILS.has(id) ? id : '')
    if (!HASH_TARGETS.has(id)) {
      pendingHash.current = null
      return
    }
    restoreY.current = null
    pendingHash.current = id
    requestAnimationFrame(alignSection)
  }, [alignSection])
  const resourcesMounted = useCallback((node: HTMLDivElement | null) => {
    if (node) requestAnimationFrame(alignSection)
  }, [alignSection])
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
    const onHashChange = () => onAnchorNavigate(window.location.hash)
    window.addEventListener('hashchange', onHashChange)
    const frame = requestAnimationFrame(alignSection)
    return () => {
      window.removeEventListener('hashchange', onHashChange)
      cancelAnimationFrame(frame)
    }
  }, [alignSection, onAnchorNavigate])

  useEffect(() => {
    const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
    applyLandingMeta({
      title: String(t('landing.meta.title')),
      description: String(t('landing.meta.description')),
      locale,
    })
  }, [i18n.language, t])

  useEffect(() => {
    const y = restoreY.current ?? consumeLandingScroll()
    if (y === null || navigationType !== 'POP') return
    restoreY.current = y
    const frame = requestAnimationFrame(() => {
      if (restoreY.current !== null) {
        setResource(window.location.hash === '#compare' ? 'compare' : 'pricing')
        alignSection()
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [navigationType, alignSection])

  useEffect(() => {
    for (const id of ALL_SECTIONS) {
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
    if (!topAnnouncement) return
    const key = topAnnouncement.id
    setDismissedAnnouncement(key)
    try {
      window.sessionStorage.setItem(SK.landingAnnouncementClosed, key)
    } catch {
    }
  }

  const announcementVisible = !!topAnnouncement && dismissedAnnouncement !== topAnnouncement.id
  const navLinks = STORY.map(id => ({ href: `#${id}`, label: t(`landing.ridge.${id}`) }))
  const currentTopic = resource === 'mechanism-benchmarks' ? 'mechanism' : resource
  const topicLabel = (id: Topic) => id === 'models' || id === 'api' || id === 'lab'
    ? t(`landing.ridge.${id}`) : t(`landing.nav.${id}`)
  const resourceNav = expanded && (
    <nav id="resource-nav" tabIndex={-1} aria-label={t('landing.nav.sectionRail')}>
      <div className="ridge-wrap">
        <Link to={{ search, hash: '#resources' }} preventScrollReset onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          questionTopic.current ||= currentTopic
          onAnchorNavigate('#resources')
        }}><ArrowLeft size={17} aria-hidden="true" />{t('landing.questions.back')}</Link>
        <label>
          <select aria-label={t('landing.questions.switch')} value={currentTopic} onChange={event => { window.location.hash = event.target.value }}>
            {QUESTIONS.map(({ key, topics }) => <optgroup key={key} label={t(`landing.questions.${key}.title`)}>
              {topics.map(id => <option key={id} value={id}>{topicLabel(id)}</option>)}
            </optgroup>)}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </label>
      </div>
    </nav>
  )
  const extra = resource === 'models' ? <div id="models" className="py-12"><ModelFamilyGrid /></div> : resource === 'lab' ? <TestRecords /> : null
  const lang = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const story = (
    <>
      <HeroCompare {...trial} mobile={isMobile} onOpenContact={openContact} onWatchDemo={() => setDemoOpen(true)} onAnchorNavigate={onAnchorNavigate} />
      <section id="resources" className="ridge-wrap ridge-section ridge-more" hidden={expanded} aria-labelledby="questions-title">
        <div>
          <h2 id="questions-title">{t('landing.nav.faq')}</h2>
          <button type="button" onClick={() => openContact()}>{t('landing.questions.contact')}<ArrowRight size={16} aria-hidden="true" /></button>
        </div>
        <div>
          {QUESTIONS.map(({ key, topics }, index) => (
            <details key={key} open={index === 0}>
              <summary>{t(`landing.questions.${key}.title`)}<ChevronDown size={20} aria-hidden="true" /></summary>
              <p>{t(`landing.questions.${key}.answer`)}</p>
              <div>{topics.map(id => (
                <a key={id} href={`#${id}`} onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  questionTopic.current = id
                  onAnchorNavigate(`#${id}`)
                }}>{id === 'faq' ? t('landing.questions.more') : topicLabel(id)}<ArrowRight size={15} aria-hidden="true" /></a>
              ))}</div>
            </details>
          ))}
        </div>
      </section>
    </>
  )

  return (
    <>
    {isMobile ? (
      <LandingMobile
        navLinks={[...navLinks, ...QUESTIONS.flatMap(({ topics }) => topics.map(id => ({ href: `#${id}`, label: topicLabel(id) })))]}
        resourceNav={resourceNav}
        story={story}
        extra={extra}
        industry={trial.industry}
        resource={resource}
        resourcesMounted={resourcesMounted}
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
      {announcementVisible && topAnnouncement ? (
        <div className="border-b border-enterprise-border bg-enterprise-raised font-sans text-[13px] leading-5 text-enterprise-muted">
          <div className={`${sectionInner} flex min-h-11 min-w-0 items-center justify-between gap-3 py-2 sm:min-h-11`}>
            <div className="min-w-0 flex-1 truncate sm:whitespace-normal sm:line-clamp-2">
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

      <header className={`landing-nav ridge-header ${scrolled ? 'landing-nav--scrolled' : ''}`}>
        <div>
          <PublicLink to="/"><Logo className="h-8 w-auto" /></PublicLink>
          <nav aria-label={t('landing.nav.mainNav')}>
            {navLinks.map(link => <a key={link.href} href={link.href} aria-current={link.href === `#${activeSection}` ? 'location' : undefined}>{link.label}</a>)}
            <PublicLink to="/docs">{t('landing.nav.docs')}</PublicLink>
            <button type="button" onClick={() => openContact()}>{t('landing.nav.contact')}</button>
          </nav>
          <div className="ridge-tools">
            {inviteOnly && <span className="ridge-status">{t('landing.ridge.inviteOnly')}</span>}
            <LanguageSwitch compact className="border-transparent bg-transparent" />
            <ThemeToggle compact className="border-transparent bg-transparent" />
            {user ? (
              <><PublicLink to="/deployments?new=1" className={navLinkDesktop}>{t('landing.nav.deploy')}</PublicLink><Link to="/dashboard" className={navPill}>{t('landing.nav.console')}</Link></>
            ) : AUTH_CLOSED ? null : (
              <>
                <PublicLink to="/login" className={navLinkDesktop}>{t('auth.login')}</PublicLink>
                {!REGISTRATION_CLOSED && <PublicLink to="/register" onClick={onSignupCta} className={navPill}>{t('landing.nav.register')}</PublicLink>}
              </>
            )}
          </div>
        </div>
      </header>
      <main>
        {story}
        <div id="landing-resources" hidden={!expanded}>
          {resourceNav}
          {expanded && <Suspense fallback={<div role="status" className="ridge-wrap py-8">{t('common.loading')}</div>}>
            <div key={resource} ref={resourcesMounted}>
              {extra}
              {resource === 'api' && <div id="api"><ApiExample industry={trial.industry} /></div>}
              {resource.startsWith('mechanism') && <MechanismSection />}
              {resource === 'sovereignty' && <SovereigntySection />}
              {resource === 'compare' && <CompareSection />}
              {resource === 'pricing' && <PricingSection onOpenContact={openContact} />}
              {resource === 'delivery' && <DeliverySection onOpenContact={openContact} />}
              {resource === 'faq' && <FaqSection />}
            </div>
          </Suspense>}
        </div>
        <ClosingSection onOpenContact={openContact} />
      </main>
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
                    ) : item.href?.startsWith('#') ? (
                      <a href={item.href} onClick={() => onAnchorNavigate(item.href!)} className={footerLink}>{item.label}</a>
                    ) : (
                      <PublicLink to={item.href!} className={footerLink}>{item.label}</PublicLink>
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

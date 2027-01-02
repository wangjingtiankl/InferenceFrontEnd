import '../styles/public-redesign.css'
import '../styles/landing-ridge.css'
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigationType } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { MotionConfig } from 'motion/react'
import { useAuth } from '@/stores/auth'
import { AUTH_CLOSED, REGISTRATION_CLOSED } from '@/lib/constants'
import { SK } from '@/lib/storageKeys'
import { isEnPublicPath, localizedPublicPath, toZhPath } from '@/lib/publicLocale'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { PublicLink } from '@/components/PublicLink'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { Logo } from '@/components/Logo'
import { DemoVideoModal } from '@/components/DemoVideoModal'
import { ContactModal } from '@/components/ContactModal'
import { captureReferralCode } from '@/lib/acquisition'
import { initLandingRum } from '@/lib/rum'
import { announcementsKeys, announcementTitle, announcementBody, announcementPublicActionPath, fetchPublicAnnouncements } from '@/lib/resources/announcements'
import { PAGE_SECTIONS, type ContactInquiry } from './landing/content'
import { useScrolled } from './landing/chrome'
import { consumeLandingScroll, useSignupCta, navLinkDesktop, navPill, beianLink, sectionInner, statusDot } from './landing/shared'
import { HeroCompare, TestRecords, useTrial } from './landing/HeroCompare'
import { TrialPlan } from './landing/TrialPlan'
import { ClosingSection } from './landing/closing'
import { applyLandingMeta } from './landing/meta'
import { MobilePricingPage } from './landing/mobile/LandingMobile'
import { formatJsonCompact } from '@/lib/format'
import { MobileHeader } from './landing/mobile/MobilePrimitives'
import { MobileMechanism } from './landing/mobile/MobileMechanism'
import { MobileDelivery } from './landing/mobile/MobileDelivery'
import { MobileSovereignty } from './landing/mobile/MobileSovereignty'
import { useIsMobileViewport } from './landing/mobile/useIsMobileViewport'

const MechanismSection = lazy(() => import('./landing/mechanism').then(m => ({ default: m.MechanismSection })))
const SovereigntySection = lazy(() => import('./landing/sovereignty').then(m => ({ default: m.SovereigntySection })))
const CompareSection = lazy(() => import('./landing/compare').then(m => ({ default: m.CompareSection })))
const PricingSection = lazy(() => import('./landing/pricing').then(m => ({ default: m.PricingSection })))
const DeliverySection = lazy(() => import('./landing/delivery').then(m => ({ default: m.DeliverySection })))
const FaqSection = lazy(() => import('./landing/faq').then(m => ({ default: m.FaqSection })))

const destinations = new Map<string, string>([
  ...Object.entries(PAGE_SECTIONS).flatMap(([path, sections]) => sections.map(id => [id, path] as const)),
  ['mechanism-benchmarks', '/product'], ['lab', '/research'], ['plan', '/plan'], ['trial', '/solutions'], ['api', '/docs'],
])
const navigation = ['product', 'solutions', 'pricing', 'docs', 'enterprise'] as const

function PricingFaqSchema() {
  const { t } = useTranslation()
  const items = t('landing.faq.items', { returnObjects: true }) as unknown as Array<{ q: string; a: string }>
  const mainEntity = items.map(({ q, a }, i) => ({
    '@type': 'Question', name: q,
    acceptedAnswer: { '@type': 'Answer', text: REGISTRATION_CLOSED && i === items.length - 1 ? t('landing.faq.inviteOnlyAnswer') : a },
  }))
  return <script type="application/ld+json">{formatJsonCompact({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity })}</script>
}

function PagePosition() {
  const { pathname, hash, search, key } = useLocation()
  const action = useNavigationType()
  const previous = useRef<{ pathname: string; hash: string } | null>(null)
  useLayoutEffect(() => {
    const changedPage = previous.current?.pathname !== pathname
    const returnHome = !hash && !search && action !== 'POP' && pathname === localizedPublicPath(pathname, '/')
    if (!changedPage && previous.current?.hash === hash && !returnHome) return
    previous.current = { pathname, hash }
    if (changedPage) {
      const y = consumeLandingScroll()
      if (action === 'POP' && y !== null && document.getElementById('pricing')) {
        window.scrollTo({ top: y, behavior: 'instant' })
        return
      }
    }
    if (hash === '#trial') return
    const target = hash && document.getElementById(hash.slice(1))
    if (target) target.scrollIntoView({ behavior: 'instant' })
    else if ((changedPage || returnHome) && window.scrollY) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, hash, search, key, action])
  return null
}

function Announcement({ mobile }: { mobile: boolean }) {
  const { t, i18n } = useTranslation()
  const { data } = useQuery({
    queryKey: announcementsKeys.public, queryFn: fetchPublicAnnouncements,
    staleTime: 5 * 60_000, retry: 1, refetchOnWindowFocus: false,
  })
  const item = data?.[0]
  const [dismissed, setDismissed] = useState(() => {
    try { return sessionStorage.getItem(SK.landingAnnouncementClosed) } catch { return null }
  })
  if (!item || item.id === dismissed) return null
  const path = announcementPublicActionPath(item)
  const body = announcementBody(item, i18n.language ?? 'zh')
  return <div className="border-b border-enterprise-border bg-enterprise-raised text-xs text-enterprise-muted">
    <div className={`${sectionInner} flex min-h-11 items-center justify-between gap-3 py-2`}>
      <div className="line-clamp-2 min-w-0">
        <span className={`${statusDot} mr-2 inline-block`} />[{t(`announcements.kind.${item.kind}`)}] {announcementTitle(item, i18n.language ?? 'zh')}
        {body && <span> · {body}</span>}
        {path && !(mobile && /^\/(?:en\/)?(?:login|register)(?:[?#]|$)/.test(path)) &&
          <Link className="ml-2 text-enterprise-indigo underline" to={path}>{t('announcements.cta')}</Link>}
      </div>
      <button type="button" className="p-2" aria-label={t('landing.closeAnnouncement')} onClick={() => {
        setDismissed(item.id)
        try { sessionStorage.setItem(SK.landingAnnouncementClosed, item.id) } catch {}
      }}><X size={15} /></button>
    </div>
  </div>
}

export function Landing() {
  const { pathname, search, hash } = useLocation()
  const path = isEnPublicPath(pathname) ? toZhPath(pathname) : pathname
  const home = path === '/'
  const legacy = home && destinations.get(hash.slice(1))
  if (legacy || (home && hash === '#resources')) {
    return <Navigate replace to={{ pathname: localizedPublicPath(pathname, legacy || '/product'), search, hash: legacy ? hash : '' }} />
  }
  return <SitePage key={path} path={path} />
}

function SitePage({ path }: { path: string }) {
  const { t, i18n } = useTranslation()
  const { refresh } = useAuth()
  const { user, onSignupCta } = useSignupCta()
  const mobile = useIsMobileViewport()
  const inviteOnly = REGISTRATION_CLOSED && !user
  const [demo, setDemo] = useState(false)
  const [contact, setContact] = useState<ContactInquiry | null | undefined>()
  const [navOpen, setNavOpen] = useState(false)
  const scrolled = useScrolled(16)
  const trial = useTrial()
  const home = path === '/'
  const name = path.slice(1)
  const lang = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const title = home ? t('landing.meta.title') : t(`landing.site.${name}Title`)
  const description = home ? t('landing.meta.description') : t(`landing.site.${name}Text`)
  const navLinks = [
    { href: '/', label: t('landing.site.home') },
    ...navigation.map(id => ({ href: `/${id}`, label: id === 'docs' ? t('landing.nav.docs') : t(`landing.site.${id}`) })),
  ]
  const openContact = (inquiry?: ContactInquiry) => setContact(inquiry ?? null)
  const actions = { onOpenContact: openContact, onWatchDemo: () => setDemo(true) }

  useEffect(() => {
    void refresh()
    captureReferralCode(window.location.search)
    initLandingRum()
  }, [refresh])
  useEffect(() => {
    applyLandingMeta({ title, description, locale: lang })
  }, [title, description, lang])

  return <MotionConfig reducedMotion="user">
    <div className="landing-shell ridge-site min-h-screen overflow-x-clip antialiased">
      {home && !inviteOnly && <Announcement mobile={mobile} />}
      {mobile ? <MobileHeader inviteOnly={inviteOnly} navLinks={navLinks} currentPath={path} navOpen={navOpen}
        onToggleNav={() => setNavOpen(v => !v)} onCloseNav={() => setNavOpen(false)} onOpenContact={openContact} scrolled={scrolled} /> :
        <header className={`landing-nav ridge-header ${scrolled ? 'landing-nav--scrolled' : ''}`}>
          <div>
            <PublicLink to="/" aria-label="Togence"><Logo className="h-8 w-auto" /></PublicLink>
            <nav aria-label={t('landing.nav.mainNav')}>
              {navLinks.map(link => <PublicLink key={link.href} to={link.href} aria-current={path === link.href ? 'page' : undefined}>{link.label}</PublicLink>)}
            </nav>
            <div className="ridge-tools">
              {inviteOnly && <span className="ridge-status">{t('landing.ridge.inviteOnly')}</span>}
              <LanguageSwitch compact className="border-transparent bg-transparent" />
              <ThemeToggle compact className="border-transparent bg-transparent" />
              {user ? <><Link to="/deployments?new=1" className={navLinkDesktop}>{t('landing.nav.deploy')}</Link><Link to="/dashboard" className={navPill}>{t('landing.nav.console')}</Link></> : <>
                {!AUTH_CLOSED && <PublicLink to="/login" className={navLinkDesktop}>{t('auth.login')}</PublicLink>}
                {AUTH_CLOSED || REGISTRATION_CLOSED ? <button type="button" className={navPill} onClick={() => openContact()}>{t('landing.hero.applyCta')}</button> :
                  <PublicLink to="/register" onClick={onSignupCta} className={navPill}>{t('landing.nav.register')}</PublicLink>}
              </>}
            </div>
          </div>
        </header>}
      <main>
        {!home && <div className="site-intro">
          <div className="ridge-wrap"><h1>{title}</h1><p>{description}</p>
            {path === '/pricing' && <div className="trial-tools">
              <a href="#pricing">{t('landing.nav.pricing')} ↓</a><a href="#compare">{t('landing.nav.compare')} ↓</a><a href="#faq">{t('landing.nav.faq')} ↓</a>
            </div>}
          </div>
        </div>}
        <Suspense fallback={<div role="status" className="ridge-wrap py-8">{t('common.loading')}</div>}>
          {(home || path === '/solutions') && <HeroCompare {...trial} {...actions} mobile={mobile} solutions={!home} />}
          {home && <ClosingSection mobile={mobile} onOpenContact={openContact} />}
          {path === '/product' && (mobile ? <MobileMechanism /> : <MechanismSection />)}
          {path === '/research' && <TestRecords />}
          {path === '/enterprise' && (mobile ? <><MobileDelivery onOpenContact={openContact} /><MobileSovereignty /></> :
            <><DeliverySection onOpenContact={openContact} /><SovereigntySection /></>)}
          {path === '/pricing' && (mobile ? <MobilePricingPage {...actions} /> : <><PricingSection onOpenContact={openContact} /><CompareSection /><FaqSection /></>)}
          {path === '/pricing' && <PricingFaqSchema />}
          {path === '/plan' && <TrialPlan key={trial.industry} industry={trial.industry} onOpenContact={openContact} />}
          <PagePosition />
        </Suspense>
      </main>
      <footer className="site-footer">
        <div className="ridge-wrap">
          <div className="site-links">
            <PublicLink to="/" aria-label="Togence"><Logo className="h-7 w-auto" /></PublicLink>
            <PublicLink to="/research">{t('landing.ridge.lab')}</PublicLink>
            <PublicLink to="/docs">{t('landing.nav.docs')}</PublicLink>
            <PublicLink to="/pricing#faq">{t('landing.nav.faq')}</PublicLink>
            <PublicLink to="/terms">{t('landing.footer.terms')}</PublicLink>
            <PublicLink to="/privacy">{t('landing.footer.privacy')}</PublicLink>
            <button type="button" onClick={() => openContact()}>{t('landing.nav.contact')}</button>
          </div>
          <div className="site-legal">
            <span>{t('landing.footer.copy')}　{t('landing.footer.entity')}</span>
            <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer" className={beianLink}>{t('landing.footer.icp')}</a>
            <a href="http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=51015602002020" target="_blank" rel="noreferrer" className={beianLink}>{t('landing.footer.gongan')}</a>
          </div>
        </div>
      </footer>
    </div>
    <DemoVideoModal open={demo} onClose={() => setDemo(false)} lang={lang} />
    <ContactModal open={contact !== undefined} onClose={() => setContact(undefined)} inquiry={contact}
      planPath={path !== '/plan' && (contact?.intent === 'trial' || contact?.track === 'cloudDedicated') ? `/plan?case=${trial.industry}` : undefined} />
  </MotionConfig>
}

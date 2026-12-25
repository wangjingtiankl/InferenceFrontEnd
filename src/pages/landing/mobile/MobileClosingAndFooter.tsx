import { useTranslation } from 'react-i18next'
import { Check, Link2 } from 'lucide-react'
import { motion } from 'motion/react'
import { ContactOptions } from '@/components/ContactOptions'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { Logo } from '@/components/Logo'
import { PublicLink } from '@/components/PublicLink'
import { prefersReducedMotion } from '@/lib/motion'
import type { ContactInquiry } from '../content'
import { EASE_EDITORIAL } from '../fx/primitives'
import { beianLink, footerLink } from '../shared'
import { MobileHorizonCanvas } from './MobileHorizonCanvas'
import { mobileFrame, mobileWideFrame, useCopyDesktopLink } from './MobilePrimitives'

function splitTrailingPunctuation(text: string): { body: string; mark: string } {
  const match = text.match(/^(.*?)([。.])$/)
  if (!match) return { body: text, mark: '' }
  return { body: match[1] ?? text, mark: match[2] ?? '' }
}

export function MobileClosingAndFooter({
  onWatchDemo,
  onOpenContact,
  onAnchorNavigate,
}: {
  onWatchDemo: () => void
  onOpenContact: (inquiry?: ContactInquiry) => void
  onAnchorNavigate: (href: string) => void
}) {
  const { t } = useTranslation()
  const reduced = prefersReducedMotion()
  const { copied, copy } = useCopyDesktopLink()
  const rawLines = t('landing.closing.lines', { returnObjects: true })
  const lines = Array.isArray(rawLines) ? (rawLines as string[]) : []

  const groups = [
    {
      titleKey: 'colProduct',
      items: [
        { label: t('landing.nav.mechanism'), href: '#mechanism' },
        { label: t('landing.nav.sovereignty'), href: '#sovereignty' },
        { label: t('landing.nav.compare'), href: '#compare' },
        { label: t('landing.nav.pricing'), href: '#pricing' },
        { label: t('landing.nav.delivery'), href: '#delivery' },
        { label: t('landing.nav.faq'), href: '#faq' },
      ],
    },
    {
      titleKey: 'colResources',
      items: [
        { label: t('landing.nav.docs'), href: '/docs' },
        { label: t('landing.footer.security'), href: '#sovereignty' },
        { label: t('landing.hero.watchDemo'), action: 'demo' as const },
      ],
    },
    {
      titleKey: 'colCompany',
      items: [
        { label: t('landing.nav.contact'), action: 'contact' as const },
        { label: t('landing.footer.email'), href: `mailto:${String(t('landing.contact.email'))}`, external: true },
      ],
    },
    {
      titleKey: 'colLegal',
      items: [
        { label: t('landing.footer.terms'), href: '/terms' },
        { label: t('landing.footer.privacy'), href: '/privacy' },
      ],
    },
  ]

  return (
    <>
      <section
        id="closing"
        aria-label={String(t('landing.closing.aria'))}
        className="ldg-m-hero-bg relative isolate border-b border-enterprise-border pb-20 pt-20"
      >
        <MobileHorizonCanvas variant="closing" />
        <div className={`${mobileFrame} relative z-10`}>
          <ul className="space-y-1.5">
            {lines.map((line, i) => {
              const isLast = i === lines.length - 1
              const parts = isLast ? splitTrailingPunctuation(line) : { body: line, mark: '' }
              return (
                <li
                  key={line}
                  className={`overflow-hidden pb-[0.04em] font-serif text-[34px] font-bold leading-[1.1] tracking-[-0.035em] break-words ${
                    i === 0 ? 'text-enterprise-muted' : 'text-enterprise-text'
                  }`}
                >
                  <motion.span
                    className="inline-block"
                    initial={reduced ? false : { y: '100%', opacity: 0 }}
                    whileInView={{ y: '0%', opacity: 1 }}
                    viewport={{ once: true, amount: 0.4 }}
                    transition={{ duration: 0.58, delay: i * 0.08, ease: EASE_EDITORIAL }}
                  >
                    <span>{parts.body}</span>
                    {parts.mark ? (
                      <>
                        <span aria-hidden="true" className="landing-hero-cube" />
                        <span className="sr-only">{parts.mark}</span>
                      </>
                    ) : null}
                  </motion.span>
                </li>
              )
            })}
          </ul>

          <div className="ldg-m-bizcard ldg-m-dossier mt-9 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 border-b border-enterprise-border pb-3">
              <p className="font-sans text-sm font-semibold text-enterprise-text">
                {t('landing.closing.contactTitle')}
              </p>
              <span className="h-1.5 w-1.5 shrink-0 bg-enterprise-success ldg-breathe" aria-hidden="true" />
            </div>
            <p className="mt-3 font-sans text-xs leading-5 text-enterprise-muted">
              {t('landing.closing.contactHint')}
            </p>
            <div className="mt-4">
              <ContactOptions compact sharp />
            </div>
            <button
              type="button"
              onClick={() => void copy()}
              className="mt-5 flex h-11 w-full items-center justify-center gap-2 border border-enterprise-border-strong bg-enterprise-bg/80 text-xs font-medium text-enterprise-text transition-transform duration-fast active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {copied ? <Check className="h-4 w-4 text-enterprise-success" aria-hidden="true" /> : <Link2 className="h-4 w-4 text-enterprise-indigo" aria-hidden="true" />}
              <span>{t(copied ? 'landing.mobile.copiedLink' : 'landing.mobile.copyLink')}</span>
            </button>
          </div>
        </div>
      </section>

      <footer className="ldg-m-footer-pad bg-enterprise-bg">
        <div className={`${mobileWideFrame} py-12`}>
          <Logo className="h-8 w-auto" />
          <p className="mt-3 max-w-[38ch] font-sans text-xs leading-5 text-enterprise-muted">
            {t('landing.hero.subtitle')}
          </p>
          <p className="mt-1.5 font-sans text-xs text-enterprise-subtle">
            {t('landing.footer.entity')}
          </p>

          <div className="mt-9 grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4">
            {groups.map((group) => (
              <nav key={group.titleKey} aria-label={String(t(`landing.footer.${group.titleKey}`))}>
                <h4 className="font-sans text-xs font-semibold text-enterprise-text">
                  {t(`landing.footer.${group.titleKey}`)}
                </h4>
                <ul className="mt-3 flex flex-col gap-2.5 font-sans text-xs">
                  {group.items.map((item) => (
                    <li key={item.label}>
                      {'action' in item && item.action === 'demo' ? (
                        <button type="button" onClick={onWatchDemo} className={`text-left ${footerLink}`}>
                          {item.label}
                        </button>
                      ) : 'action' in item && item.action === 'contact' ? (
                        <button type="button" onClick={() => onOpenContact()} className={`text-left ${footerLink}`}>
                          {item.label}
                        </button>
                      ) : 'external' in item && item.external ? (
                        <a href={item.href} target="_blank" rel="noreferrer" className={footerLink}>
                          {item.label}
                        </a>
                      ) : (
                        <PublicLink to={item.href!} onClick={() => onAnchorNavigate(item.href!)} className={footerLink}>
                          {item.label}
                        </PublicLink>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="border-t border-enterprise-border py-4 font-sans text-xs text-enterprise-subtle">
          <div className={mobileWideFrame}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{t('landing.footer.copy')}</span>
              <LanguageSwitch compact sharp />
            </div>
            <div className="mt-3 flex flex-col gap-1.5 sm:flex-row sm:gap-4">
              <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer" className={beianLink}>
                {t('landing.footer.icp')}
              </a>
              <a href="http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=51015602002020" target="_blank" rel="noreferrer" className={beianLink}>
                {t('landing.footer.gongan')}
              </a>
            </div>
          </div>
        </div>
      </footer>
    </>
  )
}

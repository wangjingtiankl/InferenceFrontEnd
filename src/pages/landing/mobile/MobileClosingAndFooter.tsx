import { useTranslation } from 'react-i18next'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { Logo } from '@/components/Logo'
import { PublicLink } from '@/components/PublicLink'
import type { ContactInquiry } from '../content'
import { ClosingSection } from '../closing'
import { beianLink, footerLink } from '../shared'
import { mobileWideFrame } from './MobilePrimitives'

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
      <ClosingSection mobile onOpenContact={onOpenContact} />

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
                      ) : item.href?.startsWith('#') ? (
                        <a href={item.href} onClick={() => onAnchorNavigate(item.href!)} className={footerLink}>{item.label}</a>
                      ) : (
                        <PublicLink to={item.href!} className={footerLink}>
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

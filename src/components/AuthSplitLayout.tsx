import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { PublicHeader } from './PublicHeader'
import { PublicLink } from './PublicLink'
import { ContactModal } from './ContactModal'
import { HeroLightField } from '@/pages/landing/fx/HeroLightField'

export function AuthSplitLayout({ title, children, help }: {
  title: string
  children: ReactNode
  help?: 'form' | 'registration'
}) {
  const { t } = useTranslation()
  const [contactOpen, setContactOpen] = useState(false)
  return (
    <div className="landing-shell public-tools auth-layout">
      <PublicHeader page="auth" />
      <aside aria-hidden="true">
        <p>{t('landing.hero.title1')}<br /><span>{t('landing.hero.title2')}</span></p>
        <HeroLightField variant="hero" />
      </aside>
      <main>
        <div className="auth-content">
          <h1>{title}</h1>
          {children}
          {help && <button className="auth-help" type="button" onClick={() => setContactOpen(true)}>
            {help === 'registration' ? t('landing.contactCta') : t('auth.needHelp')}
          </button>}
          {help === 'form' && <nav>
            <PublicLink to="/calculator">{t('calculator.eyebrow')}</PublicLink>
            <PublicLink to="/docs">{t('landing.nav.docs')}</PublicLink>
          </nav>}
        </div>
      </main>
      {help && <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} />}
    </div>
  )
}

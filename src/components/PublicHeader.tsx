import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft } from 'lucide-react'
import { PublicLink } from './PublicLink'
import { Logo } from './Logo'
import { LanguageSwitch } from './LanguageSwitch'
import { ThemeToggle } from './ui/theme-toggle'
import { HeroLightField } from '@/pages/landing/fx/HeroLightField'
import '@/styles/public-redesign.css'
import '@/styles/public-tools.css'

export function PublicHeader({ page, onBack, children }: {
  page: 'auth' | 'calculator' | 'docs'
  onBack?: () => void
  children?: ReactNode
}) {
  const { t } = useTranslation()
  const back = <><ChevronLeft size={15} aria-hidden="true" />{t(onBack ? 'landing.site.pricing' : 'docs.nav.home')}</>
  return (
    <header className="public-header">
      <PublicLink to="/" aria-label="Togence"><Logo className="public-logo" /></PublicLink>
      {page !== 'auth' && <nav>
        {onBack ? <button type="button" onClick={onBack}>{back}</button> : <PublicLink to="/">{back}</PublicLink>}
        {page === 'docs' ? <span aria-current="page">{t('landing.nav.docs')}</span> : <PublicLink to="/docs">{t('landing.nav.docs')}</PublicLink>}
        {!onBack && <PublicLink to="/pricing">{t('landing.site.pricing')}</PublicLink>}
        {page === 'calculator' ? <span aria-current="page">{t('calculator.eyebrow')}</span> : <PublicLink to="/calculator">{t('calculator.eyebrow')}</PublicLink>}
      </nav>}
      <div className="public-actions">
        <LanguageSwitch compact className="border-transparent bg-transparent" />
        <ThemeToggle compact className="border-transparent bg-transparent" />
        {children}
      </div>
    </header>
  )
}

export function PublicIntro({ id, title, description, children }: {
  id: string
  title: string
  description: string
  children?: ReactNode
}) {
  return (
    <div className="public-intro">
      <HeroLightField variant="hero" />
      <div className="public-width">
        <h1 id={id}>{title}</h1>
        <p>{description}</p>
        {children}
      </div>
    </div>
  )
}

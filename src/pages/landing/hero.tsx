import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowRight, CirclePlay } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import type { ContactInquiry } from './content'
import { HeroLightField } from './fx/HeroLightField'
import { usePrimaryCta } from './shared'

type ActionProps = { mobile?: boolean; onOpenContact: (inquiry?: ContactInquiry) => void }

export function AccessAction({ mobile, onOpenContact }: ActionProps) {
  const { t } = useTranslation()
  const cta = usePrimaryCta()
  const arrow = <ArrowRight size={18} aria-hidden="true" />
  return mobile || cta.closed ? (
    <button type="button" className="ridge-pill" onClick={() => onOpenContact({ track: 'cloudDedicated' })}>
      {t('landing.hero.applyCta')}{arrow}
    </button>
  ) : (
    <PublicLink to={cta.to} onClick={cta.onClick} className="ridge-pill">{t(cta.labelKey)}{arrow}</PublicLink>
  )
}

export function HeroSection(props: ActionProps) {
  const { t } = useTranslation()
  const source = t('landing.heroCompare.win.source', { returnObjects: true }) as unknown as [string, string][]
  return (
    <section id="hero" className="ridge-hero">
      <HeroLightField variant="hero" />
      <div className="ridge-wrap ridge-stage">
        <div className="ridge-story">
          <small>{t('landing.hero.title1')} {t('landing.hero.title2')}</small>
          <h1><span>{t('studio.teach')}</span> <span>{t('studio.yours')}</span></h1>
          <p><span>{t('landing.ridge.lead')}</span>{' '}<span>{t('landing.ridge.sub')}</span></p>
          <div className="ridge-actions">
            <AccessAction {...props} />
            <a href="#evaluation"><CirclePlay size={22} strokeWidth={1.5} aria-hidden="true" />{t('landing.ridge.demo')}</a>
          </div>
          <nav aria-label={t('landing.ridge.resources')}>
            <a href="#pricing">{t('landing.nav.pricing')} ↗</a>
            <a href="#workflow">{t('landing.ridge.models')} ↗</a>
            <a href="#delivery">{t('landing.nav.delivery')} ↗</a>
          </nav>
        </div>
        <figure className="ridge-proof">
          <figcaption><strong>{t('landing.heroCompare.win.name')}</strong><span>{t('landing.ridge.synthetic')}</span></figcaption>
          <h2>{t('landing.heroCompare.win.question')}</h2>
          <dl>
            {Array.isArray(source) && source.map(([person, message], i) => <div key={i}><dt>{person}</dt><dd>{message.replaceAll('**', '')}</dd></div>)}
          </dl>
          <div><small>{t('landing.heroCompare.baseLabel')}</small><strong>{t('landing.heroCompare.win.base')}</strong></div>
          <div><small>{t('landing.ridge.tuned')}</small><strong>{t('landing.heroCompare.win.tuned')}</strong></div>
          <a href="#evaluation">{t('studio.seeLoss')} ↓</a>
        </figure>
      </div>
      <a className="ridge-down" href="#evaluation" aria-label={t('landing.ridge.evaluation')}><ArrowDown size={19} aria-hidden="true" /></a>
    </section>
  )
}

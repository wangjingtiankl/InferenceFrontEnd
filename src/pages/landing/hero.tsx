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
  const [before, accent, punctuation] = String(t('landing.hero.title2')).split(/(AI [^。.]+)([。.])$/)
  return (
    <section id="hero" className="ridge-hero">
      <HeroLightField variant="hero" />
      <h1>
        <span>{t('landing.hero.title1')}</span>{' '}
        <span>{before}{accent && <em>{accent}<span className="sr-only">{punctuation}</span></em>}</span>
      </h1>
      <p><span>{t('landing.ridge.lead')}</span>{' '}<span>{t('landing.ridge.sub')}</span></p>
      <div className="ridge-actions">
        <AccessAction {...props} />
        <a href="#evaluation"><CirclePlay size={22} strokeWidth={1.5} aria-hidden="true" />{t('landing.ridge.demo')}</a>
      </div>
      <a className="ridge-down" href="#evaluation" aria-label={t('landing.ridge.evaluation')}><ArrowDown size={19} aria-hidden="true" /></a>
    </section>
  )
}

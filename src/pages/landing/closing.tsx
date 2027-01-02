import { useTranslation } from 'react-i18next'
import { AccessAction } from './hero'
import { HeroLightField } from './fx/HeroLightField'
import type { ContactInquiry } from './content'

export function ClosingSection({ mobile, onOpenContact }: { mobile?: boolean; onOpenContact: (inquiry?: ContactInquiry) => void }) {
  const { t } = useTranslation()
  return (
    <section id="closing" className="ridge-closing" aria-label={t('landing.closing.aria')}>
      <HeroLightField variant="closing" />
      <h2>{t('landing.ridge.closing')}</h2>
      <p>{t('landing.ridge.invite')}</p>
      <div className="ridge-actions">
        <AccessAction mobile={mobile} onOpenContact={onOpenContact} />
        <button type="button" onClick={() => onOpenContact()}>{t('landing.nav.contact')}</button>
      </div>
    </section>
  )
}


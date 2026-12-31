import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'
import { HeroLightField } from './fx/HeroLightField'
import { AccessAction } from './hero'
import type { ContactInquiry } from './content'

export function ClosingSection({ mobile, onOpenContact }: { mobile?: boolean; onOpenContact: (inquiry?: ContactInquiry) => void }) {
  const { t } = useTranslation()
  return (
    <section id="closing" className="ridge-closing" aria-label={t('landing.closing.aria')}>
      <HeroLightField variant="closing" />
      <h2>{t('landing.ridge.closing')}</h2>
      <p>{t('landing.ridge.invite')}</p>
      <AccessAction mobile={mobile} onOpenContact={onOpenContact} />
    </section>
  )
}

export function ApiExample() {
  const { t } = useTranslation()
  return (
    <div className="ridge-wrap py-10">
      <h3 className="font-semibold">{t('landing.closing.apiTitle')}</h3>
      <pre className="my-4 overflow-x-auto bg-enterprise-raised p-5 text-sm"><code>{`curl https://togence.com/api/v1/chat/completions \\
  -H "Authorization: Bearer $TOGENCE_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"my-deployment","messages":[{"role":"user","content":"hi"}]}'`}</code></pre>
      <p className="text-sm text-enterprise-muted">{t('landing.closing.apiNote')}{' '}<PublicLink className="underline" to="/docs">{t('landing.nav.docs')}</PublicLink></p>
    </div>
  )
}

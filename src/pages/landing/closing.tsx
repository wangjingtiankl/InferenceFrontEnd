import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'
import { AccessAction } from './hero'
import { HeroLightField } from './fx/HeroLightField'
import type { ContactInquiry } from './content'
import { formatJsonCompact } from '@/lib/format'
import type { Industry } from './trial'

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

export function ApiExample({ industry }: { industry: Industry }) {
  const { t } = useTranslation()
  const content = `${t(`landing.trial.${industry}.policy`)}\n${t(`landing.trial.${industry}.sample`)}`
  const body = formatJsonCompact({ model: 'my-deployment', messages: [{ role: 'user', content }] }).replaceAll("'", "'\\''")
  return (
    <div className="ridge-wrap py-10">
      <h3 className="font-semibold">{t('landing.closing.apiTitle')}</h3>
      <pre className="my-4 overflow-x-auto bg-enterprise-raised p-5 text-sm"><code>{`curl https://togence.com/api/v1/chat/completions \\
  -H "Authorization: Bearer $TOGENCE_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${body}'`}</code></pre>
      <p className="text-sm text-enterprise-muted">{t('landing.closing.apiNote')}{' '}<PublicLink className="underline" to="/docs">{t('landing.nav.docs')}</PublicLink></p>
    </div>
  )
}

import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'
import { ContactOptions } from '@/components/ContactOptions'
import { useHeadReveal } from './chrome'
import { cardCls, sectionShellPapered, primaryBtn, usePrimaryCta } from './shared'

export function ClosingSection({ onOpenContact }: { onOpenContact: () => void }) {
  const { t } = useTranslation()
  const cta = usePrimaryCta()
  const { ref, inView } = useHeadReveal<HTMLUListElement>()
  const lines = t('landing.closing.lines', { returnObjects: true }) as unknown as string[]

  return (
    <section id="closing" aria-label={String(t('landing.closing.aria'))} className={sectionShellPapered}>
      <div className="landing-paper" aria-hidden="true" />
      <div className="grid gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)] lg:items-center">
        <div>
          <ul ref={ref} className={`landing-head-reveal max-w-[720px] ${inView ? 'landing-head-in' : ''}`}>
            {lines.map((line) => (
              <li
                key={line}
                className="font-serif font-bold leading-snug tracking-tight text-enterprise-text text-3xl break-words [word-break:keep-all] sm:text-5xl"
              >
                {line}
              </li>
            ))}
          </ul>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            {!cta.closed ? (
              <PublicLink to={cta.to} onClick={cta.onClick} className={primaryBtn}>
                {String(t(cta.labelKey))} <span aria-hidden="true" className="landing-chev ml-1">→</span>
              </PublicLink>
            ) : (
              <button type="button" onClick={() => onOpenContact()} className={primaryBtn}>
                {t('landing.contactCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
              </button>
            )}
          </div>
        </div>
        <div className={cardCls + ' p-5 sm:p-6'}>
          <p className="font-sans text-sm font-semibold text-enterprise-text">{t('landing.closing.contactTitle')}</p>
          <p className="mt-1 text-sm leading-6 text-enterprise-muted">{t('landing.closing.contactHint')}</p>
          <div className="mt-4 border-t border-enterprise-border pt-4">
            <ContactOptions compact />
          </div>
        </div>
      </div>
    </section>
  )
}

import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'
import { ContactOptions } from '@/components/ContactOptions'
import { useHeadReveal } from './chrome'
import { cardCls, primaryBtn, usePrimaryCta } from './shared'

export function ClosingSection({ onOpenContact }: { onOpenContact: () => void }) {
  const { t } = useTranslation()
  const cta = usePrimaryCta()
  const { ref, inView } = useHeadReveal<HTMLUListElement>()
  const lines = t('landing.closing.lines', { returnObjects: true }) as unknown as string[]

  return (
    <section
      id="closing"
      aria-label={String(t('landing.closing.aria'))}
      className="dark relative isolate scroll-mt-20 border-b border-enterprise-border bg-enterprise-bg py-20 text-enterprise-text sm:py-28"
    >
      <div className="landing-paper" aria-hidden="true" />
      <div className="landing-hero-aura" aria-hidden="true" />
      <div className="grid gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-10">
        <div className="min-w-0 lg:col-span-7">
          <ul ref={ref} className={`landing-head-reveal max-w-[680px] space-y-1.5 ${inView ? 'landing-head-in' : ''}`}>
            {lines.map((line, i) => {
              const tone =
                i === lines.length - 1
                  ? 'text-enterprise-indigo'
                  : i === 0
                    ? 'text-enterprise-muted'
                    : 'text-enterprise-text'
              return (
                <li
                  key={line}
                  className={`font-serif text-3xl font-bold leading-[1.18] tracking-[-0.025em] break-words [word-break:keep-all] sm:text-5xl ${tone}`}
                >
                  {line}
                </li>
              )
            })}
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
        <div className={`${cardCls} border-t-2 border-t-enterprise-indigo p-5 sm:p-6 lg:col-span-5`}>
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

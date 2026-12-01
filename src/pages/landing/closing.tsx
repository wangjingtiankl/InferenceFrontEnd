import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'
import { useHeadReveal } from './chrome'
import { sectionShellPapered, primaryBtn, secondaryBtn, usePrimaryCta } from './shared'

export function ClosingSection({ onOpenContact }: { onOpenContact: () => void }) {
  const { t } = useTranslation()
  const cta = usePrimaryCta()
  const { ref, inView } = useHeadReveal<HTMLUListElement>()
  const lines = t('landing.closing.lines', { returnObjects: true }) as unknown as string[]

  return (
    <section id="closing" aria-label={String(t('landing.closing.aria'))} className={sectionShellPapered}>
      <div className="landing-paper" aria-hidden="true" />
      <div className="px-4 sm:px-6">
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
          <button type="button" onClick={() => onOpenContact()} className={secondaryBtn}>
            {t('landing.closing.cta')}
          </button>
        </div>
      </div>
    </section>
  )
}

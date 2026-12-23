import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'
import { ContactOptions } from '@/components/ContactOptions'
import { useHeadReveal } from './chrome'
import type { ContactInquiry } from './content'
import { cardCls, heroPrimaryBtn, landingFrame, landingSectionAlt, secondaryBtn, usePrimaryCta } from './shared'

function splitTrailingPunctuation(text: string): { body: string; mark: string } {
  const match = text.match(/^(.*?)([。.])$/)
  if (!match) return { body: text, mark: '' }
  return { body: match[1] ?? text, mark: match[2] ?? '' }
}

export function ClosingSection({ onOpenContact }: { onOpenContact: (inquiry?: ContactInquiry) => void }) {
  const { t } = useTranslation()
  const cta = usePrimaryCta()
  const { ref, inView } = useHeadReveal<HTMLUListElement>()
  const rawLines = t('landing.closing.lines', { returnObjects: true })
  const lines = Array.isArray(rawLines) ? (rawLines as string[]) : []

  return (
    <section id="closing" aria-label={String(t('landing.closing.aria'))} className={`relative isolate overflow-hidden ${landingSectionAlt}`}>
      <div className="landing-cinema-glow" aria-hidden="true" />
      <div className={`${landingFrame} z-10`}>
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="min-w-0 lg:col-span-7">
          <ul ref={ref} className={`landing-head-reveal max-w-[680px] space-y-2 ${inView ? 'landing-head-in' : ''}`}>
            {lines.map((line, i) => {
              const isLast = i === lines.length - 1
              const parts = isLast ? splitTrailingPunctuation(line) : { body: line, mark: '' }
              const tone = i === 0 ? 'text-enterprise-muted' : 'text-enterprise-text'
              return (
                <li
                  key={line}
                  className={`font-serif text-3xl font-bold leading-[1.14] tracking-[-0.03em] break-words [word-break:keep-all] sm:text-5xl ${tone}`}
                >
                  <span>{parts.body}</span>
                  {parts.mark ? (
                    <>
                      <span aria-hidden="true" className="landing-hero-cube" />
                      <span className="sr-only">{parts.mark}</span>
                    </>
                  ) : null}
                </li>
              )
            })}
          </ul>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            {!cta.closed ? (
              <>
                <PublicLink to={cta.to} onClick={cta.onClick} className={heroPrimaryBtn}>
                  {String(t(cta.labelKey))} <span aria-hidden="true" className="landing-chev ml-1.5">→</span>
                </PublicLink>
                <button
                  type="button"
                  onClick={() => onOpenContact({ track: 'cloudDedicated' })}
                  className={`${secondaryBtn} h-12 px-6`}
                >
                  {t('landing.closing.enterpriseCta')}
                </button>
              </>
            ) : (
              <button type="button" onClick={() => onOpenContact({ track: 'cloudDedicated' })} className={heroPrimaryBtn}>
                {t('landing.contactCta')} <span aria-hidden="true" className="landing-chev ml-1.5">→</span>
              </button>
            )}
          </div>
        </div>
        <div className={`${cardCls} p-5 sm:p-6 lg:col-span-5`}>
          <p className="font-sans text-sm font-semibold text-enterprise-text">{t('landing.closing.contactTitle')}</p>
          <p className="mt-1 text-sm leading-6 text-enterprise-muted">{t('landing.closing.contactHint')}</p>
          <div className="mt-4 border-t border-enterprise-border pt-4">
            <ContactOptions compact sharp />
          </div>
        </div>
        </div>
      </div>
    </section>
  )
}

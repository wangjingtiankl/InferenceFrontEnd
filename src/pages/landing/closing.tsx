import { useTranslation } from 'react-i18next'
import { motion } from 'motion/react'
import { PublicLink } from '@/components/PublicLink'
import { ContactOptions } from '@/components/ContactOptions'
import { prefersReducedMotion } from '@/lib/motion'
import { useHeadReveal } from './chrome'
import type { ContactInquiry } from './content'
import { HeroLightField } from './fx/HeroLightField'
import { EASE_EDITORIAL, MagneticWrap, SpotlightFrame } from './fx/primitives'
import { cardCls, heroPrimaryBtn, landingFrame, landingSection, secondaryBtn, usePrimaryCta } from './shared'

const API_SNIPPET = `curl https://togence.com/api/v1/chat/completions \\
  -H "Authorization: Bearer sk_..." \\
  -H "Content-Type: application/json" \\
  -d '{"model":"my-deployment","messages":[{"role":"user","content":"hi"}]}'`

function splitTrailingPunctuation(text: string): { body: string; mark: string } {
  const match = text.match(/^(.*?)([。.])$/)
  if (!match) return { body: text, mark: '' }
  return { body: match[1] ?? text, mark: match[2] ?? '' }
}

export function ClosingSection({ onOpenContact }: { onOpenContact: (inquiry?: ContactInquiry) => void }) {
  const { t } = useTranslation()
  const cta = usePrimaryCta()
  const { ref, inView } = useHeadReveal<HTMLUListElement>()
  const instant = typeof IntersectionObserver === 'undefined' || prefersReducedMotion()
  const rawLines = t('landing.closing.lines', { returnObjects: true })
  const lines = Array.isArray(rawLines) ? (rawLines as string[]) : []

  return (
    <section id="closing" aria-label={String(t('landing.closing.aria'))} className={`relative isolate overflow-hidden ${landingSection}`}>
      <HeroLightField variant="closing" />
      <div className={`${landingFrame} z-10`}>
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="min-w-0 lg:col-span-7">
          <ul ref={ref} className="max-w-[680px] space-y-2">
            {lines.map((line, i) => {
              const isLast = i === lines.length - 1
              const parts = isLast ? splitTrailingPunctuation(line) : { body: line, mark: '' }
              const tone = i === 0 ? 'text-enterprise-muted' : 'text-enterprise-text'
              return (
                <li
                  key={line}
                  className={`overflow-hidden pb-[0.06em] font-serif text-3xl font-bold leading-[1.14] tracking-[-0.03em] break-words [word-break:keep-all] sm:text-5xl ${tone}`}
                >
                  <motion.span
                    className="inline-block"
                    initial={instant ? false : { y: '105%', opacity: 0 }}
                    animate={inView ? { y: '0%', opacity: 1 } : { y: '105%', opacity: 0 }}
                    transition={{ duration: 0.68, delay: i * 0.1, ease: EASE_EDITORIAL }}
                  >
                    <span>{parts.body}</span>
                    {parts.mark ? (
                      <>
                        <motion.span
                          aria-hidden="true"
                          className="landing-hero-cube"
                          initial={instant ? false : { scale: 0, rotate: -45 }}
                          animate={inView ? { scale: 1, rotate: 0 } : { scale: 0, rotate: -45 }}
                          transition={{ duration: 0.44, delay: i * 0.1 + 0.34, ease: EASE_EDITORIAL }}
                        />
                        <span className="sr-only">{parts.mark}</span>
                      </>
                    ) : null}
                  </motion.span>
                </li>
              )
            })}
          </ul>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            {!cta.closed ? (
              <>
                <MagneticWrap>
                  <PublicLink to={cta.to} onClick={cta.onClick} className={heroPrimaryBtn}>
                    {String(t(cta.labelKey))} <span aria-hidden="true" className="landing-chev ml-1.5">→</span>
                  </PublicLink>
                </MagneticWrap>
                <button
                  type="button"
                  onClick={() => onOpenContact({ track: 'cloudDedicated' })}
                  className={`${secondaryBtn} h-12 px-6`}
                >
                  {t('landing.closing.enterpriseCta')}
                </button>
              </>
            ) : (
              <MagneticWrap>
                <button type="button" onClick={() => onOpenContact({ track: 'cloudDedicated' })} className={heroPrimaryBtn}>
                  {t('landing.contactCta')} <span aria-hidden="true" className="landing-chev ml-1.5">→</span>
                </button>
              </MagneticWrap>
            )}
          </div>

          <div className="mt-10 max-w-[680px] border border-enterprise-border-strong bg-enterprise-surface">
            <p className="border-b border-enterprise-border px-4 py-2.5 font-mono text-[11px] font-medium tracking-wide text-enterprise-indigo sm:px-5">
              {t('landing.closing.apiTitle')}
            </p>
            <pre className="overflow-x-auto px-4 py-3.5 font-mono text-xs leading-6 text-enterprise-text sm:px-5">
              <code>{API_SNIPPET}</code>
            </pre>
            <p className="border-t border-enterprise-border bg-enterprise-bg px-4 py-2.5 text-xs leading-5 text-enterprise-muted sm:px-5">
              {t('landing.closing.apiNote')}{' '}
              <PublicLink
                to="/docs"
                className="font-medium text-enterprise-indigo underline decoration-enterprise-indigo/50 underline-offset-4 transition-colors hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                {t('landing.nav.docs')} →
              </PublicLink>
            </p>
          </div>
        </div>
        <SpotlightFrame className={`${cardCls} p-5 sm:p-6 lg:col-span-5`}>
          <p className="font-sans text-sm font-semibold text-enterprise-text">{t('landing.closing.contactTitle')}</p>
          <p className="mt-1 text-sm leading-6 text-enterprise-muted">{t('landing.closing.contactHint')}</p>
          <div className="mt-4 border-t border-enterprise-border pt-4">
            <ContactOptions compact sharp />
          </div>
        </SpotlightFrame>
        </div>
      </div>
    </section>
  )
}

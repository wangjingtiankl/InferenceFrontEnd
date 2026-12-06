
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { USE_CASES } from './content'
import { cardCls } from './shared'

export const UC_ROTATE_MS = 9000

export function UseCaseDirectory() {
  const { t } = useTranslation()
  const [active, setActive] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [inView, setInView] = useState(false)
  const [userPaused, setUserPaused] = useState(false)
  const [prefersReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const tablistRef = useRef<HTMLDivElement | null>(null)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    const el = rootRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }
    const io = new IntersectionObserver((entries) => setInView(entries.some((e) => e.isIntersecting)), { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const box = tablistRef.current
    const el = tabRefs.current[active]
    if (!box || !el || box.scrollWidth <= box.clientWidth) return
    const target = el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2
    box.scrollTo({ left: Math.max(target, 0), behavior: prefersReduced ? 'auto' : 'smooth' })
  }, [active, prefersReduced])

  const timerPaused = hovered || focused || !inView || userPaused

  useEffect(() => {
    if (prefersReduced || timerPaused) return
    const id = window.setTimeout(() => setActive((a) => (a + 1) % USE_CASES.length), UC_ROTATE_MS)
    return () => window.clearTimeout(id)
  }, [active, timerPaused, prefersReduced])

  const onTablistKeyDown = (e: React.KeyboardEvent) => {
    const max = USE_CASES.length - 1
    let next: number | null = null
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = active === max ? 0 : active + 1
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = active === 0 ? max : active - 1
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = max
    if (next === null) return
    e.preventDefault()
    setActive(next)
    tabRefs.current[next]?.focus()
  }

  const uc = USE_CASES[active]!

  return (
    <div
      ref={rootRef}
      className="mt-10 lg:grid lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-8"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <div
        ref={tablistRef}
        role="tablist"
        aria-label={String(t('landing.mechanism.useCase.eyebrow'))}
        onKeyDown={onTablistKeyDown}
        className="relative -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-col lg:gap-0 lg:overflow-visible lg:border-t lg:border-enterprise-border lg:px-0 lg:pb-0"
      >
        {USE_CASES.map((item, i) => {
          const selected = i === active
          return (
            <button
              key={item.titleKey}
              ref={(el) => {
                tabRefs.current[i] = el
              }}
              type="button"
              role="tab"
              id={`uc-tab-${i}`}
              aria-selected={selected}
              aria-controls="uc-panel"
              tabIndex={selected ? 0 : -1}
              onClick={(e) => {
                setActive(i)
                if (e.detail > 0) {
                  setUserPaused(true)
                  e.currentTarget.blur()
                }
              }}
              className={
                'group relative shrink-0 whitespace-nowrap rounded-pill border px-3.5 py-2 font-sans text-sm leading-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ' +
                'lg:w-full lg:whitespace-normal lg:rounded-none lg:border-0 lg:border-b lg:py-3.5 lg:pl-5 lg:pr-4 lg:text-left ' +
                (selected
                  ? 'border-enterprise-indigo bg-enterprise-surface text-enterprise-indigo lg:border-enterprise-border lg:bg-transparent lg:text-enterprise-text'
                  : 'border-enterprise-border text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text')
              }
            >
              <span>{t(`landing.mechanism.${item.tagKey}`)}</span>
              <span
                className={`hidden font-serif text-base leading-snug tracking-tight lg:mt-1.5 lg:block ${selected ? 'text-enterprise-text' : 'text-enterprise-muted group-hover:text-enterprise-text'}`}
              >
                {t(`landing.mechanism.${item.titleKey}`)}
              </span>
              {selected && !prefersReduced ? (
                <span
                  key={active}
                  aria-hidden="true"
                  className={`landing-uc-progress absolute bottom-0 left-0 hidden h-0.5 w-full bg-enterprise-indigo lg:block ${timerPaused ? '[animation-play-state:paused]' : ''}`}
                />
              ) : null}
            </button>
          )
        })}
      </div>

      <div
        id="uc-panel"
        role="tabpanel"
        aria-labelledby={`uc-tab-${active}`}
        className={cardCls + ' mt-4 flex min-h-[300px] flex-col overflow-hidden p-6 sm:min-h-[320px] sm:p-8 lg:mt-0'}
      >
        <div key={active} className="landing-fade-in flex flex-1 flex-col">
          <p className="font-sans text-eyebrow uppercase text-enterprise-subtle">{t(`landing.mechanism.${uc.tagKey}`)}</p>
          <h3 className="mt-3 font-serif font-medium text-2xl leading-tight tracking-tight text-enterprise-text sm:text-3xl">{t(`landing.mechanism.${uc.titleKey}`)}</h3>
          <p className="mt-4 max-w-[60ch] text-sm leading-6 text-enterprise-muted sm:text-base sm:leading-7">{t(`landing.mechanism.${uc.descKey}`)}</p>
          {active === 0 ? (
            <div className="mt-5 border border-enterprise-border bg-enterprise-surface p-4">
              <p className="font-sans text-xs font-semibold uppercase tracking-wide text-enterprise-indigo">{t('landing.mechanism.useCase.demoLabel')}</p>
              <p className="mt-2 text-sm leading-6 text-enterprise-text">{t('landing.mechanism.uc5CaseMetrics')}</p>
              <p className="mt-2 text-xs leading-5 text-enterprise-subtle">{t('landing.mechanism.useCase.demoNote')}</p>
            </div>
          ) : null}
          <div className="mt-5 overflow-hidden rounded-control border border-enterprise-border bg-enterprise-bg">
            <div className="border-b border-enterprise-border px-4 py-2.5">
              <p className="font-sans text-eyebrow uppercase text-enterprise-subtle">{t('landing.mechanism.useCase.ioIn')}</p>
              <p className="mt-1 text-sm leading-6 text-enterprise-muted">{t(`landing.mechanism.${uc.inKey}`)}</p>
            </div>
            {active === 0 ? (
              <div className="border-b border-enterprise-border px-4 py-2.5">
                <p className="font-sans text-eyebrow uppercase text-enterprise-subtle">{t('landing.mechanism.useCase.baseOut')}</p>
                <p className="mt-1 text-sm leading-6 text-enterprise-muted">{t('landing.mechanism.uc5BaseOut')}</p>
              </div>
            ) : null}
            <div className="px-4 py-2.5">
              <p className="font-sans text-eyebrow uppercase text-enterprise-subtle">{t('landing.mechanism.useCase.ioOut')}</p>
              <p className="mt-1 text-sm leading-6 text-enterprise-text">{t(`landing.mechanism.${uc.outKey}`)}</p>
            </div>
          </div>
          <p className="mt-auto border-t border-enterprise-border pt-3 font-sans text-sm text-enterprise-indigo">{t(`landing.mechanism.${uc.footKey}`)}</p>
        </div>
      </div>
    </div>
  )
}


import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'

type SampleKey = 'win' | 'loss' | 'tie'

const SAMPLES: ReadonlyArray<{ key: SampleKey; tabKey: string; verdictKey: string }> = [
  { key: 'win', tabKey: 'winTab', verdictKey: 'verdictWin' },
  { key: 'loss', tabKey: 'lossTab', verdictKey: 'verdictLoss' },
  { key: 'tie', tabKey: 'tieTab', verdictKey: 'verdictTie' },
]

function MarkedText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith('**') && part.endsWith('**') ? (
          <mark
            key={i}
            className="bg-enterprise-indigo/10 px-0.5 text-enterprise-text underline decoration-enterprise-indigo decoration-2 underline-offset-2 dark:bg-enterprise-indigo/20"
          >
            {part.slice(2, -2)}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  )
}

export function HeroCompare({ onAnchorNavigate }: { onAnchorNavigate?: (href: string) => void }) {
  const { t } = useTranslation()
  const [active, setActive] = useState<SampleKey>('win')
  const sample = SAMPLES.find((s) => s.key === active) ?? SAMPLES[0]!

  return (
    <div className="hero-compare w-full border border-enterprise-border-strong bg-enterprise-surface/90 text-left shadow-none backdrop-blur-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border px-4 py-3 sm:px-5">
        <p className="font-mono text-[11px] font-medium tracking-wide text-enterprise-indigo">
          {t('landing.heroCompare.eyebrow')}
        </p>
        <span className="border border-enterprise-border-strong bg-enterprise-bg px-2 py-0.5 font-sans text-[11px] font-semibold tracking-wide text-enterprise-text">
          {t('landing.heroCompare.badge')}
        </span>
      </div>

      <div className="px-4 pt-4 sm:px-5">
        <h2 className="font-sans text-base font-semibold leading-snug tracking-tight text-enterprise-text sm:text-lg">
          {t('landing.heroCompare.title')}
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-enterprise-muted">{t('landing.heroCompare.intro')}</p>

        <div
          role="group"
          aria-label={String(t('landing.heroCompare.groupLabel'))}
          className="mt-4 flex flex-wrap gap-1.5"
        >
          {SAMPLES.map((s) => {
            const selected = s.key === active
            return (
              <button
                key={s.key}
                type="button"
                aria-pressed={selected}
                onClick={() => setActive(s.key)}
                className={cn(
                  'inline-flex min-h-[36px] items-center justify-center border px-3.5 py-1.5 font-sans text-xs transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none sm:min-h-0',
                  selected
                    ? 'border-enterprise-indigo bg-enterprise-indigo font-semibold text-white dark:text-white'
                    : 'border-enterprise-border bg-enterprise-bg font-medium text-enterprise-muted hover:border-enterprise-text hover:text-enterprise-text',
                )}
              >
                {t(`landing.heroCompare.${s.tabKey}`)}
              </button>
            )
          })}
        </div>
      </div>

      <div aria-live="polite" className="px-4 pb-4 pt-4 sm:px-5 sm:pb-5">
        <p className="text-sm font-medium leading-6 text-enterprise-text">
          {t(`landing.heroCompare.${sample.key}Q`)}
        </p>
        <p className="mt-1 text-xs leading-5 text-enterprise-subtle">
          {t('landing.heroCompare.sourceLabel')}：{t(`landing.heroCompare.${sample.key}Source`)}
        </p>

        <div className="mt-3 grid gap-px border border-enterprise-border bg-enterprise-border sm:grid-cols-2">
          <div className="bg-enterprise-bg px-4 py-3.5">
            <p className="font-mono text-[11px] font-medium tracking-wide text-enterprise-subtle">
              {t('landing.heroCompare.baseLabel')}
            </p>
            <p className="mt-2 text-[15px] leading-7 text-enterprise-muted">
              {t(`landing.heroCompare.${sample.key}Base`)}
            </p>
          </div>
          <div className="bg-enterprise-surface px-4 py-3.5">
            <p className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-medium tracking-wide text-enterprise-indigo">
              {t('landing.heroCompare.tunedLabel')}
              <span
                className={cn(
                  'border px-1.5 py-px font-sans text-[11px] font-semibold',
                  sample.key === 'win' &&
                    'border-enterprise-success/60 text-enterprise-success',
                  sample.key === 'loss' &&
                    'border-enterprise-danger/60 text-enterprise-danger-strong',
                  sample.key === 'tie' &&
                    'border-enterprise-border-strong text-enterprise-muted',
                )}
              >
                {t(`landing.heroCompare.${sample.verdictKey}`)}
              </span>
            </p>
            <p className="mt-2 text-[15px] leading-7 text-enterprise-text">
              <MarkedText text={String(t(`landing.heroCompare.${sample.key}Tuned`))} />
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-enterprise-border bg-enterprise-bg px-4 py-3 sm:px-5">
        <p className="max-w-[52ch] text-xs leading-5 text-enterprise-subtle">{t('landing.heroCompare.note')}</p>
        <div className="flex flex-wrap items-center gap-4">
          <a
            href="#mechanism"
            onClick={() => onAnchorNavigate?.('#mechanism')}
            className="text-xs font-medium text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 transition-colors hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            {t('landing.heroCompare.ctaSteps')}
          </a>
          <a
            href="#pricing"
            onClick={() => onAnchorNavigate?.('#pricing')}
            className="text-xs font-semibold text-enterprise-indigo underline decoration-enterprise-indigo/50 underline-offset-4 transition-colors hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            {t('landing.heroCompare.ctaDeploy')} →
          </a>
        </div>
      </div>
    </div>
  )
}

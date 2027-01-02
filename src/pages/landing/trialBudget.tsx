import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Input, Label } from '@/components/ui/input'
import { formatCnyWhole, formatPrice } from '@/lib/format'
import { publicTableStartingRow } from '@/lib/publicRateCard'
import type { ContactInquiry } from './content'
import { eyebrowLabel, primaryBtn } from './shared'

type Mode = 'paired' | 'single'
type Amount = { state: 'empty' } | { state: 'invalid' } | { state: 'ok'; cents: number }

function parseAmount(text: string): Amount {
  const trimmed = text.trim()
  if (!trimmed) return { state: 'empty' }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return { state: 'invalid' }
  const cents = Math.round(Number(trimmed) * 100)
  if (!Number.isFinite(cents) || cents > 1_000_000_000) return { state: 'invalid' }
  return { state: 'ok', cents }
}

const inputCls = 'mt-1 rounded-none'

export function TrialBudget({ onOpenContact, className = '' }: { onOpenContact: (inquiry: ContactInquiry) => void; className?: string }) {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const [mode, setMode] = useState<Mode>('paired')
  const [trainText, setTrainText] = useState('')
  const [evalText, setEvalText] = useState('')
  const train = parseAmount(trainText)
  const evalAmount = parseAmount(evalText)
  const versions = mode === 'paired' ? 2 : 1
  const complete = train.state === 'ok' && evalAmount.state === 'ok'
  const totalCents = complete ? train.cents + evalAmount.cents * versions : null
  const money = (cents: number) => formatPrice(cents / 100, { locale })
  const amountText = (amount: Amount) => amount.state === 'ok' ? money(amount.cents) : String(t('landing.pricing.trialBudget.placeholder'))
  const dayPriceCents = publicTableStartingRow()?.prices.find(price => price.tier === 'day')?.cents
  const budgetSummary = [
    `${String(t('landing.pricing.trialBudget.title'))}`,
    `${String(t('landing.pricing.trialBudget.trainLine'))}：${amountText(train)}`,
    `${String(t(mode === 'paired' ? 'landing.pricing.trialBudget.evalLinePaired' : 'landing.pricing.trialBudget.evalLineSingle'))}：${String(t('landing.pricing.trialBudget.evalTimes', { price: amountText(evalAmount), count: versions }))}`,
    `${String(t('landing.pricing.trialBudget.total'))}：${totalCents === null ? String(t('landing.pricing.trialBudget.incomplete')) : money(totalCents)}`,
  ].join('\n')

  const modes: Array<{ id: Mode; labelKey: string; noteKey: string }> = [
    { id: 'paired', labelKey: 'landing.pricing.trialBudget.modePaired', noteKey: 'landing.pricing.trialBudget.modePairedNote' },
    { id: 'single', labelKey: 'landing.pricing.trialBudget.modeSingle', noteKey: 'landing.pricing.trialBudget.modeSingleNote' },
  ]

  return (
    <section aria-labelledby="trial-budget-title" className={`border border-enterprise-border bg-enterprise-surface ${className}`}>
      <div className="border-b border-enterprise-border bg-enterprise-bg px-5 py-3.5 sm:px-6">
        <p className={eyebrowLabel}>{t('landing.pricing.trialBudget.eyebrow')}</p>
        <h3 id="trial-budget-title" className="mt-1.5 font-sans text-base font-semibold text-enterprise-text">{t('landing.pricing.trialBudget.title')}</h3>
      </div>
      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-2">
        <div>
          <h4 className="font-sans text-sm font-semibold text-enterprise-text">{t('landing.pricing.trialBudget.dataTitle')}</h4>
          <p className="mt-2 text-sm leading-6 text-enterprise-muted">{t('landing.trial.dataText')}</p>
          <p className="mt-2 text-sm leading-6 text-enterprise-muted">{t('landing.trial.evalText')}</p>
          <h4 className="mt-5 font-sans text-sm font-semibold text-enterprise-text">{t('landing.pricing.trialBudget.budgetTitle')}</h4>
          <p className="mt-1.5 font-sans text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.trialBudget.budgetHint')}</p>
          <p className="mt-4 font-sans text-xs font-medium text-enterprise-subtle">{t('landing.pricing.trialBudget.modeLabel')}</p>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5" role="group" aria-label={String(t('landing.pricing.trialBudget.modeLabel'))}>
            {modes.map(option => {
              const active = mode === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMode(option.id)}
                  className={`min-h-[44px] border px-2.5 py-2 text-left font-sans text-xs font-medium transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:min-h-0 ${active ? 'border-enterprise-indigo bg-enterprise-indigo/10 text-enterprise-indigo' : 'border-enterprise-border bg-enterprise-bg text-enterprise-muted hover:text-enterprise-text'}`}
                >
                  {t(option.labelKey)}
                </button>
              )
            })}
          </div>
          <p aria-live="polite" className="mt-2 font-sans text-xs leading-5 text-enterprise-subtle">
            {t(mode === 'paired' ? 'landing.pricing.trialBudget.modePairedNote' : 'landing.pricing.trialBudget.modeSingleNote')}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="trial-budget-training">{t('landing.pricing.trialBudget.trainingLabel')}</Label>
              <Input
                id="trial-budget-training"
                inputMode="decimal"
                value={trainText}
                onChange={event => setTrainText(event.target.value)}
                aria-invalid={train.state === 'invalid'}
                aria-describedby={train.state === 'invalid' ? 'trial-budget-training-error' : undefined}
                className={inputCls}
              />
              {train.state === 'invalid' && <p id="trial-budget-training-error" role="alert" className="mt-1.5 font-sans text-xs leading-5 text-enterprise-error">{t('landing.pricing.trialBudget.invalid')}</p>}
            </div>
            <div>
              <Label htmlFor="trial-budget-eval">{t('landing.pricing.trialBudget.evalLabel')}</Label>
              <Input
                id="trial-budget-eval"
                inputMode="decimal"
                value={evalText}
                onChange={event => setEvalText(event.target.value)}
                aria-invalid={evalAmount.state === 'invalid'}
                aria-describedby={evalAmount.state === 'invalid' ? 'trial-budget-eval-error' : undefined}
                className={inputCls}
              />
              {evalAmount.state === 'invalid' && <p id="trial-budget-eval-error" role="alert" className="mt-1.5 font-sans text-xs leading-5 text-enterprise-error">{t('landing.pricing.trialBudget.invalid')}</p>}
            </div>
          </div>
        </div>
        <div>
          <dl className="divide-y divide-enterprise-border border border-enterprise-border bg-enterprise-bg/60">
            <div className="flex items-baseline justify-between gap-3 px-4 py-3">
              <dt className="font-sans text-sm text-enterprise-muted">{t('landing.pricing.trialBudget.trainLine')}</dt>
              <dd className="font-mono text-base font-semibold tabular-nums text-enterprise-text">{amountText(train)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 px-4 py-3">
              <dt className="font-sans text-sm text-enterprise-muted">{t(mode === 'paired' ? 'landing.pricing.trialBudget.evalLinePaired' : 'landing.pricing.trialBudget.evalLineSingle')}</dt>
              <dd className="text-right font-mono text-base font-semibold tabular-nums text-enterprise-text">
                {evalAmount.state === 'ok'
                  ? t('landing.pricing.trialBudget.evalTimes', { price: money(evalAmount.cents), count: versions })
                  : amountText(evalAmount)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 px-4 py-3.5">
              <dt className="font-sans text-sm font-semibold text-enterprise-text">{t('landing.pricing.trialBudget.total')}</dt>
              <dd id="trial-budget-total" aria-live="polite" className={`text-right font-mono font-semibold tabular-nums ${totalCents === null ? 'font-sans text-xs font-medium text-enterprise-subtle' : 'text-2xl text-enterprise-indigo'}`}>
                {totalCents === null ? t('landing.pricing.trialBudget.incomplete') : money(totalCents)}
              </dd>
            </div>
          </dl>
          <h4 className="mt-5 font-sans text-sm font-semibold text-enterprise-text">{t('landing.pricing.trialBudget.caliberTitle')}</h4>
          <ul className="mt-2 space-y-1.5 font-sans text-xs leading-5 text-enterprise-muted">
            <li>{t('landing.pricing.trialBudget.caliberTrain')}</li>
            <li>{t('landing.pricing.trialBudget.caliberEval')}</li>
            <li>{t('landing.pricing.trialBudget.caliberHosting')}</li>
          </ul>
          <div className="mt-5 border-t border-enterprise-border pt-4">
            <h4 className="font-sans text-sm font-semibold text-enterprise-text">{t('landing.pricing.trialBudget.hostingTitle')}</h4>
            <p className="mt-1.5 font-sans text-xs leading-5 text-enterprise-muted">
              {dayPriceCents === undefined
                ? t('landing.pricing.trialBudget.hostingTextNoPrice')
                : t('landing.pricing.trialBudget.hostingText', { dayPrice: formatCnyWhole(dayPriceCents / 100, { locale }) })}
            </p>
            <a href="#cloud-pricing" className="mt-2 inline-flex min-h-[44px] items-center font-sans text-xs font-medium text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:min-h-0">
              {t('landing.pricing.trialBudget.hostingCta')} →
            </a>
          </div>
          <button type="button" onClick={() => onOpenContact({ task: budgetSummary })} className={`${primaryBtn} mt-4 w-full`}>
            {t('landing.pricing.trialBudget.trialCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
          </button>
          <p className="mt-2 font-sans text-xs leading-5 text-enterprise-subtle">{t('landing.trial.send')}</p>
        </div>
      </div>
    </section>
  )
}

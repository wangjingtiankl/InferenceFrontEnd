import '../styles/public-redesign.css'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronDown, ChevronLeft } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { PublicLink } from '@/components/PublicLink'
import { ContactModal } from '@/components/ContactModal'
import { useAuth } from '@/stores/auth'
import { AUTH_CLOSED, REGISTRATION_CLOSED } from '@/lib/constants'
import { markAcquisitionEntry } from '@/lib/acquisition'
import { reportFunnelStep } from '@/lib/report'
import { Input, Label, Select } from '@/components/ui/input'
import { formatCount, formatCnyWhole } from '@/lib/format'
import {
  PUBLIC_CONCURRENCY_LADDER,
  PUBLIC_CONTEXT_LADDER,
  PUBLIC_SIZE_LADDER,
  PUBLIC_TIER_ORDER,
  type PublicTier,
} from '@/lib/publicRateCard'
import {
  CALC_ASSUMPTIONS,
  estimateMigration,
  monthlyComparison,
  STACK_OPTIONS,
  type CalculatorInput,
  type StackOption,
} from '@/lib/tcoCalculator'
import { SectionHeader } from './landing/chrome'
import { type CalculatorEntryState, primaryBtn, sectionShellPapered, eyebrowLabel, footerLink, beianLink, navPill, navLinkDesktop } from './landing/shared'
import { cn } from '@/lib/utils'

export function Calculator() {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const { user, refresh } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    void refresh()
    reportFunnelStep('calculator_view')
  }, [refresh])

  useEffect(() => {
    document.title = `${String(t('calculator.title'))} · Togence`
  }, [t])

  const entryState = location.state as CalculatorEntryState | null | undefined
  const entryWorkload = entryState?.from === 'landing' ? entryState.workload : undefined
  const [stack, setStack] = useState<StackOption>('cloud-self')
  const [modelSizeB, setModelSizeB] = useState<number>(() =>
    entryWorkload && (PUBLIC_SIZE_LADDER as readonly number[]).includes(entryWorkload.modelSizeB) ? entryWorkload.modelSizeB : 13,
  )
  const [contextTokens, setContextTokens] = useState<number>(() =>
    entryWorkload && (PUBLIC_CONTEXT_LADDER as readonly number[]).includes(entryWorkload.contextTokens) ? entryWorkload.contextTokens : 8192,
  )
  const [peakConcurrency, setPeakConcurrency] = useState<number>(() =>
    entryWorkload && (PUBLIC_CONCURRENCY_LADDER as readonly number[]).includes(entryWorkload.peakConcurrency) ? entryWorkload.peakConcurrency : 8,
  )
  const [tier, setTier] = useState<PublicTier>(() =>
    entryState?.from === 'landing' && entryState.tier && PUBLIC_TIER_ORDER.includes(entryState.tier) ? entryState.tier : 'month',
  )
  const [machineCostRaw, setMachineCostRaw] = useState('')
  const [contactOpen, setContactOpen] = useState(false)

  const input: CalculatorInput = {
    stack,
    workload: { modelSizeB, contextTokens, peakConcurrency },
    selfHost: { machineMonthlyCny: machineCostRaw.trim() === '' ? null : Number(machineCostRaw) },
    tier,
  }

  const { selfHost, packageCents: monthlyCents, tierCents, tierPrices, ratio } = monthlyComparison(input)
  const migration = estimateMigration(stack)

  const onSignupCta = () => {
    if (!user) markAcquisitionEntry('landing', 'calculator')
  }

  const yuan = (cny: number) => formatCnyWhole(cny, { locale })
  const days = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

  const a = CALC_ASSUMPTIONS
  const num = (n: number) => formatCount(n, locale)
  const shDetail: Record<string, string> = {
    machine: t('calculator.shDetail.machine'),
    labor: t('calculator.shDetail.labor', { fte: a.opsFte, salary: num(a.loadedEngineerMonthlyCny) }),
    idle: t('calculator.shDetail.idle', { pct: Math.round(a.idleShareOfMachineCost * 100) }),
    driver: t('calculator.shDetail.driver', { days: a.driverMaintenanceManDays, rate: num(a.manDayCny) }),
    incident: t('calculator.shDetail.incident', { days: a.incidentManDays, rate: num(a.manDayCny) }),
    coldStart: t('calculator.shDetail.coldStart', { starts: a.coldStartsPerDay, minutes: a.coldStartMinutes }),
  }

  const selfHostDisplayTotal =
    selfHost.cashTotalCny === null
      ? null
      : selfHost.lines.reduce((sum, line) => (line.derived || line.cny === null ? sum : sum + Math.round(line.cny)), 0)
  const ourDisplayPrice = monthlyCents != null ? Math.round(monthlyCents / 100) : 0
  const differenceCny = selfHostDisplayTotal === null ? null : selfHostDisplayTotal - ourDisplayPrice
  const breakdownLines = [
    ...selfHost.lines.filter((l) => l.key === 'machine'),
    ...selfHost.lines.filter((l) => l.key === 'idle'),
    ...selfHost.lines.filter((l) => l.key !== 'machine' && l.key !== 'idle'),
  ]

  const cameFromLanding = (location.state as { from?: string } | null)?.from === 'landing'
  const backCls =
    'inline-flex items-center gap-1 font-mono text-xs tracking-wide text-enterprise-subtle hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'
  const backInner = (
    <>
      <ChevronLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {t('calculator.backToLanding')}
    </>
  )

  return (
    <div className="landing-shell min-h-screen overflow-x-clip bg-enterprise-bg text-enterprise-text antialiased">
      <div className="mx-auto max-w-[1200px] border-x border-enterprise-border">
        <header className="flex h-16 min-w-0 items-center justify-between gap-4 border-b border-enterprise-border px-4 sm:px-6">
          <PublicLink to="/" aria-label="Togence" className="flex min-w-0 items-center gap-2.5 text-xs tracking-wide text-enterprise-text hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
            <Logo className="h-9 w-auto sm:h-10" />
          </PublicLink>
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              className="inline-flex h-9 items-center rounded-none border border-enterprise-border bg-enterprise-surface px-3 text-sm text-enterprise-muted hover:border-enterprise-border-strong hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {t('landing.nav.contact')}
            </button>
            <LanguageSwitch compact className="hidden sm:inline-flex" />
            <ThemeToggle compact className="hidden sm:inline-flex" />
            {user ? (
              <PublicLink to="/dashboard" className={`${navPill} hidden lg:inline-flex`}>{t('landing.nav.console')}</PublicLink>
            ) : AUTH_CLOSED ? null : (
              <>
                <PublicLink to="/login" className={navLinkDesktop}>{t('auth.login')}</PublicLink>
                {!REGISTRATION_CLOSED ? (
                  <PublicLink to="/register" onClick={onSignupCta} className={`${navPill} hidden lg:inline-flex`}>{t('landing.nav.register')}</PublicLink>
                ) : null}
              </>
            )}
          </div>
        </header>

        <main id="calculator" aria-labelledby="calc-title" className={sectionShellPapered}>
          <div className="landing-paper" aria-hidden="true" />
          <div className="px-4 sm:px-6">
            <div className="mb-6 sm:mb-8">
              {cameFromLanding ? (
                <button type="button" onClick={() => navigate(-1)} className={backCls}>
                  {backInner}
                </button>
              ) : (
                <PublicLink to="/" className={backCls}>
                  {backInner}
                </PublicLink>
              )}
            </div>
            <SectionHeader
              eyebrow={String(t('calculator.eyebrow'))}
              title={String(t('calculator.title'))}
              subtitle={String(t('calculator.subtitle'))}
              titleId="calc-title"
              titleLevel={1}
            />
          </div>

          <div className="mt-14 grid gap-6 px-4 sm:px-6 lg:grid-cols-[4fr_8fr]">
            <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-5 sm:p-6">
              <p className={eyebrowLabel}>{t('calculator.inputsTitle')}</p>
              <div className="mt-5 flex flex-col gap-5">
                <div>
                  <Label htmlFor="calc-stack">{t('calculator.stackLabel')}</Label>
                  <Select
                    id="calc-stack"
                    className="mt-2 rounded-none"
                    value={stack}
                    onChange={(e) => setStack(e.target.value as StackOption)}
                  >
                    {STACK_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {t(`calculator.stack.${s}`)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="calc-model-size">{t('calculator.modelSizeLabel')}</Label>
                  <Select
                    id="calc-model-size"
                    className="mt-2 rounded-none"
                    value={modelSizeB}
                    onChange={(e) => setModelSizeB(Number(e.target.value))}
                  >
                    {PUBLIC_SIZE_LADDER.map((s) => (
                      <option key={s} value={s}>
                        {`${s}B`}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="calc-context">{t('calculator.contextLabel')}</Label>
                  <Select
                    id="calc-context"
                    className="mt-2 rounded-none"
                    value={contextTokens}
                    onChange={(e) => setContextTokens(Number(e.target.value))}
                  >
                    {PUBLIC_CONTEXT_LADDER.map((c) => (
                      <option key={c} value={c}>
                        {`${c / 1024}K`}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="calc-concurrency">{t('calculator.concurrencyLabel')}</Label>
                  <Select
                    id="calc-concurrency"
                    className="mt-2 rounded-none"
                    value={peakConcurrency}
                    onChange={(e) => setPeakConcurrency(Number(e.target.value))}
                  >
                    {PUBLIC_CONCURRENCY_LADDER.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="calc-tier">{t('calculator.tierLabel')}</Label>
                  <Select
                    id="calc-tier"
                    className="mt-2 rounded-none"
                    value={tier}
                    onChange={(e) => setTier(e.target.value as PublicTier)}
                  >
                    {PUBLIC_TIER_ORDER.map((k) => (
                      <option key={k} value={k}>
                        {t(`calculator.tier.${k}`)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="calc-machine-cost">{t('calculator.machineCostLabel')}</Label>
                  <Input
                    id="calc-machine-cost"
                    type="number"
                    min={0}
                    step={100}
                    inputMode="numeric"
                    className="mt-2 rounded-none tabular-nums"
                    value={machineCostRaw}
                    onChange={(e) => setMachineCostRaw(e.target.value)}
                  />
                  <p className="mt-1.5 font-mono text-xs leading-5 text-enterprise-subtle">{t('calculator.machineCostHint')}</p>
                </div>
              </div>
              <p className="mt-6 border-t border-enterprise-border pt-4 font-mono text-xs leading-5 text-enterprise-subtle">
                {t('calculator.privacy')}
              </p>
            </div>

            <div className="flex min-w-0 flex-col gap-6">
              <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-5 sm:p-6">
                <p className={eyebrowLabel}>{t('calculator.resTitle')}</p>
                <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2">
                  <span className="text-2xl font-semibold tracking-tight text-enterprise-text">
                    {`${modelSizeB}B`} · {`${contextTokens / 1024}K`} · {peakConcurrency} {t('calculator.streamsUnit')} ·{' '}
                    {t(`calculator.tier.${tier}`)}
                  </span>
                  <span className="font-mono text-sm text-enterprise-muted">
                    {tierCents != null ? (
                      <>
                        {t('calculator.priceLabel')} {yuan(tierCents / 100)}
                      </>
                    ) : (
                      t('calculator.priceUnavailable')
                    )}
                  </span>
                </div>
                <p className="mt-2 font-mono text-xs leading-5 text-enterprise-subtle">
                  {tierCents != null ? t('calculator.priceNote') : t('calculator.priceUnavailableNote')}
                </p>

                {tierPrices.length > 0 ? (
                  <div role="group" aria-label={String(t('calculator.tierLabel'))} className="mt-5 grid grid-cols-2 gap-3 border-t border-enterprise-border pt-4 text-sm sm:grid-cols-4">
                    {tierPrices.map((p) => {
                      const active = p.tier === tier
                      return (
                        <button
                          key={p.tier}
                          type="button"
                          data-tier={p.tier}
                          aria-pressed={active}
                          onClick={() => setTier(p.tier)}
                          className={cn(
                            'rounded-none border px-3 py-2.5 text-left transition-colors duration-fast hover:border-enterprise-border-strong hover:bg-enterprise-raised/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none',
                            active
                              ? 'border-enterprise-indigo bg-enterprise-raised'
                              : 'border-enterprise-border bg-enterprise-surface',
                          )}
                        >
                          <span className="block font-mono text-xs text-enterprise-subtle">{t(`calculator.tier.${p.tier}`)}</span>
                          <span className="mt-0.5 block tabular-nums text-enterprise-text">{yuan(p.cents / 100)}</span>
                          {active ? (
                            <span className="mt-1 inline-block border border-enterprise-border px-1.5 py-0.5 font-mono text-xs text-enterprise-subtle">
                              {t('calculator.tierPicked')}
                            </span>
                          ) : null}
                        </button>
                      )
                    })}
                  </div>
                ) : null}
              </div>

              <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-5 sm:p-6">
                <p className={eyebrowLabel}>{t('calculator.migTitle')}</p>
                <ul className="mt-4 flex flex-col gap-2 text-sm">
                  {migration.legs.map((leg) => (
                    <li key={leg.key} className="flex items-baseline justify-between gap-4">
                      <span className="text-enterprise-muted">{t(`calculator.mig.${leg.key}`)}</span>
                      <span className="tabular-nums text-enterprise-text">
                        {days(leg.minDays)}–{days(leg.maxDays)} {t('calculator.manDay')}
                      </span>
                    </li>
                  ))}
                  <li className="mt-1 flex items-baseline justify-between gap-4 border-t border-enterprise-border pt-3">
                    <span className="font-medium text-enterprise-text">{t('calculator.migTotal')}</span>
                    <span className="tabular-nums font-medium text-enterprise-text">
                      {days(migration.minDays)}–{days(migration.maxDays)} {t('calculator.manDay')}
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-none border border-enterprise-border bg-enterprise-bg p-5 sm:p-6">
                <p className={eyebrowLabel}>{t('calculator.shTitle')}</p>
                <div className="mt-4 grid grid-cols-2 gap-4 border-b border-enterprise-border pb-4">
                  <div>
                    <p className="font-mono text-xs text-enterprise-subtle">{t('calculator.shTotalLabel')}</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-enterprise-text">
                      {selfHostDisplayTotal === null ? '—' : yuan(selfHostDisplayTotal)}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-xs text-enterprise-subtle">{t('calculator.oursLabel')}</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-enterprise-indigo">
                      {monthlyCents != null ? yuan(ourDisplayPrice) : t('calculator.priceUnavailable')}
                    </p>
                  </div>
                </div>

                {ratio != null ? (
                  <p className="mt-3 text-sm leading-7 text-enterprise-muted">
                    {t('calculator.ratioNote', { x: ratio.toFixed(1) })}
                  </p>
                ) : null}
                {monthlyCents != null ? (
                  <p className="mt-3 font-mono text-xs leading-5 text-enterprise-subtle">
                    {selfHostDisplayTotal === null
                      ? t('calculator.conclusionScopePending')
                      : t('calculator.conclusionScope')}
                  </p>
                ) : null}

                {ratio != null && differenceCny !== null ? (
                  <p className="mt-3 flex items-baseline justify-between gap-4 border-t border-enterprise-border pt-3 text-sm">
                    <span className="text-enterprise-muted">{t('calculator.differenceLabel')}</span>
                    <span className="shrink-0 font-medium tabular-nums text-enterprise-text">{yuan(differenceCny)}</span>
                  </p>
                ) : null}

                <details className="group mt-4 border-t border-enterprise-border pt-4">
                  <summary className="flex cursor-pointer list-none items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                    <span className={eyebrowLabel}>
                      {t('calculator.breakdownTitle')}
                    </span>
                    <ChevronDown
                      className="ml-auto h-3.5 w-3.5 text-enterprise-subtle transition-transform group-open:rotate-180 motion-reduce:transition-none"
                      aria-hidden="true"
                    />
                  </summary>

                  <dl className="mt-4 flex flex-col divide-y divide-enterprise-border">
                    {breakdownLines.map((line) => (
                      <div
                        key={line.key}
                        className={cn('flex items-baseline justify-between gap-4 py-2.5', line.derived && 'pl-5')}
                      >
                        <dt className="min-w-0 text-sm text-enterprise-muted">
                          {t(`calculator.sh.${line.key}`)}
                          {line.derived ? (
                            <span className="ml-2 border border-enterprise-border px-1.5 py-0.5 font-mono text-xs text-enterprise-subtle">
                              {t('calculator.shIdleTag')}
                            </span>
                          ) : null}
                          <span className="mt-0.5 block font-mono text-xs text-enterprise-subtle">{shDetail[line.key]}</span>
                        </dt>
                        <dd className="shrink-0 tabular-nums text-sm text-enterprise-text">
                          {line.cny === null ? '—' : yuan(line.cny)}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  <p className="mt-4 border-t border-enterprise-border pt-4 font-mono text-xs leading-5 text-enterprise-subtle">
                    {t('calculator.footnote')}
                  </p>
                </details>
              </div>

              {user || !(AUTH_CLOSED || REGISTRATION_CLOSED) ? (
                <PublicLink
                  to={user ? '/deployments?new=1' : '/register'}
                  onClick={onSignupCta}
                  className={cn(primaryBtn, 'hidden self-start lg:inline-flex')}
                >
                  {t('calculator.cta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                </PublicLink>
              ) : (
                <button type="button" onClick={() => setContactOpen(true)} className={cn(primaryBtn, 'self-start')}>
                  {t('landing.contactCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                </button>
              )}
            </div>
          </div>
        </main>

        <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-enterprise-border px-4 py-4 font-sans text-sm text-enterprise-subtle sm:px-6">
          <PublicLink to="/" className={footerLink}>
            {t('calculator.backToLanding')}
          </PublicLink>
          <PublicLink to="/terms" className={footerLink}>
            {t('landing.footer.terms')}
          </PublicLink>
          <PublicLink to="/privacy" className={footerLink}>
            {t('landing.footer.privacy')}
          </PublicLink>
          <a href={`mailto:${String(t('landing.contact.email'))}`} className={footerLink}>
            {t('landing.footer.email')}
          </a>
          <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer" className={beianLink}>{t('landing.footer.icp')}</a>
          <a href="http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=51015602002020" target="_blank" rel="noreferrer" className={beianLink}>{t('landing.footer.gongan')}</a>
          <span className="ml-auto">{t('landing.footer.copy')}</span>
        </footer>
      </div>
      <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} />
      <div className="landing-grain" aria-hidden="true" />
    </div>
  )
}

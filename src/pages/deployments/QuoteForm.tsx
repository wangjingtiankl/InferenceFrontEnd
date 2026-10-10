import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { useLocale } from '@/stores/locale'
import { formatPrice } from '@/lib/format'
import { useTranslation } from 'react-i18next'
import type { DeployWizard } from './useDeployWizard'

export function QuoteForm({ w }: { w: DeployWizard }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const {
    quoteReqs,
    setQuoteReqs,
    quoteTokens,
    setQuoteTokens,
    quoteConc,
    setQuoteConc,
    quote,
    quoteErr,
    quoteLoading,
    handleQuote,
    meteredAllowed,
  } = w

  // ADR-0036's monthly quote is a documented tenant-facing surface (monthly
  // CNY figures + billed GPU-hours, no per-unit rate). ADR-0041 demoted the
  // card-hour rate itself to the internal ledger, so the band-rate line is
  // the only part a tenant must not see (same operator gate as billingChoice).
  return (
    <>
      {/* Monthly quote (ADR-0036) — billed card-hours × the deployment band's
          one published rate on the `ready` → release window. The volume is
          customer-stated; the figure carries no per-unit rate, and the cold
          start is reported but never charged. */}
      <div className="border-t border-enterprise-border pt-3">
        <div className="text-sm font-semibold text-enterprise-text">{t('deployments.quote.title')}</div>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="quote-reqs" className="text-xs text-enterprise-muted">{t('deployments.quote.reqsLabel')}</Label>
            <Input id="quote-reqs" type="number" min={1} value={String(quoteReqs)} onChange={(e) => setQuoteReqs(Math.max(1, Number(e.target.value) || 1))} className="h-8 font-mono text-xs" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="quote-tokens" className="text-xs text-enterprise-muted">{t('deployments.quote.tokensLabel')}</Label>
            <Input id="quote-tokens" type="number" min={1} value={String(quoteTokens)} onChange={(e) => setQuoteTokens(Math.max(1, Number(e.target.value) || 1))} className="h-8 font-mono text-xs" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="quote-conc" className="text-xs text-enterprise-muted">{t('deployments.quote.concLabel')}</Label>
            <Input id="quote-conc" type="number" min={1} value={String(quoteConc)} onChange={(e) => setQuoteConc(Math.max(1, Number(e.target.value) || 1))} className="h-8 font-mono text-xs" />
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={handleQuote} loading={quoteLoading} className="text-xs">
            {t('deployments.quote.submit')}
          </Button>
          {quoteErr ? <span className="font-mono text-xs text-enterprise-danger">{quoteErr}</span> : null}
        </div>
        {quote ? (
          <div className="mt-3 space-y-1.5 font-mono text-xs">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-base font-semibold tabular-nums text-enterprise-text">{formatPrice(quote.monthlyTotalCny, { locale })}</span>
              <span className="text-enterprise-muted">{t('deployments.quote.perMonth')}</span>
              <span className="text-enterprise-subtle">· {quote.deployment.gpuType}×{quote.deployment.gpuCount} · {t('deployments.quote.cardHours', { hours: quote.billedGpuHoursPerMonth })}</span>
            </div>
            <div className="flex flex-wrap gap-3 text-enterprise-muted">
              {meteredAllowed ? (
                <span>{t('deployments.quote.bandRate', { gpuType: quote.deployment.gpuType })}</span>
              ) : null}
              <span>{t('deployments.quote.coldStart', { seconds: Math.round(quote.breakdown.coldStartGpuSecondsPerMonth) })}</span>
            </div>
            {quote.warnings.length ? <p className="leading-5 text-enterprise-subtle">{quote.warnings.join(' ')}</p> : null}
          </div>
        ) : null}
      </div>
    </>
  )
}

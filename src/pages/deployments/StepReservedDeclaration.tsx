import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ListError } from '@/components/ui/list-row'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatDeclaredSpec } from '@/lib/declaredSpec'
import type { DeployWizard } from './useDeployWizard'

/**
 * Step 3 for the RESERVED path (ADR-0052 decision 1).
 *
 * The buyer declares FOUR USAGE NUMBERS and nothing else. There is no card
 * picker, no card count, no topology, no VRAM — the machine is invisible
 * here by construction, and the platform answers with the four all-inclusive
 * tiers it will sell.
 *
 * The ladders are powers of two, so a declaration is raised to the next rung:
 * the quote's `echo` carries the NORMALIZED numbers the platform priced, and
 * those are what this panel shows. What is displayed is what is promised.
 *
 * A refusal is not a dead end. The platform names the reason and offers the
 * counterfactuals that would sell; adopting one REPLACES the whole
 * declaration and re-quotes — it is never a client-side tweak of the
 * numbers above.
 */
export function StepReservedDeclaration({ w }: { w: DeployWizard }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const {
    reservedSpeedTps,
    setReservedSpeedTps,
    reservedContextLength,
    setReservedContextLength,
    reservedConcurrency,
    setReservedConcurrency,
    reservedSellable,
    reservedRefusal,
    reservedQuoteErr,
    reservedQuoteLoading,
    handleReservedQuote,
    adoptAlternative,
    canShowStep3,
  } = w

  if (!canShowStep3) {
    return <p className="text-xs text-enterprise-subtle">{t('deployments.sizingPreview.pickFirst')}</p>
  }

  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-enterprise-muted">{t('deployments.reserved.declarationDesc')}</p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="res-speed">{t('deployments.reserved.speedLabel')}</Label>
          <Input
            id="res-speed"
            type="number"
            min={8}
            max={4096}
            value={String(reservedSpeedTps)}
            onChange={(e) => setReservedSpeedTps(Number(e.target.value) || 0)}
          />
          <span className="block text-xs leading-4 text-enterprise-muted">{t('deployments.reserved.speedHint')}</span>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="res-context">{t('deployments.reserved.contextLabel')}</Label>
          <Input
            id="res-context"
            type="number"
            min={1024}
            max={262144}
            value={String(reservedContextLength)}
            onChange={(e) => setReservedContextLength(Number(e.target.value) || 0)}
          />
          <span className="block text-xs leading-4 text-enterprise-muted">{t('deployments.reserved.contextHint')}</span>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="res-concurrency">{t('deployments.reserved.concurrencyLabel')}</Label>
          <Input
            id="res-concurrency"
            type="number"
            min={1}
            max={64}
            value={String(reservedConcurrency)}
            onChange={(e) => setReservedConcurrency(Number(e.target.value) || 0)}
          />
          <span className="block text-xs leading-4 text-enterprise-muted">{t('deployments.reserved.concurrencyHint')}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => void handleReservedQuote()} loading={reservedQuoteLoading}>
          {t('deployments.reserved.quoteButton')}
        </Button>
        {reservedSellable ? (
          <span className="text-xs text-enterprise-muted">
            {t('deployments.reserved.quoteExpires', {
              at: new Date(reservedSellable.expiresAt).toLocaleString(locale),
            })}
          </span>
        ) : null}
      </div>

      {reservedQuoteErr ? <ListError message={reservedQuoteErr} /> : null}

      {/* The promise the platform priced — the ladder-normalized rungs, not
          the raw input. */}
      {reservedSellable ? (
        <div className="flex flex-wrap items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface p-3 text-sm text-enterprise-text">
          <span className="text-enterprise-muted">{t('deployments.reserved.promiseLabel')}</span>
          <span className="font-mono tabular-nums">{formatDeclaredSpec(reservedSellable.echo)}</span>
        </div>
      ) : null}

      {/* A named refusal is actionable: each reason names what to change, and
          the platform hands over the counterfactuals that would sell. */}
      {reservedRefusal ? (
        <div className="space-y-3" role="status" aria-live="polite">
          <ul className="space-y-2">
            {reservedRefusal.reasons.map((reason) => (
              <li
                key={reason.code}
                className="rounded-none border border-enterprise-border bg-enterprise-surface p-3 text-sm text-enterprise-text"
              >
                <Badge variant="warning" className="mr-2 align-middle">
                  {t(`deployments.reserved.refusal.${reason.code}`)}
                </Badge>
                <span className="align-middle leading-6">{t(`deployments.reserved.refusalHint.${reason.code}`)}</span>
              </li>
            ))}
          </ul>
          {reservedRefusal.alternatives.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-medium text-enterprise-muted">{t('deployments.reserved.alternativesTitle')}</p>
              <ul className="space-y-2">
                {reservedRefusal.alternatives.map((alternative) => {
                  const p = alternative.params
                  const key = `${alternative.kind}:${p.modelId}:${p.versionId}:${p.speedTps}:${p.contextLength}:${p.peakConcurrency}`
                  return (
                    <li key={key}>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-auto min-h-8 flex-wrap justify-start gap-x-2 py-1.5 text-left"
                        loading={reservedQuoteLoading}
                        onClick={() => void adoptAlternative(alternative)}
                      >
                        <span>{t(`deployments.reserved.alternative.${alternative.kind}`)}</span>
                        <span className="font-mono text-xs tabular-nums text-enterprise-muted">
                          {formatDeclaredSpec(p)}
                        </span>
                      </Button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

import { Button } from '@/components/ui/button'
import { Label, Select } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ListError } from '@/components/ui/list-row'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatDeclaredSpec } from '@/lib/declaredSpec'
import {
  menuConcurrency,
  menuContexts,
  menuSpeechConcurrency,
  menuSpeechSpeeds,
  menuSpeeds,
} from '@/lib/reservedMenu'
import { reservedRefusalVerdict, resolveReservedStartupWait } from '@/lib/resources/reservedEndpoints'
import type { ReservedAlternative, ReservedRefusal } from '@/lib/resources/reservedEndpoints'
import type { DeployWizard } from './useDeployWizard'

/**
 * Step 3 for the RESERVED path (ADR-0052 decision 1, §#51).
 *
 * The buyer declares THREE USAGE NUMBERS and nothing else. There is no card
 * picker, no card count, no topology, no VRAM — the machine is invisible
 * here by construction, and the platform answers with the four
 * all-inclusive tiers it will sell.
 *
 * The three lists come from the PLATFORM: the menu (ADR-0052 §#51) is
 * solved by the same inverse the quote runs, so a rung this panel offers is
 * a rung the quote can price. The menu is a MATRIX, not three lists — the
 * concurrency a version can carry depends on the speed and on the context,
 * so each list narrows the next one.
 *
 * The quote is LIVE: it re-solves on every change of the declaration (§#51),
 * so this panel never asks for a price and never holds a stale one. The
 * promise shown is the quote's ECHO — the ladder-normalized rungs the
 * platform priced, which are what the tenant is promised.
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
    reservedArm,
    reservedSpeedTps,
    setReservedSpeedTps,
    reservedContextLength,
    setReservedContextLength,
    reservedSpeedRtf,
    setReservedSpeedRtf,
    reservedConcurrency,
    setReservedConcurrency,
    reservedMenu,
    reservedMenuLoading,
    reservedMenuError,
    reservedMenuRefusal,
    reservedSellable,
    reservedRefusal,
    reservedQuoteErr,
    reservedQuoteLoading,
    handleReservedContinue,
    adoptAlternative,
    canShowStep3,
  } = w

  if (!canShowStep3) {
    return <p className="text-xs text-enterprise-subtle">{t('deployments.sizingPreview.pickFirst')}</p>
  }

  // The TWO ARMS (ADR-0084) draw different declarations: the token arm's
  // (speed, context, concurrency) matrix, or the speech arm's (RTF,
  // concurrency) with no context axis. The arm is the menu's wire shape;
  // `null` is a loading or empty menu, and neither has rungs to declare.
  const speeds = reservedMenu && reservedArm === 'llm' ? menuSpeeds(reservedMenu) : []
  const contexts = reservedMenu && reservedArm === 'llm' ? menuContexts(reservedMenu, reservedSpeedTps) : []
  const concurrencies =
    reservedMenu && reservedArm === 'llm'
      ? menuConcurrency(reservedMenu, reservedSpeedTps, reservedContextLength)
      : reservedMenu && reservedArm === 'speech'
        ? menuSpeechConcurrency(reservedMenu, reservedSpeedRtf)
        : []
  const rtfSpeeds = reservedMenu && reservedArm === 'speech' ? menuSpeechSpeeds(reservedMenu) : []
  // ADR-0082 decisions 7/8 — the first load's delivery class and its measured
  // band window. The quote has no anchor instant, so neither branch carries a
  // ready time.
  const startupWait = reservedSellable ? resolveReservedStartupWait(reservedSellable.startupEstimate) : null

  const concurrencyField = (
    <div className="space-y-1.5">
      <Label htmlFor="res-concurrency">{t('deployments.reserved.concurrencyLabel')}</Label>
      <Select
        id="res-concurrency"
        value={String(reservedConcurrency)}
        onChange={(e) => setReservedConcurrency(Number(e.target.value))}
      >
        {concurrencies.map((concurrency) => (
          <option key={concurrency} value={concurrency}>
            {concurrency}×
          </option>
        ))}
      </Select>
      <span className="block text-xs leading-4 text-enterprise-muted">{t('deployments.reserved.concurrencyHint')}</span>
    </div>
  )

  return (
    <div className="space-y-4">
      {reservedArm ? (
        <p className="text-sm leading-6 text-enterprise-muted">
          {t(
            reservedArm === 'speech'
              ? 'deployments.reserved.speechDeclarationDesc'
              : 'deployments.reserved.declarationDesc',
          )}
        </p>
      ) : null}

      {reservedMenuError ? <ListError message={reservedMenuError} /> : null}
      {reservedMenuLoading ? (
        <p className="text-xs text-enterprise-muted">{t('deployments.reserved.menuLoading')}</p>
      ) : null}

      {reservedArm === 'llm' ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="res-speed">{t('deployments.reserved.speedLabel')}</Label>
            <Select
              id="res-speed"
              value={String(reservedSpeedTps)}
              onChange={(e) => setReservedSpeedTps(Number(e.target.value))}
            >
              {speeds.map((speed) => (
                <option key={speed} value={speed}>
                  {speed} tok/s
                </option>
              ))}
            </Select>
            <span className="block text-xs leading-4 text-enterprise-muted">{t('deployments.reserved.speedHint')}</span>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="res-context">{t('deployments.reserved.contextLabel')}</Label>
            <Select
              id="res-context"
              value={String(reservedContextLength)}
              onChange={(e) => setReservedContextLength(Number(e.target.value))}
            >
              {contexts.map((context) => (
                <option key={context} value={context}>
                  {context}
                </option>
              ))}
            </Select>
            <span className="block text-xs leading-4 text-enterprise-muted">{t('deployments.reserved.contextHint')}</span>
          </div>
          {concurrencyField}
        </div>
      ) : reservedArm === 'speech' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="res-speed-rtf">{t('deployments.reserved.speedRtfLabel')}</Label>
            <Select
              id="res-speed-rtf"
              value={String(reservedSpeedRtf)}
              onChange={(e) => setReservedSpeedRtf(Number(e.target.value))}
            >
              {rtfSpeeds.map((speedRtf) => (
                <option key={speedRtf} value={speedRtf}>
                  {speedRtf}× RTF
                </option>
              ))}
            </Select>
            <span className="block text-xs leading-4 text-enterprise-muted">{t('deployments.reserved.speedRtfHint')}</span>
          </div>
          {concurrencyField}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={handleReservedContinue} disabled={!reservedSellable}>
          {t('deployments.reserved.next')}
        </Button>
        {reservedQuoteLoading ? (
          <span className="text-xs text-enterprise-muted">{t('deployments.reserved.pricing')}</span>
        ) : null}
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

      {/* ADR-0082 decisions 7/8 — what the FIRST load will cost, before the
          buyer commits. `hot` promises only that the load does not cross the
          hub (not a shorter init); the estimate is the version band's measured
          window. A quote has no anchor instant, so neither shape invents a
          ready time, and `null` means the band has no samples — never a
          console constant or the mixed-card figure. */}
      {reservedSellable ? (
        <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-3" role="status" aria-live="polite">
          <p className="text-xs font-medium text-enterprise-text">{t('deployments.reserved.startup.title')}</p>
          <p className="mt-1 text-xs leading-relaxed text-enterprise-muted">
            {t(`deployments.reserved.startup.class.${reservedSellable.startupClass}`)}
          </p>
          {startupWait?.kind === 'percentile' ? (
            <p className="mt-1 text-xs leading-relaxed text-enterprise-muted">
              {t('deployments.reserved.startup.percentile', {
                samples: startupWait.samples,
                p90: startupWait.p90Seconds,
              })}
            </p>
          ) : startupWait?.kind === 'interval' ? (
            <>
              <p className="mt-1 text-xs leading-relaxed text-enterprise-muted">
                {t('deployments.reserved.startup.interval', {
                  samples: startupWait.samples,
                  min: startupWait.minSeconds,
                  max: startupWait.maxSeconds,
                })}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-enterprise-muted">{t('deployments.reserved.startup.noEta')}</p>
            </>
          ) : (
            <p className="mt-1 text-xs leading-relaxed text-enterprise-muted">{t('deployments.reserved.startup.noSamples')}</p>
          )}
        </div>
      ) : null}

      {/* A named refusal is actionable: each reason names what to change, and
          the platform hands over the counterfactuals that would sell. */}
      {reservedRefusal ? (
        <RefusalBlock
          reasons={reservedRefusal.reasons}
          alternatives={reservedRefusal.alternatives}
          loading={reservedQuoteLoading}
          onAdopt={adoptAlternative}
        />
      ) : null}

      {/* An EMPTY menu is the same refusal, from the platform's own menu face
          (ADR-0052 §#60): there was no rung to declare, so nothing was
          quoted — the packet names the reasons and hands over the
          counterfactuals. */}
      {reservedMenuRefusal ? (
        <RefusalBlock
          reasons={reservedMenuRefusal.reasons}
          alternatives={reservedMenuRefusal.alternatives}
          loading={reservedQuoteLoading}
          onAdopt={adoptAlternative}
        />
      ) : null}
    </div>
  )
}

/**
 * A refusal, drawn the same way wherever it came from.
 *
 * The quote's refusal and the empty menu's refusal are the SAME packet
 * (ADR-0052 §#60): the platform renders both, so the console draws them the
 * same way and never composes a refusal of its own. Where the platform CAN
 * name a counterfactual, the buttons are one-click: adopting one REPLACES the
 * whole declaration and re-quotes. A capacity refusal offers none — no cheaper
 * declaration buys back a card that cannot be delivered (gh #74).
 */
function RefusalBlock({
  reasons,
  alternatives,
  loading,
  onAdopt,
}: {
  reasons: ReservedRefusal[]
  alternatives: ReservedAlternative[]
  loading: boolean
  onAdopt: (alternative: ReservedAlternative) => void
}) {
  const { t } = useTranslation()
  return (
    <div className="space-y-3" role="status" aria-live="polite">
      <ul className="space-y-2">
        {reasons.map((reason) => {
          // The wire carries one over-limit code for two different refusals; a
          // capacity refusal must not tell the buyer to shrink a declaration the
          // platform already accepts (gh #74). The verdict, not the code, picks
          // the badge and the advice.
          const verdict = reservedRefusalVerdict(reason)
          return (
            <li
              key={reason.code}
              className="rounded-none border border-enterprise-border bg-enterprise-surface p-3 text-sm text-enterprise-text"
            >
              <Badge variant="warning" className="mr-2 align-middle">
                {t(`deployments.reserved.refusal.${verdict}`)}
              </Badge>
              <span className="align-middle leading-6">{t(`deployments.reserved.refusalHint.${verdict}`)}</span>
              {/* 平台自己的细判（`refusal.detail`）：wire 上的 code 粗，
                  「为什么」在 detail 里（没测 vs 算不出来是两种拒绝，反事实不同）。
                  控制台不另编一句理由 —— 平台说它的，这里只把这句话摆出来。 */}
              {reason.detail ? (
                <p className="mt-1 font-mono text-xs leading-5 text-enterprise-muted">{reason.detail}</p>
              ) : null}
            </li>
          )
        })}
      </ul>
      {alternatives.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-medium text-enterprise-muted">{t('deployments.reserved.alternativesTitle')}</p>
          <ul className="space-y-2">
            {alternatives.map((alternative) => {
              const p = alternative.params
              // The params are arm-shaped (ADR-0084): a speech counterfactual
              // has no context rung to key on.
              const key =
                'speedTps' in p
                  ? `${alternative.kind}:${p.modelId}:${p.versionId}:${p.speedTps}:${p.contextLength}:${p.peakConcurrency}`
                  : `${alternative.kind}:${p.modelId}:${p.versionId}:${p.speedRtf}:${p.peakConcurrency}`
              return (
                <li key={key}>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-auto min-h-8 flex-wrap justify-start gap-x-2 py-1.5 text-left"
                    loading={loading}
                    onClick={() => onAdopt(alternative)}
                  >
                    <span>{t(`deployments.reserved.alternative.${alternative.kind}`)}</span>
                    <span className="font-mono text-xs tabular-nums text-enterprise-muted">{formatDeclaredSpec(p)}</span>
                  </Button>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

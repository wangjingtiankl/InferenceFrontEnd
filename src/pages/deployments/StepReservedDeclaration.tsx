import { Button } from '@/components/ui/button'
import { Label, Select } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ListError } from '@/components/ui/list-row'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { DedicatedPublicSummaryCard } from '@/components/DedicatedBadgeCard'
import { formatDeclaredSpec } from '@/lib/declaredSpec'
import { motionSafeScrollBehavior } from '@/lib/motion'
import {
  menuConcurrency,
  menuContexts,
  menuSpeechConcurrency,
  menuSpeechSpeeds,
  menuSpeeds,
} from '@/lib/reservedMenu'
import { reservedRefusalVerdict, resolveReservedStartupWait } from '@/lib/resources/reservedEndpoints'
import { resolveVersionDisplay } from '@/lib/modelDisplay'
import { shortId } from '@/lib/unwrap'
import type { ReservedAlternative, ReservedRefusal } from '@/lib/resources/reservedEndpoints'
import type { DeployWizard } from './useDeployWizard'

function formatContextOption(contextLength: number): string {
  if (contextLength >= 1024 && contextLength % 1024 === 0) return `${contextLength / 1024}K`
  if (contextLength >= 1024) return `${Number((contextLength / 1024).toFixed(1))}K`
  return String(contextLength)
}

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

  const speeds = reservedMenu && reservedArm === 'llm' ? menuSpeeds(reservedMenu) : []
  const contexts = reservedMenu && reservedArm === 'llm' ? menuContexts(reservedMenu, reservedSpeedTps) : []
  const concurrencies =
    reservedMenu && reservedArm === 'llm'
      ? menuConcurrency(reservedMenu, reservedSpeedTps, reservedContextLength)
      : reservedMenu && reservedArm === 'speech'
        ? menuSpeechConcurrency(reservedMenu, reservedSpeedRtf)
        : []
  const rtfSpeeds = reservedMenu && reservedArm === 'speech' ? menuSpeechSpeeds(reservedMenu) : []
  const startupWait = reservedSellable ? resolveReservedStartupWait(reservedSellable.startupEstimate) : null
  const dedicatedSummary = reservedSellable?.dedicated ?? reservedMenu?.dedicated
  const versionsByModel = new Map([[w.modelId, w.versions]])
  const selectedVersionLabel = w.versionId
    ? resolveVersionDisplay(w.models, versionsByModel, w.versionId) ?? shortId(w.versionId)
    : null
  const alternativeVersionLabel = (alternative: ReservedAlternative): string | null =>
    alternative.params.modelId === w.modelId
      ? resolveVersionDisplay(w.models, versionsByModel, alternative.params.versionId)
      : null
  const backToVersions = () => {
    w.setStep(2)
    document.getElementById('deploy-step-2')?.scrollIntoView({ behavior: motionSafeScrollBehavior() })
  }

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

      <DedicatedPublicSummaryCard dedicated={dedicatedSummary} />
      {dedicatedSummary?.badge === 'dedicated' && typeof dedicatedSummary.verifiedTtftMs === 'number' ? (
        <p className="text-xs leading-4 text-enterprise-muted">{t('deployments.reserved.ttftContextHint')}</p>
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
                  {formatContextOption(context)}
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

      {reservedSellable ? (
        <div className="flex flex-wrap items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface p-3 text-sm text-enterprise-text">
          <span className="text-enterprise-muted">{t('deployments.reserved.promiseLabel')}</span>
          <span className="font-mono tabular-nums">{formatDeclaredSpec(reservedSellable.echo)}</span>
        </div>
      ) : null}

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
            </>
          ) : (
            <p className="mt-1 text-xs leading-relaxed text-enterprise-muted">{t('deployments.reserved.startup.noSamples')}</p>
          )}
        </div>
      ) : null}

      {reservedRefusal ? (
        <RefusalBlock
          reasons={reservedRefusal.reasons}
          alternatives={reservedRefusal.alternatives}
          loading={reservedQuoteLoading}
          onAdopt={adoptAlternative}
          selectedVersionLabel={selectedVersionLabel}
          alternativeVersionLabel={alternativeVersionLabel}
          onBackToVersions={backToVersions}
        />
      ) : null}

      {reservedMenuRefusal ? (
        <RefusalBlock
          reasons={reservedMenuRefusal.reasons}
          alternatives={reservedMenuRefusal.alternatives}
          loading={reservedQuoteLoading}
          onAdopt={adoptAlternative}
          selectedVersionLabel={selectedVersionLabel}
          alternativeVersionLabel={alternativeVersionLabel}
          onBackToVersions={backToVersions}
        />
      ) : null}
    </div>
  )
}

function RefusalBlock({
  reasons,
  alternatives,
  loading,
  onAdopt,
  selectedVersionLabel,
  alternativeVersionLabel,
  onBackToVersions,
}: {
  reasons: ReservedRefusal[]
  alternatives: ReservedAlternative[]
  loading: boolean
  onAdopt: (alternative: ReservedAlternative) => void
  selectedVersionLabel: string | null
  alternativeVersionLabel: (alternative: ReservedAlternative) => string | null
  onBackToVersions: () => void
}) {
  const { t } = useTranslation()
  return (
    <div className="space-y-3" role="status" aria-live="polite">
      <ul className="space-y-2">
        {reasons.map((reason) => {
          const verdict = reservedRefusalVerdict(reason)
          return (
            <li
              key={reason.code}
              className="rounded-none border border-enterprise-border bg-enterprise-surface p-3 text-sm text-enterprise-text"
            >
              <Badge variant="warning" className="mr-2 align-middle">
                {t(`deployments.reserved.refusal.${verdict}`)}
              </Badge>
              {verdict === 'no_measurement' && selectedVersionLabel ? (
                <span className="align-middle leading-6"><span className="font-medium">{selectedVersionLabel}</span> {t('deployments.pickVersion.unmeasuredNotice')}</span>
              ) : (
                <span className="align-middle leading-6">{t(`deployments.reserved.refusalHint.${verdict}`)}</span>
              )}
            </li>
          )
        })}
      </ul>
      {alternatives.length === 0 ? (
        <p className="text-xs leading-5 text-enterprise-muted">{t('deployments.reserved.refusalRetryHint')}</p>
      ) : null}
      {alternatives.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-medium text-enterprise-muted">{t('deployments.reserved.alternativesTitle')}</p>
          <ul className="space-y-2">
            {alternatives.map((alternative) => {
              const p = alternative.params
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
                    {alternative.kind === 'other_version' ? (
                      <span className="text-xs text-enterprise-text">{t('deployments.reserved.alternativeVersion')} <span className="font-medium">{alternativeVersionLabel(alternative) ?? t('deployments.reserved.alternativeVersionFallback')}</span></span>
                    ) : null}
                    <span className="font-mono text-xs tabular-nums text-enterprise-muted">{formatDeclaredSpec(p)}</span>
                  </Button>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}
      <Button size="sm" variant="outline" onClick={onBackToVersions} className="text-xs">
        {t('deployments.reserved.refusalBackToVersions')}
      </Button>
    </div>
  )
}

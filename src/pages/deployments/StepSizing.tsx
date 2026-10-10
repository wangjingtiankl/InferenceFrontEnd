import { Button } from '@/components/ui/button'
import { Label, Select } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ListError } from '@/components/ui/list-row'
import { formatApiError } from '@/lib/api'
import { resolveGpuBand } from '@/lib/gpuBands'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatPrice } from '@/lib/format'
import { QuoteForm } from './QuoteForm'
import { CARD_COUNTS, interconnectForGpuType, planTopology } from './constants'
import type { DeployWizard } from './useDeployWizard'

export function StepSizing({ w }: { w: DeployWizard }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const {
    setStep,
    modelId,
    versionId,
    gpuCount,
    setGpuCount,
    expertMode,
    plan,
    planErr,
    planLoading,
    catalogQ,
    gpus,
    effectiveGpuType,
    setGpuType,
    meteredAllowed,
    create,
    handlePlan,
    canShowStep3,
  } = w

  return (
    <div className="space-y-4">
      {!canShowStep3 ? (
        <p className="text-xs text-enterprise-subtle">{t('deployments.sizingPreview.pickFirst')}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={plan ? 'outline' : 'default'}
              onClick={handlePlan}
              loading={planLoading}
              disabled={planLoading || !modelId.trim() || !versionId.trim()}
              aria-busy={planLoading || undefined}
              id="sizing-preview-btn"
            >
              {planLoading ? t('deployments.sizing.fetching') : t('deployments.sizing.preview')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => catalogQ.refetch()}>{t('common.refresh')}</Button>
            {!plan ? <span className="inline-flex items-center text-xs text-enterprise-muted">{t('deployments.sizing.previewHint')}</span> : <span className="inline-flex items-center text-xs text-enterprise-success">{t('deployments.sizingPreview.hintValidated')}</span>}
          </div>

          {plan ? (
            <div className="space-y-2 rounded-none border border-enterprise-border bg-enterprise-surface p-4">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-enterprise-text">
                <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />{planTopology(plan)}</span>
                <span className="text-enterprise-muted" aria-hidden="true">·</span>
                <span>{plan.costPreview?.hourlyCostCny != null ? formatPrice(Number(plan.costPreview.hourlyCostCny), { per: 'h', locale }) : '—'}</span>
                <span className="rounded-full bg-enterprise-success px-2 py-0.5 font-mono text-xs font-semibold text-white">{t('deployments.sizing.validated')}</span>
              </div>
              <div className="text-xs leading-5 text-enterprise-muted">{t('deployments.sizing.deploymentWillUse')}</div>

              <QuoteForm w={w} />
            </div>
          ) : null}

          {/* Keep gpu selectors visible for transparency but not primary - hidden unless plan or expert? Show read-only after plan, else selectors enabled */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sizing-gpuType">{t('deployments.fields.gpuType')}</Label>
              <Select id="sizing-gpuType" value={effectiveGpuType} onChange={(e) => setGpuType(e.target.value)} disabled={!canShowStep3}>
                {gpus.length === 0 ? <option value="">{catalogQ.isLoading ? t('deployments.fields.loadingCatalog') : t('deployments.fields.noGpuCatalog')}</option> : null}
                {gpus.map((g) => {
                  // Each offered card carries its capability band and that band's
                  // published card-hour rate (ADR-0036) — never a per-card price.
                  const band = resolveGpuBand(g.id, g.vramMb)
                  // Band card-hour rate is the internal cost unit (ADR-0041) —
                  // shown to operators only (same gate as billingChoice).
                  const bandRate = meteredAllowed && band
                    ? ` · ${t('pricing.band', { band: band.key })} ${formatPrice(band.rateCnyPerCardHour, { locale })}${t('pricing.rateUnit')}`
                    : ''
                  return <option key={g.id} value={g.id}>{g.id} · {g.vramMb}MB{bandRate}</option>
                })}
              </Select>
              <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.fields.gpuTypeHint')}</span>
            </div>
            <div className="space-y-1.5">
              <span className="block text-xs font-medium tracking-tight text-enterprise-muted">{t('deployments.fields.gpuCount')}</span>
              <div className="flex flex-wrap gap-1" role="group" aria-label={t('deployments.aria.gpuCount')}>
                {CARD_COUNTS.map((n) => {
                  const isSelected = gpuCount === n
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setGpuCount(n)}
                      aria-pressed={isSelected}
                      disabled={!canShowStep3}
                      className={`inline-flex min-h-7 items-center justify-center rounded-full border px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${isSelected ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:border-enterprise-dim hover:bg-enterprise-raised hover:text-enterprise-text'}`}
                    >
                      {n}
                    </button>
                  )
                })}
              </div>
              <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.fields.gpuCountHint')}</span>
              {gpuCount > 1 ? (
                <span className="block text-xs leading-4 text-enterprise-muted">{t('deployments.sizing.multiCardFirstLoad')}</span>
              ) : null}
              {(() => {
                // ADR-0045 decision 5 — interconnect is a frontend label matched
                // on the gpuType; multi-card PCIe pays real TP throughput.
                const ic = interconnectForGpuType(effectiveGpuType)
                if (!ic) return null
                return (
                  <span className="flex flex-wrap items-center gap-1.5 text-xs leading-4 text-enterprise-muted">
                    <Badge variant="secondary" className="font-mono text-xs uppercase">{ic === 'nvlink' ? 'NVLink' : 'PCIe'}</Badge>
                    {ic === 'pcie' && gpuCount > 1 ? <span>{t('deployments.sizing.pcieWarning')}</span> : null}
                  </span>
                )
              })()}
            </div>
          </div>

          {plan && (
            <div className="flex justify-end">
              <Button size="sm" variant="outline" onClick={() => setStep(4)} className="text-xs">{t('deployments.sizingPreview.continue')}</Button>
            </div>
          )}

          {/* Skip preview as ghost under Expert only */}
          {expertMode && !plan && modelId.trim() && versionId.trim() && effectiveGpuType ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-enterprise-border pt-3">
              <span className="text-xs text-enterprise-muted">{t('deployments.sizing.advanced')}</span>
              <Button size="sm" variant="ghost" onClick={() => create.mutate()} loading={create.isPending} className="text-xs border border-enterprise-border">
                {t('deployments.sizing.skipPreview')}
              </Button>
              <span className="text-xs text-enterprise-muted max-w-[50ch]">{t('deployments.sizing.skipPreviewHint')}</span>
            </div>
          ) : null}
          {!expertMode && !plan && modelId.trim() && versionId.trim() ? (
            <p className="text-xs text-enterprise-subtle">{t('deployments.sizingPreview.expertSkip')}</p>
          ) : null}

          {planErr && <ListError message={planErr} onRetry={handlePlan} />}
          {catalogQ.isError && (
            <ListError message={formatApiError(catalogQ.error, t('deployments.error.gpuCatalogFailed'))} onRetry={() => catalogQ.refetch()} />
          )}
        </>
      )}
    </div>
  )
}


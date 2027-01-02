import { useQueries } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { shortId } from '@/lib/unwrap'
import { formatPrice } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { useOrg } from '@/stores/org'
import { fetchReservedOptions, quoteReservedEndpoint, reservedEndpointKeys } from '@/lib/resources/reservedEndpoints'
import { lowestUsageFrom } from '@/lib/reservedMenu'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { ListError } from '@/components/ui/list-row'
import { Skeleton } from '@/components/ui/skeleton'
import { explainError } from '@/lib/error-taxonomy'
import { useTranslation } from 'react-i18next'
import { DedicatedBadgePill } from '@/components/DedicatedBadgeCard'
import type { DedicatedProfilePublicSummary } from '@/types/api'
import type { DeployWizard } from './useDeployWizard'

export function StepPickModel({ w }: { w: DeployWizard }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const {
    setStep,
    modelId,
    setModelId,
    setVersionId,
    modelsQ,
    models,
    selectedModel,
    canShowStep2,
    handleModelSelect,
  } = w

  const priceHints = useQueries({
    queries: models.map((model) => {
      const id = model.id
      const versionId = model.defaultVersionId ?? ''
      return {
        queryKey: reservedEndpointKeys.modelPriceHint(activeOrgId, id, versionId),
        queryFn: async (): Promise<{ priceCents: number | 'unavailable'; dedicated?: DedicatedProfilePublicSummary } | null> => {
          if (!activeOrgId || !versionId) return null
          const menu = await fetchReservedOptions(activeOrgId, { modelId: id, versionId })
          const usage = lowestUsageFrom(menu)
          if (!usage) return { priceCents: 'unavailable', dedicated: menu.dedicated }
          const declaration = 'speedTps' in usage
            ? {
                modelId: id,
                versionId,
                speedTps: usage.speedTps,
                contextLength: usage.contextLength,
                peakConcurrency: usage.peakConcurrency,
              }
            : {
                modelId: id,
                versionId,
                speedRtf: usage.speedRtf,
                peakConcurrency: usage.peakConcurrency,
              }
          const quote = await quoteReservedEndpoint(activeOrgId, declaration)
          if (!quote.sellable) return { priceCents: 'unavailable', dedicated: menu.dedicated }
          const dayPrice =
            quote.tiers.find((tier) => tier.duration === 'day' && tier.availability !== 'unavailable')?.priceCents ?? 'unavailable'
          return { priceCents: dayPrice, dedicated: quote.dedicated ?? menu.dedicated }
        },
        enabled: !!activeOrgId && !!versionId,
        retry: false,
        refetchOnWindowFocus: false,
        staleTime: 5 * 60_000,
      }
    }),
  })

  return (
    <div className="space-y-3">
      {modelsQ.isLoading ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {[0,1,2,3].map((i) => <Skeleton key={i} variant="pulse" className="h-20" />)}
        </div>
      ) : models.length === 0 ? (
        <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
          <p className="text-xs text-enterprise-muted">{t('deployments.pickModel.empty')}</p>
          <Link to="/models" className="mt-2 inline-flex min-h-7 items-center text-xs text-enterprise-indigo hover:text-enterprise-indigo/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.pickModel.goToModels')}</Link>
        </div>
      ) : (
        <fieldset className="grid min-w-0 gap-2 sm:grid-cols-2">
          <legend className="sr-only">{t('deployments.aria.selectModel')}</legend>
          {models.map((model, idx) => {
            const id = model.id
            const isSelected = modelId === id
            const priceQuery = priceHints[idx]
            const pricePending = !!model.defaultVersionId && !!priceQuery?.isPending
            const priceCheckFailed = !!model.defaultVersionId && !!priceQuery?.isError
            const stateLabel = humanStateLabel(model.lifecycleState, { t }).label
            const inputId = `deploy-model-${idx}`
            return (
              <div key={id} className="relative">
                <input
                  id={inputId}
                  type="radio"
                  name="deploy-model"
                  value={id}
                  checked={isSelected}
                  onChange={() => handleModelSelect(id)}
                  aria-label={`${model.name} ${shortId(id)} ${stateLabel}`}
                  className="peer sr-only"
                />
                <label
                  htmlFor={inputId}
                  className={`flex flex-col rounded-none border p-3 pr-12 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-enterprise-indigo peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-enterprise-bg motion-reduce:transition-none cursor-pointer ${isSelected ? 'border-enterprise-indigo bg-enterprise-surface ring-2 ring-enterprise-indigo ring-offset-2 ring-offset-enterprise-bg' : 'border-enterprise-border bg-enterprise-surface hover:border-enterprise-dim hover:bg-enterprise-raised'}`}
                >
                  <div className="flex items-start justify-between gap-2 pr-6">
                    <span className="truncate font-mono text-sm font-medium leading-none text-enterprise-text">{model.name}</span>
                    <Badge variant={stateBadge(model.lifecycleState)} className="shrink-0 whitespace-nowrap font-mono text-xs">{stateLabel}</Badge>
                  </div>
                  <div className="mt-1 font-mono text-xs text-enterprise-muted">{shortId(id)}</div>
                  <DedicatedBadgePill dedicated={priceQuery?.data?.dedicated} className="mt-2 self-start" />
                  <span className="mt-2 block text-xs leading-5 text-enterprise-muted">
                    {pricePending
                      ? t('deployments.pickModel.priceLoading')
                      : priceCheckFailed
                        ? t('deployments.pickModel.priceCheckFailed')
                        : priceQuery?.data?.priceCents === 'unavailable'
                          ? t('deployments.pickModel.priceUnavailable')
                          : typeof priceQuery?.data?.priceCents === 'number'
                            ? t('deployments.pickModel.priceFromDay', { price: formatPrice(priceQuery.data.priceCents / 100, { locale }) })
                            : t('deployments.pickModel.priceAfterVersion')}
                  </span>
                  {selectedModel && isSelected ? <span className="mt-2 inline-flex self-start rounded-full bg-enterprise-indigo px-2 py-0.5 font-mono text-xs font-semibold text-white">{t('deployments.pickModel.selected')}</span> : null}
                  <span className="mt-3 inline-flex w-full items-center justify-center rounded-full border border-enterprise-border bg-enterprise-bg px-4 py-1.5 text-xs font-medium text-enterprise-text group-hover:border-enterprise-dim group-hover:bg-enterprise-raised" aria-hidden="true">
                    {t('deployments.selectModel')}
                  </span>
                </label>
                {priceCheckFailed ? (
                  <Button type="button" size="sm" variant="ghost" onClick={() => void priceQuery?.refetch()} className="mt-1 h-6 px-2 text-xs">
                    {t('deployments.pickModel.priceRetry')}
                  </Button>
                ) : null}
                <CopyableId id={id} len={0} className="absolute right-2 top-2" />
              </div>
            )
          })}
        </fieldset>
      )}
      {modelsQ.isError ? <ListError message={explainError(modelsQ.error, { scope: 'models', fallback: t('deployments.error.loadModelsFailed'), t }).message} onRetry={() => modelsQ.refetch()} /> : null}
      {w.expertMode ? (
      <details open className="rounded-none border border-enterprise-border bg-enterprise-bg px-3 py-2">
        <summary className="cursor-pointer list-none text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.pickModel.expert')}</summary>
        <div className="mt-3 flex gap-2">
          <Input value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); }} onKeyDown={(e) => { if (e.key === 'Enter' && modelId.trim()) setStep(2); }} placeholder={t('deployments.placeholders.selectOrPaste')} className="flex-1 font-mono text-xs" aria-label={t('deployments.aria.expertModelId')} />
          <Select value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); if (e.target.value) setStep(2); else setStep(1); }} className="w-36 shrink-0 font-mono text-xs" aria-label={t('deployments.aria.selectModel')}>
            <option value="">{modelsQ.isLoading ? t('common.loading') : t('deployments.sizing.selectPlaceholder')}</option>
            {models.map((m) => {
              const mr = m as unknown as Record<string, unknown>
              return <option key={String(mr.id ?? mr.name ?? '')} value={String(mr.id ?? '')}>{`${String(mr.name ?? String(mr.id ?? '—'))} · ${shortId(mr.id)}`}</option>
            })}
          </Select>
        </div>
      </details>
      ) : null}
      {modelId && canShowStep2 ? (
        <div className="flex justify-end">
          <Button size="sm" variant="ghost" onClick={() => setStep(2)} className="text-xs">{t('deployments.pickModel.next')}</Button>
        </div>
      ) : null}
    </div>
  )
}

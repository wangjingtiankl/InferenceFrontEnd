import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { ListError } from '@/components/ui/list-row'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatPrice } from '@/lib/format'
import { formatDeclaredSpec } from '@/lib/declaredSpec'
import { ProjectSelect } from '@/components/ProjectSelect'
import type { DeployWizard } from './useDeployWizard'
import type { DeploymentsList } from './useDeploymentsList'

export function StepDeployConfig({ w, list }: { w: DeployWizard; list: DeploymentsList['list'] }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const {
    setStep,
    modelId,
    versionId,
    name,
    setName,
    reservedDuration,
    setReservedDuration,
    reservedSellable,
    projectId,
    setProjectId,
    deployErr,
    create,
    canShowStep3,
    canShowStep4,
  } = w

  // The tier the purchase would buy — its price IS the bill (preview ≡ bill).
  const selectedTier = reservedSellable?.tiers.find((tier) => tier.duration === reservedDuration) ?? null

  return (
    <div className="space-y-4">
      {!canShowStep4 ? (
        <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-4">
          <p className="text-xs text-enterprise-muted">
            {t('deployments.deployConfig.quoteRequired')}
          </p>
        </div>
      ) : null}
      <div className={`grid gap-3 md:grid-cols-2 ${!canShowStep4 ? 'pointer-events-none opacity-50' : ''}`}>
        <div className="space-y-1.5">
          <Label htmlFor="dep-name">{t('deployments.deployConfig.nameLabel')}</Label>
          <Input id="dep-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('deployments.deployConfig.namePlaceholder')} disabled={!canShowStep4} />
          <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.deployConfig.nameHint')}</span>
        </div>
        <div className="space-y-1.5">
          <Label>{t('deployments.deployConfig.promised')}</Label>
          {/* ADR-0052 decision 2: what the endpoint PROMISES — the rungs the
              quote was solved for. No card, no count, no topology: the buyer
              declared usage and gets a promise, not a machine. */}
          <div className="flex items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface px-3 py-2.5 font-mono text-xs">
            <span className="inline-flex items-center gap-1.5 truncate">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-indigo motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
              <span className="truncate">
                {reservedSellable ? formatDeclaredSpec(reservedSellable.echo) : '—'}
              </span>
            </span>
            <Button
              size="sm"
              variant="outline"
              className="ml-auto h-6 shrink-0 px-2 text-xs"
              onClick={() => {
                setStep(3)
                requestAnimationFrame(() => {
                  document.getElementById('deploy-step-3')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                })
              }}
              disabled={!canShowStep3}
            >{t('deployments.deploy.edit')}</Button>
          </div>
          <span className="block text-xs leading-none text-enterprise-muted">
            {t('deployments.deployConfig.promisedHint')}
          </span>
        </div>
      </div>

      {/* ADR-0052: the price surface is FOUR TIERS — duration, all-inclusive
          price and whether the window can be opened right now. No card, no
          band, no unit rate anywhere near it. */}
      {reservedSellable ? (
        <div className="space-y-2">
          <p className="text-sm font-medium text-enterprise-text">{t('deployments.reserved.pricesTitle')}</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-enterprise-muted">
                <th scope="col" className="pb-2 text-left font-medium">{t('deployments.reserved.tierColumn')}</th>
                <th scope="col" className="pb-2 text-right font-medium">{t('deployments.reserved.priceColumn')}</th>
                <th scope="col" className="pb-2 text-right font-medium">{t('deployments.reserved.stateColumn')}</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {reservedSellable.tiers.map((tier) => {
                const selected = tier.duration === reservedDuration
                const buyable = tier.availability !== 'unavailable'
                return (
                  <tr key={tier.duration} className="border-t border-enterprise-border">
                    <th scope="row" className="py-2 text-left font-sans font-normal text-enterprise-text">
                      <Button
                        size="sm"
                        variant={selected ? 'default' : 'outline'}
                        className="h-7 px-3 text-xs"
                        disabled={!buyable}
                        aria-pressed={selected}
                        onClick={() => setReservedDuration(tier.duration)}
                      >
                        {t(`deployments.deployConfig.duration${tier.duration.charAt(0).toUpperCase()}${tier.duration.slice(1)}`)}
                      </Button>
                    </th>
                    <td className="py-2 text-right text-enterprise-text">
                      {formatPrice(tier.priceCents / 100, { locale })}
                    </td>
                    <td className="py-2 text-right">
                      <span className="font-sans text-xs text-enterprise-muted">
                        {t(`deployments.reserved.availability.${tier.availability}`)}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="text-xs leading-5 text-enterprise-muted">{t('deployments.reserved.pricesNote')}</p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-3">
        <span className="pb-2 text-xs leading-4 text-enterprise-muted">{t('deployments.deployConfig.reservedHint')}</span>
        {/* The price IS the tier price: one figure per tier, no unit rate and
            no card anywhere near it (preview ≡ bill — the same number the
            purchase debits). */}
        {selectedTier ? (
          <span className="pb-2 font-mono text-sm leading-4 tabular-nums text-enterprise-text">
            {t('deployments.deployConfig.packagePrice', {
              price: formatPrice(selectedTier.priceCents / 100, { locale }),
            })}
          </span>
        ) : null}
      </div>

      {/* gh #199 — optional client-project attribution on the purchase */}
      <div className={`max-w-md ${!canShowStep4 ? 'pointer-events-none opacity-50' : ''}`}>
        <ProjectSelect id="dep-project" value={projectId} onChange={setProjectId} disabled={!canShowStep4} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={canShowStep4 ? 'default' : 'outline'}
          onClick={() => create.mutate()}
          loading={create.isPending}
          disabled={!modelId.trim() || !versionId.trim() || !canShowStep4}
          aria-describedby={!canShowStep4 ? 'deploy-help' : undefined}
        >
          {t('deployments.deploy.deploy')}
        </Button>
        {!canShowStep4 ? <span id="deploy-help" className="text-xs text-enterprise-muted">{t('deployments.deployConfig.quoteRequired')}</span> : null}
        <Button size="sm" variant="ghost" onClick={() => list.refetch()}>{t('common.refresh')}</Button>
      </div>

      {/* no retry on deployErr — the purchase IS the bring-up (one request); a
          retry after a partial success would create a duplicate deployment. */}
      {deployErr && <ListError message={deployErr} />}
      {create.isSuccess && <div role="status" aria-live="polite" className="rounded-none border border-enterprise-border bg-enterprise-surface p-3 text-xs text-enterprise-text">{t('deployments.deploy.deployed')}</div>}
    </div>
  )
}

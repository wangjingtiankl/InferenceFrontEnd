import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { ListError } from '@/components/ui/list-row'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatPrice } from '@/lib/format'
import { useOrgQuery } from '@/lib/queries'
import { deploymentsKeys } from '@/lib/resources/deployments'
import { fetchReservedPackages } from '@/lib/resources/reservedEndpoints'
import { ProjectSelect } from '@/components/ProjectSelect'
import { planTopology } from './constants'
import type { DeployWizard } from './useDeployWizard'
import type { DeploymentsList } from './useDeploymentsList'

export function StepDeployConfig({ w, list }: { w: DeployWizard; list: DeploymentsList['list'] }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const {
    setStep,
    modelId,
    versionId,
    gpuCount,
    name,
    setName,
    idleTimeout,
    setIdleTimeout,
    billingChoice,
    setBillingChoice,
    meteredAllowed,
    reservedDuration,
    setReservedDuration,
    projectId,
    setProjectId,
    plan,
    planErr,
    deployErr,
    effectiveGpuType,
    create,
    handlePlan,
    canShowStep3,
    canShowStep4,
  } = w

  // ADR-0041 Track B: the reserved package price for the selected band + card
  // count + duration, read from the backend's published list — the same figure
  // the purchase debits (preview ≡ bill). The list is priced per band, so a
  // member card narrows it server-side instead of the console guessing.
  const packagesQ = useOrgQuery(
    deploymentsKeys.reservedPackages({ gpuType: effectiveGpuType, gpuCount }),
    (orgId) => fetchReservedPackages(orgId, { gpuType: effectiveGpuType, gpuCount }),
    { enabled: billingChoice === 'reserved' && effectiveGpuType !== '' && canShowStep4 },
  )
  const packagePriceCents = packagesQ.data?.packages.find((p) => p.duration === reservedDuration)?.priceCents

  return (
    <div className="space-y-4">
      {!canShowStep4 ? (
        <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-4">
          <p className="text-xs text-enterprise-muted">{t('deployments.deployConfig.validatedRequired')}</p>
        </div>
      ) : null}
      <div className={`grid gap-3 md:grid-cols-3 ${!canShowStep4 ? 'pointer-events-none opacity-50' : ''}`}>
        <div className="space-y-1.5">
          <Label htmlFor="dep-name">{t('deployments.deployConfig.nameLabel')}</Label>
          <Input id="dep-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('deployments.deployConfig.namePlaceholder')} disabled={!canShowStep4} />
          <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.deployConfig.nameHint')}</span>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="dep-idle">{t('deployments.deploy.idleLabel')}</Label>
          <Input id="dep-idle" type="number" min={60} max={3600} value={String(idleTimeout)} onChange={(e) => setIdleTimeout(Number(e.target.value) || 300)} disabled={!canShowStep4 || billingChoice === 'reserved'} />
          <span className="block text-xs leading-4 text-enterprise-muted">
            {billingChoice === 'reserved' ? t('deployments.deployConfig.reservedIdleHint') : t('deployments.idleHint', { seconds: idleTimeout })}
          </span>
        </div>
        <div className="space-y-1.5">
          <Label>{t('deployments.deploy.plannedResources')}</Label>
          <div className="flex items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface px-3 py-2.5 font-mono text-xs">
            <span className="inline-flex items-center gap-1.5 truncate">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-indigo motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
              <span className="truncate">{plan ? `${planTopology(plan)} · ${plan.costPreview?.hourlyCostCny != null ? formatPrice(Number(plan.costPreview.hourlyCostCny), { per: 'h', locale }) : '—'}` : `${effectiveGpuType || '—'}×${gpuCount} · ${t('deployments.deploy.manual')}`}</span>
            </span>
            <Button
              size="sm"
              variant="outline"
              className="ml-auto h-6 shrink-0 px-2 text-xs"
              onClick={() => {
                setStep(3)
                requestAnimationFrame(() => {
                  document.getElementById('deploy-step-3')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                  document.getElementById('sizing-gpuType')?.focus()
                })
              }}
              disabled={!canShowStep3}
            >{t('deployments.deploy.edit')}</Button>
          </div>
          <span className="block text-xs leading-none text-enterprise-muted">{plan ? t('deployments.deploy.planned', { gpuType: plan.gpuType, gpuCount: plan.gpuCount }) : t('deployments.deploy.previewRequired')}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="dep-billing">{t('deployments.deployConfig.billingLabel')}</Label>
          <Select id="dep-billing" value={billingChoice} onChange={(e) => setBillingChoice(e.target.value === 'reserved' ? 'reserved' : 'metered')} disabled={!canShowStep4} className="w-auto min-w-[12rem]">
            {/* ADR-0041: metered is operator-roster-gated — non-operators never see
                the option (the 403 is a fallback for stale sessions, not guidance). */}
            {meteredAllowed ? <option value="metered">{t('deployments.deployConfig.billingMetered')}</option> : null}
            <option value="reserved">{t('deployments.deployConfig.billingReserved')}</option>
          </Select>
        </div>
        {billingChoice === 'reserved' ? (
          <div className="space-y-1.5">
            <Label htmlFor="dep-duration">{t('deployments.deployConfig.durationLabel')}</Label>
            <Select id="dep-duration" value={reservedDuration} onChange={(e) => setReservedDuration(e.target.value as typeof reservedDuration)} disabled={!canShowStep4} className="w-auto min-w-[10rem]">
              <option value="day">{t('deployments.deployConfig.durationDay')}</option>
              <option value="week">{t('deployments.deployConfig.durationWeek')}</option>
              <option value="month">{t('deployments.deployConfig.durationMonth')}</option>
              <option value="quarter">{t('deployments.deployConfig.durationQuarter')}</option>
            </Select>
          </div>
        ) : null}
        {billingChoice === 'reserved' ? (
          <span className="pb-2 text-xs leading-4 text-enterprise-muted">{t('deployments.deployConfig.reservedHint')}</span>
        ) : null}
        {billingChoice === 'reserved' && packagePriceCents !== undefined ? (
          <span className="pb-2 font-mono text-sm leading-4 tabular-nums text-enterprise-text">
            {t('deployments.deployConfig.packagePrice', { price: formatPrice(packagePriceCents / 100, { locale }) })}
          </span>
        ) : null}
        {!meteredAllowed ? (
          <span className="pb-2 text-xs leading-4 text-enterprise-muted">{t('deployments.deployConfig.meteredOperatorOnly')}</span>
        ) : null}
      </div>

      {/* gh #199 — optional client-project attribution on the purchase */}
      <div className={`max-w-md ${!canShowStep4 ? 'pointer-events-none opacity-50' : ''}`}>
        <ProjectSelect id="dep-project" value={projectId} onChange={setProjectId} disabled={!canShowStep4} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={plan ? 'default' : 'outline'}
          onClick={() => create.mutate()}
          loading={create.isPending}
          disabled={!modelId.trim() || !versionId.trim() || !effectiveGpuType || !plan}
          title={!plan ? t('deployments.deploy.needsPreviewTitle') : undefined}
          aria-describedby={!plan ? 'deploy-help' : undefined}
        >
          {plan ? t('deployments.deploy.deploy') : t('deployments.deploy.deployNeedsPreview')}
        </Button>
        {!plan ? <span id="deploy-help" className="sr-only">{t('deployments.deploy.validatedRequiredHint')}</span> : null}
        {!plan ? <span className="text-xs text-enterprise-muted">{t('deployments.deploy.validatedRequired')}</span> : null}
        <Button size="sm" variant="ghost" onClick={() => list.refetch()}>{t('common.refresh')}</Button>
      </div>

      {/* no retry on deployErr — create.mutate() is create+start in one shot; a retry after a
          partial success would create a duplicate deployment. planErr stays retryable (idempotent). */}
      {deployErr && <ListError message={deployErr} />}
      {create.isSuccess && <div role="status" aria-live="polite" className="rounded-none border border-enterprise-border bg-enterprise-surface p-3 text-xs text-enterprise-text">{t('deployments.deploy.deployed')}</div>}
      {planErr && !plan ? <ListError message={planErr} onRetry={handlePlan} /> : null}
    </div>
  )
}


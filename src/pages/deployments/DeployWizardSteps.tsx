import { Link, useSearchParams } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { shortId } from '@/lib/unwrap'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { ListError } from '@/components/ui/list-row'
import { Skeleton } from '@/components/ui/skeleton'
import { StepShell } from '@/components/StepShell'
import { formatApiError } from '@/lib/api'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { GpuSelectCards } from '@/components/GpuSelectCards'
import { resolveGpuBand } from '@/lib/gpuBands'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatPrice } from '@/lib/format'
import { QuoteForm } from './QuoteForm'
import { CARD_COUNTS, interconnectForGpuType, planTopology } from './constants'
import type { DeployWizard } from './useDeployWizard'
import type { DeploymentsList } from './useDeploymentsList'

function GpuSelectCard({ w }: { w: DeployWizard }) {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const { activeOrgId } = useOrg()
  const { effectiveGpuType, setGpuType } = w

  if (!(searchParams.get('selectGpu') === '1' && activeOrgId)) return null

  return (
    <section id="gpu-select" className="rounded-none border border-enterprise-indigo/30 bg-enterprise-surface px-4 py-4">
      <h3 className="text-sm font-semibold text-enterprise-text">{t('deployments.gpuSelect.title')}</h3>
      <p className="mt-1 text-sm leading-6 text-enterprise-muted">{t('deployments.gpuSelect.subtitle')}</p>
      <div className="mt-3">
        <GpuSelectCards selectedGpuType={effectiveGpuType} onSelect={setGpuType} />
      </div>
    </section>
  )
}

function StepPickModel({ w }: { w: DeployWizard }) {
  const { t } = useTranslation()
  const {
    setStep,
    modelId,
    setModelId,
    setVersionId,
    setPlan,
    modelsQ,
    models,
    selectedModel,
    canShowStep2,
    handleModelSelect,
  } = w

  return (
    <div className="space-y-3">
      {modelsQ.isLoading ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {[0,1,2,3].map((i) => <Skeleton key={i} variant="pulse" className="h-20" />)}
        </div>
      ) : models.length === 0 ? (
        <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
          <p className="text-xs text-enterprise-muted">{t('deployments.pickModel.empty')}</p>
          <Link to="/models" className="mt-2 inline-flex text-xs text-enterprise-indigo hover:text-enterprise-indigo/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.pickModel.goToModels')}</Link>
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={t('deployments.aria.selectModel')}>
          {models.map((m, idx) => {
            const mr = m as unknown as Record<string, unknown>
            const id = String(mr.id ?? '')
            const isSelected = modelId === id
            const selectedIdx = models.findIndex((mm) => String((mm as unknown as Record<string, unknown>).id ?? '') === modelId)
            const rovingTabIndex = isSelected ? 0 : selectedIdx === -1 ? (idx === 0 ? 0 : -1) : -1
            return (
              <div
                key={id}
                role="radio"
                aria-checked={isSelected}
                aria-label={`${String(mr.name ?? id)} ${shortId(id)} ${String(mr.lifecycleState ?? '')}`}
                onClick={() => handleModelSelect(id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    handleModelSelect(id)
                    return
                  }
                  if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
                    e.preventDefault()
                    const group = (e.currentTarget as HTMLElement).closest('[role="radiogroup"]')
                    if (!group) return
                    const items = Array.from(group.querySelectorAll('[role="radio"]')) as HTMLElement[]
                    const curIdx = items.indexOf(e.currentTarget as HTMLElement)
                    let nextIdx = curIdx
                    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (curIdx + 1) % items.length
                    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (curIdx - 1 + items.length) % items.length
                    else if (e.key === 'Home') nextIdx = 0
                    else if (e.key === 'End') nextIdx = items.length - 1
                    const next = items[nextIdx]
                    if (next) next.focus()
                  }
                }}
                tabIndex={rovingTabIndex}
                className={`flex flex-col rounded-none border p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg cursor-pointer motion-reduce:transition-none ${isSelected ? 'border-enterprise-indigo bg-enterprise-surface ring-2 ring-enterprise-indigo ring-offset-2 ring-offset-enterprise-bg' : 'border-enterprise-border bg-enterprise-surface hover:border-enterprise-dim hover:bg-enterprise-raised'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-sm font-medium leading-none text-enterprise-text truncate">{String(mr.name ?? id)}</span>
                  <Badge variant={stateBadge(String(mr.lifecycleState ?? 'secondary'))} className="shrink-0 font-mono text-xs">{String(mr.lifecycleState ?? '—')}</Badge>
                </div>
                <div className="mt-1 flex items-center gap-2 font-mono text-xs text-enterprise-muted">
                  <span>{shortId(id)}</span>
                  <span aria-hidden="true">·</span>
                  <CopyableId id={mr.id} />
                </div>
                {selectedModel && isSelected ? <span className="mt-2 inline-flex rounded-full bg-enterprise-indigo px-2 py-0.5 font-mono text-xs font-semibold text-white">{t('deployments.pickModel.selected')}</span> : null}
                <span className="mt-3 inline-flex w-full items-center justify-center rounded-full border border-enterprise-border bg-enterprise-bg px-4 py-1.5 text-xs font-medium text-enterprise-text group-hover:border-enterprise-dim group-hover:bg-enterprise-raised" aria-hidden="true">
                  {t('deployments.selectModel')}
                </span>
              </div>
            )
          })}
        </div>
      )}
      {modelsQ.isError ? <ListError message={formatApiError(modelsQ.error, t('deployments.error.loadModelsFailed'))} onRetry={() => modelsQ.refetch()} /> : null}
      {/* Expert hidden original controls */}
      <details className="rounded-none border border-enterprise-border bg-enterprise-bg px-3 py-2">
        <summary className="cursor-pointer list-none text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.pickModel.expert')}</summary>
        <div className="mt-3 flex gap-2">
          <Input value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); setPlan(null); if (e.target.value) setStep(2); else setStep(1); }} placeholder={t('deployments.placeholders.selectOrPaste')} className="flex-1 font-mono text-xs" aria-label={t('deployments.aria.expertModelId')} />
          <Select value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); setPlan(null); if (e.target.value) setStep(2); else setStep(1); }} className="w-36 shrink-0 font-mono text-xs" aria-label={t('deployments.aria.selectModel')}>
            <option value="">{modelsQ.isLoading ? t('common.loading') : t('deployments.sizing.selectPlaceholder')}</option>
            {models.map((m) => {
              const mr = m as unknown as Record<string, unknown>
              return <option key={String(mr.id ?? mr.name ?? '')} value={String(mr.id ?? '')}>{String(mr.name ?? String(mr.id ?? '—'))} <span aria-hidden="true">·</span> {shortId(mr.id)}</option>
            })}
          </Select>
        </div>
      </details>
      {modelId && canShowStep2 ? (
        <div className="flex justify-end">
          <Button size="sm" variant="ghost" onClick={() => setStep(2)} className="text-xs">{t('deployments.pickModel.next')}</Button>
        </div>
      ) : null}
    </div>
  )
}

function StepPickVersion({ w }: { w: DeployWizard }) {
  const { t } = useTranslation()
  const {
    setStep,
    modelId,
    versionId,
    setVersionId,
    versionFilter,
    setVersionFilter,
    versionsQ,
    availableVersions,
    filteredAvailableVersions,
    canShowStep2,
    canShowStep3,
    handleVersionSelect,
  } = w

  return (
    <div className="space-y-3">
      {!modelId.trim() ? (
        <p className="text-xs text-enterprise-subtle">{t('deployments.pickVersion.selectModelFirst')}</p>
      ) : versionsQ.isLoading ? (
        <div className="flex flex-wrap gap-2">
          {[0,1,2].map((i) => <Skeleton key={i} variant="pulse" className="h-7 w-20 rounded-full" />)}
        </div>
      ) : availableVersions.length === 0 ? (
        <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-4 text-center">
          <p className="text-xs text-enterprise-muted">{t('deployments.pickVersion.noAvailable')}</p>
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            <Input value={versionFilter} onChange={(e) => setVersionFilter(e.target.value)} placeholder={t('deployments.pickVersion.filterPlaceholder')} className="max-w-sm font-mono text-xs" aria-label={t('deployments.aria.filterVersions')} disabled={!canShowStep2} />
            {versionFilter ? <Button size="sm" variant="ghost" onClick={() => setVersionFilter('')} className="text-xs">{t('deployments.pickVersion.clear')}</Button> : null}
          </div>
          <div className="flex flex-wrap gap-3" role="radiogroup" aria-label={t('deployments.aria.selectVersion')}>
            {filteredAvailableVersions.map((v) => {
              const vr = v as unknown as Record<string, unknown>
              const id = String(vr.id ?? '')
              const isSelected = versionId === id
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={`${shortId(id)} ${String(vr.lifecycleState ?? '')}`}
                  onClick={() => handleVersionSelect(id)}
                  disabled={!canShowStep2}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg disabled:opacity-50 disabled:pointer-events-none motion-reduce:transition-none ${isSelected ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:border-enterprise-dim hover:bg-enterprise-raised hover:text-enterprise-text'}`}
                >
                  <span>{shortId(id)}</span>
                  {vr.tag ? <span className={`rounded-full px-1.5 py-0.5 text-xs ${isSelected ? 'bg-white/20 text-white' : 'bg-enterprise-border text-enterprise-muted'}`}>{String(vr.tag)}</span> : null}
                  <span className={`h-1.5 w-1.5 rounded-full ${isSelected ? 'bg-enterprise-inverse' : 'bg-enterprise-success'}`} aria-hidden="true" />
                </button>
              )
            })}
          </div>
          {filteredAvailableVersions.length === 0 ? <p className="text-xs text-enterprise-muted">{t('deployments.pickVersion.noMatch', { query: versionFilter })}</p> : null}
          <p className="text-xs leading-none text-enterprise-muted">{t('deployments.pickVersion.availableOnly')}</p>
        </>
      )}
      {versionsQ.isError ? <ListError message={formatApiError(versionsQ.error, t('deployments.error.loadVersionsFailed'))} onRetry={() => versionsQ.refetch()} /> : null}
      <details className="rounded-none border border-enterprise-border bg-enterprise-bg px-3 py-2">
        <summary className="cursor-pointer list-none text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.pickVersion.expert')}</summary>
        <div className="mt-3 flex gap-2">
          <Input value={versionId} onChange={(e) => setVersionId(e.target.value)} placeholder={t('deployments.placeholders.availableVersion')} className="flex-1 font-mono text-xs" disabled={!modelId} aria-label={t('deployments.aria.expertVersionId')} />
          <Select value={versionId} onChange={(e) => setVersionId(e.target.value)} className="w-36 shrink-0 font-mono text-xs" disabled={!modelId || versionsQ.isLoading} aria-label={t('deployments.aria.selectVersion')}>
            <option value="">{!modelId ? t('deployments.sizing.pickModelFirst') : versionsQ.isLoading ? t('common.loading') : availableVersions.length ? t('deployments.placeholders.availableOption') : t('deployments.sizing.noAvailableVersions')}</option>
            {availableVersions.map((v) => {
              const vr = v as unknown as Record<string, unknown>
              return <option key={String(vr.id ?? '')} value={String(vr.id ?? '')}>{shortId(vr.id)} <span aria-hidden="true">·</span> {String(vr.lifecycleState ?? '—')}</option>
            })}
          </Select>
        </div>
      </details>
      {versionId && canShowStep3 ? (
        <div className="flex justify-end">
          <Button size="sm" variant="ghost" onClick={() => setStep(3)} className="text-xs">{t('deployments.pickVersion.next')}</Button>
        </div>
      ) : null}
    </div>
  )
}

function StepSizing({ w }: { w: DeployWizard }) {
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
                  const bandRate = band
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

function StepDeployConfig({ w, list }: { w: DeployWizard; list: DeploymentsList['list'] }) {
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
    plan,
    planErr,
    deployErr,
    effectiveGpuType,
    create,
    handlePlan,
    canShowStep3,
    canShowStep4,
  } = w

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
        {!meteredAllowed ? (
          <span className="pb-2 text-xs leading-4 text-enterprise-muted">{t('deployments.deployConfig.meteredOperatorOnly')}</span>
        ) : null}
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

export function DeployWizardSteps({ w, list }: { w: DeployWizard; list: DeploymentsList['list'] }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const {
    expertMode,
    step,
    setStep,
    modelId,
    versionId,
    name,
    plan,
    versions,
    selectedModel,
    canShowStep2,
    canShowStep3,
    canShowStep4,
    create,
  } = w

  // 折叠摘要行的内容 — 每步完成后带在 row 右侧（mono，可截断）
  const modelSummary = modelId.trim()
    ? `${String((selectedModel as unknown as Record<string, unknown> | null)?.name ?? shortId(modelId))} · ${shortId(modelId)}`
    : undefined
  const selectedVersion = versionId
    ? versions.find((v) => String((v as unknown as Record<string, unknown>).id ?? '') === versionId)
    : undefined
  const versionTag = selectedVersion ? String((selectedVersion as unknown as Record<string, unknown>).tag ?? '') : ''
  const versionSummary = versionId.trim() ? `${shortId(versionId)}${versionTag ? ` · ${versionTag}` : ''}` : undefined
  const planSummary = plan
    ? `${planTopology(plan)} · ${plan.costPreview?.hourlyCostCny != null ? formatPrice(Number(plan.costPreview.hourlyCostCny), { per: 'h', locale }) : '—'}`
    : undefined
  const createdName = create.isSuccess
    ? String((create.data as unknown as Record<string, unknown> | undefined)?.name ?? '')
    : ''
  const deploySummary = name.trim() || createdName || undefined

  // 专家模式 — 同一套 StepShell 内容全部展开，去掉折叠交互与步骤门控；
  // 向导模式 — 标准手风琴，一次只展开当前步。内容模型唯一，交互双态。
  const expandAll = expertMode

  return (
    <>
      <GpuSelectCard w={w} />

      <div className="space-y-3">
        <StepShell
          n={1}
          title={t('deployments.wizard.pickModel')}
          desc={t('deployments.pickModel.desc')}
          current={expandAll || step === 1}
          done={!!modelId.trim()}
          unlocked
          summary={modelSummary}
          lockedHint={t('deployments.wizard.locked')}
          onOpen={() => setStep(1)}
          idPrefix="deploy-step"
        >
          <StepPickModel w={w} />
        </StepShell>
        <StepShell
          n={2}
          title={t('deployments.wizard.pickVersion')}
          desc={t('deployments.pickVersion.desc')}
          current={expandAll || step === 2}
          done={!!versionId.trim()}
          unlocked={expandAll || canShowStep2}
          summary={versionSummary}
          lockedHint={t('deployments.wizard.locked')}
          onOpen={() => setStep(2)}
          idPrefix="deploy-step"
        >
          <StepPickVersion w={w} />
        </StepShell>
        <StepShell
          n={3}
          title={t('deployments.wizard.sizing')}
          desc={t('deployments.sizingPreview.desc')}
          current={expandAll || step === 3}
          done={!!plan}
          unlocked={expandAll || canShowStep3}
          summary={planSummary}
          lockedHint={t('deployments.wizard.locked')}
          onOpen={() => setStep(3)}
          idPrefix="deploy-step"
        >
          <StepSizing w={w} />
        </StepShell>
        <StepShell
          n={4}
          title={t('deployments.wizard.deploy')}
          desc={t('deployments.deployConfig.desc')}
          current={expandAll || step === 4}
          done={create.isSuccess}
          unlocked={expandAll || canShowStep4}
          summary={deploySummary}
          lockedHint={t('deployments.wizard.locked')}
          onOpen={() => setStep(4)}
          idPrefix="deploy-step"
        >
          <StepDeployConfig w={w} list={list} />
        </StepShell>
      </div>
    </>
  )
}

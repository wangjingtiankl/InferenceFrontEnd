import { Link, useSearchParams } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { shortId } from '@/lib/unwrap'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { GpuSelectCards } from '@/components/GpuSelectCards'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatPrice } from '@/lib/format'
import { QuoteForm } from './QuoteForm'
import type { DeployWizard } from './useDeployWizard'
import type { DeploymentsList } from './useDeploymentsList'

function WizardProgress({ w }: { w: DeployWizard }) {
  const { t } = useTranslation()
  const { step, canShowStep2, canShowStep3, canShowStep4 } = w

  return (
    <div className="flex items-center gap-0 font-mono text-xs" aria-label={t('deployments.wizard.progressAria')}>
      <div className="flex flex-col items-center gap-1 flex-1 min-w-0">
        <span
          className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-semibold shrink-0 ${
            step === 1
              ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
              : step > 1
                ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
                : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'
          }`}
          aria-current={step === 1 ? 'step' : undefined}
        >
          {step > 1 ? '✓' : '1'}
        </span>
        <span className={`text-center ${step === 1 ? 'text-enterprise-text font-medium' : 'text-enterprise-muted'}`}>{t('deployments.wizard.pickModel')}</span>
      </div>
      <div className={`h-px flex-1 mx-1 sm:mx-2 ${step > 1 ? 'bg-enterprise-indigo' : 'bg-enterprise-border'}`} aria-hidden="true" />
      <div className={`flex flex-col items-center gap-1 flex-1 min-w-0 ${!canShowStep2 && step < 2 ? 'opacity-60' : ''}`}>
        <span
          className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-semibold shrink-0 ${
            step === 2
              ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
              : step > 2
                ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
                : !canShowStep2
                  ? 'border-enterprise-border bg-enterprise-bg text-enterprise-subtle opacity-60'
                  : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'
          }`}
          aria-current={step === 2 ? 'step' : undefined}
        >
          {step > 2 ? '✓' : '2'}
        </span>
        <span className={`text-center ${step === 2 ? 'text-enterprise-text font-medium' : 'text-enterprise-muted'}`}>{t('deployments.wizard.pickVersion')}</span>
      </div>
      <div className={`h-px flex-1 mx-1 sm:mx-2 ${step > 2 ? 'bg-enterprise-indigo' : 'bg-enterprise-border'}`} aria-hidden="true" />
      <div className={`flex flex-col items-center gap-1 flex-1 min-w-0 ${!canShowStep3 && step < 3 ? 'opacity-60' : ''}`}>
        <span
          className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-semibold shrink-0 ${
            step === 3
              ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
              : step > 3
                ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
                : !canShowStep3
                  ? 'border-enterprise-border bg-enterprise-bg text-enterprise-subtle opacity-60'
                  : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'
          }`}
          aria-current={step === 3 ? 'step' : undefined}
        >
          {step > 3 ? '✓' : '3'}
        </span>
        <span className={`text-center ${step === 3 ? 'text-enterprise-text font-medium' : 'text-enterprise-muted'}`}>{t('deployments.wizard.sizing')}</span>
      </div>
      <div className={`h-px flex-1 mx-1 sm:mx-2 ${step > 3 ? 'bg-enterprise-indigo' : 'bg-enterprise-border'}`} aria-hidden="true" />
      <div className={`flex flex-col items-center gap-1 flex-1 min-w-0 ${!canShowStep4 && step < 4 ? 'opacity-60' : ''}`}>
        <span
          className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-semibold shrink-0 ${
            step === 4
              ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
              : step > 4
                ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
                : !canShowStep4
                  ? 'border-enterprise-border bg-enterprise-bg text-enterprise-subtle opacity-60'
                  : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'
          }`}
          aria-current={step === 4 ? 'step' : undefined}
        >
          {step > 4 ? '✓' : '4'}
        </span>
        <span className={`text-center ${step === 4 ? 'text-enterprise-text font-medium' : 'text-enterprise-muted'}`}>{t('deployments.wizard.deploy')}</span>
      </div>
      {canShowStep4 ? <span className="ml-2 hidden text-enterprise-success sm:inline">{t('deployments.wizard.validated')}</span> : null}
    </div>
  )
}

function GpuSelectCard({ w }: { w: DeployWizard }) {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const { activeOrgId } = useOrg()
  const { effectiveGpuType, setGpuType } = w

  if (!(searchParams.get('selectGpu') === '1' && activeOrgId)) return null

  return (
    <Card className="border-[#6366F1]/30" id="gpu-select">
      <CardHeader>
        <CardTitle>{t('deployments.gpuSelect.title')}</CardTitle>
        <CardDescription>{t('deployments.gpuSelect.subtitle')}</CardDescription>
      </CardHeader>
      <CardContent>
        <GpuSelectCards selectedGpuType={effectiveGpuType} onSelect={setGpuType} />
      </CardContent>
    </Card>
  )
}

function ExpertForms({ w, list }: { w: DeployWizard; list: DeploymentsList['list'] }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const {
    modelId,
    setModelId,
    versionId,
    setVersionId,
    setPlan,
    gpuCount,
    setGpuCount,
    name,
    setName,
    idleTimeout,
    setIdleTimeout,
    plan,
    planErr,
    deployErr,
    planLoading,
    catalogQ,
    modelsQ,
    versionsQ,
    gpus,
    effectiveGpuType,
    models,
    versions,
    availableVersions,
    create,
    handlePlan,
    setGpuType,
  } = w

  return (
    <>
      {/* Expert flat form — original grid md:grid-cols-4 */}
      <Card>
        <CardHeader>
          <CardTitle>{t('deployments.sizing.title')}</CardTitle>
          <CardDescription>{t('deployments.sizing.desc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="dep-modelId">{t('deployments.sizing.modelId')}</Label>
              <div className="flex gap-2">
                <Input id="dep-modelId" value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); setPlan(null); }} placeholder={t('deployments.placeholders.selectOrPaste')} className="flex-1 font-mono text-xs" />
                <Select value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); setPlan(null); }} className="w-36 shrink-0 font-mono text-xs" aria-label={t('deployments.aria.selectModel')}>
                  <option value="">{modelsQ.isLoading ? t('common.loading') : t('deployments.sizing.selectPlaceholder')}</option>
                  {models.map((m) => {
                    const mr = m as unknown as Record<string, unknown>
                    return <option key={String(mr.id ?? mr.name ?? '')} value={String(mr.id ?? '')}>{String(mr.name ?? String(mr.id ?? '—'))} <span aria-hidden="true">·</span> {shortId(mr.id)}</option>
                  })}
                </Select>
              </div>
              <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.sizing.required')}</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dep-versionId">{t('deployments.sizing.version')}</Label>
              <div className="flex gap-2">
                <Input id="dep-versionId" value={versionId} onChange={(e) => setVersionId(e.target.value)} placeholder={t('deployments.placeholders.availableVersion')} className="flex-1 font-mono text-xs" disabled={!modelId} />
                <Select value={versionId} onChange={(e) => setVersionId(e.target.value)} className="w-36 shrink-0 font-mono text-xs" disabled={!modelId || versionsQ.isLoading} aria-label={t('deployments.aria.selectVersion')}>
                  <option value="">{!modelId ? t('deployments.sizing.pickModelFirst') : versionsQ.isLoading ? t('common.loading') : availableVersions.length ? t('deployments.placeholders.availableOption') : t('deployments.sizing.noAvailableVersions')}</option>
                  {availableVersions.map((v) => {
                    const vr = v as unknown as Record<string, unknown>
                    return <option key={String(vr.id ?? '')} value={String(vr.id ?? '')}>{shortId(vr.id)} <span aria-hidden="true">·</span> {String(vr.lifecycleState ?? '—')}</option>
                  })}
                  {versions.filter((v) => String((v as unknown as Record<string, unknown>).lifecycleState) !== 'available' && (v as unknown as Record<string, unknown>).lifecycleState).length > 0 ? (
                    <optgroup label={t('deployments.otherStates')}>
                      {versions.filter((v) => String((v as unknown as Record<string, unknown>).lifecycleState) !== 'available').map((v) => {
                        const vr = v as unknown as Record<string, unknown>
                        return <option key={String(vr.id ?? '')} value={String(vr.id ?? '')}>{shortId(vr.id)} <span aria-hidden="true">·</span> {String(vr.lifecycleState ?? '—')}</option>
                      })}
                    </optgroup>
                  ) : null}
                </Select>
              </div>
              <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.fields.versionHint')}</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sizing-gpuType">{t('deployments.fields.gpuType')}</Label>
              <Select id="sizing-gpuType" value={effectiveGpuType} onChange={(e) => setGpuType(e.target.value)}>
                {gpus.length === 0 ? <option value="">{catalogQ.isLoading ? t('deployments.fields.loadingCatalog') : t('deployments.fields.noGpuCatalog')}</option> : null}
                {gpus.map((g) => {
                  const gr = g as unknown as Record<string, unknown>
                  return <option key={String(gr.id ?? '')} value={String(gr.id ?? '')}>{String(gr.id ?? '—')} <span aria-hidden="true">·</span> {String(gr.vramMb ?? '—')}MB</option>
                })}
              </Select>
              <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.fields.gpuTypeHint')}</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sizing-gpuCount">{t('deployments.fields.gpuCount')}</Label>
              <Select id="sizing-gpuCount" value={String(gpuCount)} onChange={(e) => setGpuCount(Number(e.target.value))}>
                {[1, 2, 4, 8].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </Select>
              <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.fields.gpuCountHint')}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={plan ? 'outline' : 'default'}
              onClick={handlePlan}
              loading={planLoading}
              disabled={planLoading || !modelId.trim() || !versionId.trim()}
              aria-busy={planLoading || undefined}
            >
              {planLoading ? t('deployments.sizing.fetching') : t('deployments.sizing.preview')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => catalogQ.refetch()}>{t('common.refresh')}</Button>
            {!plan ? <span className="inline-flex items-center text-xs text-enterprise-muted">{t('deployments.sizing.previewHint')}</span> : null}
          </div>

          {plan && (
            <div className="space-y-2 rounded-none border border-enterprise-border bg-enterprise-surface p-4">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-enterprise-text">
                <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo motion-safe:animate-pulse motion-reduce:animate-none" />{plan.gpuType}×{plan.gpuCount}</span>
                <span className="text-enterprise-muted">tp:{plan.tensorParallelSize}</span>
                <span className="text-enterprise-muted">pp:{plan.pipelineParallelSize}</span>
                <span className="text-enterprise-muted" aria-hidden="true">·</span>
                <span>{plan.costPreview?.hourlyCostCny != null ? formatPrice(Number(plan.costPreview.hourlyCostCny), { per: 'h', locale }) : '—'}</span>
                <span className="rounded-full bg-enterprise-success px-2 py-0.5 font-mono text-xs font-semibold text-white">{t('deployments.sizing.validated')}</span>
              </div>
              <div className="text-xs leading-5 text-enterprise-muted">{t('deployments.sizing.deploymentWillUse')}</div>
            </div>
          )}

          {!plan && modelId.trim() && versionId.trim() && effectiveGpuType ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-enterprise-border pt-3">
              <span className="text-xs text-enterprise-muted">{t('deployments.sizing.advanced')}</span>
              <Button size="sm" variant="outline" onClick={() => create.mutate()} loading={create.isPending} className="font-mono text-xs">
                {t('deployments.sizing.skipPreview')}
              </Button>
              <span className="text-xs text-enterprise-muted max-w-[50ch]">{t('deployments.sizing.skipPreviewHint')}</span>
            </div>
          ) : null}

          {planErr && <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">{planErr}</div>}
          {catalogQ.isError && (
            <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">
              {catalogQ.error instanceof Error ? catalogQ.error.message : t('deployments.error.gpuCatalogFailed')}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className={!plan ? 'opacity-80' : undefined}>
        <CardHeader>
          <CardTitle>{t('deployments.deploy.title')}</CardTitle>
          <CardDescription>{t('deployments.deploy.desc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="dep-name">{t('deployments.deployConfig.nameLabel')}</Label>
              <Input id="dep-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('deployments.deployConfig.namePlaceholder')} />
              <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.deployConfig.nameHint')}</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dep-idle">{t('deployments.deploy.idleLabel')}</Label>
              <Input id="dep-idle" type="number" min={60} max={3600} value={String(idleTimeout)} onChange={(e) => setIdleTimeout(Number(e.target.value) || 300)} />
              <span className="block font-mono text-xs leading-4 text-enterprise-muted">{t('deployments.idleHint', { seconds: idleTimeout })}</span>
            </div>
            <div className="space-y-1.5">
              <Label>{t('deployments.deploy.plannedResources')}</Label>
              <div className="flex items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface px-3 py-2.5 font-mono text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo motion-safe:animate-pulse motion-reduce:animate-none" />
                  {plan ? `${plan.gpuType}×${plan.gpuCount} · TP:${plan.tensorParallelSize} PP:${plan.pipelineParallelSize} · ${plan.costPreview?.hourlyCostCny != null ? formatPrice(Number(plan.costPreview.hourlyCostCny), { per: 'h', locale }) : '—'}` : `${effectiveGpuType || '—'}×${gpuCount} · ${t('deployments.deploy.manual')}`}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="ml-auto h-6 px-2 font-mono text-xs"
                  onClick={() => {
                    document.getElementById('sizing-gpuType')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                    document.getElementById('sizing-gpuType')?.focus()
                  }}
                >{t('deployments.deploy.edit')}</Button>
              </div>
              <span className="block text-xs leading-none text-enterprise-muted">{plan ? t('deployments.deploy.planned', { gpuType: plan.gpuType, gpuCount: plan.gpuCount }) : t('deployments.deploy.previewRequired')}</span>
            </div>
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
            {!plan ? <span className="font-mono text-xs text-enterprise-muted">{t('deployments.deploy.validatedRequired')}</span> : null}
            <Button size="sm" variant="ghost" onClick={() => list.refetch()}>{t('common.refresh')}</Button>
          </div>

          {deployErr && <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">{deployErr}</div>}
          {create.isSuccess && <div role="status" aria-live="polite" className="rounded-none border border-enterprise-border bg-enterprise-surface p-3 text-xs text-enterprise-text">{t('deployments.deploy.deployed')}</div>}
        </CardContent>
      </Card>
    </>
  )
}

function StepPickModel({ w }: { w: DeployWizard }) {
  const { t } = useTranslation()
  const {
    step,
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
    <Card id="deploy-step-1" className={step === 1 ? 'border-[#6366F1]/30' : undefined}>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold ${step === 1 ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : modelId ? 'border-enterprise-success bg-enterprise-success text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'}`} aria-hidden="true">1</span>
            <CardTitle>{t('deployments.pickModel.title')}</CardTitle>
          </div>
          {modelId ? <Badge variant="secondary" className="font-mono text-xs">{shortId(modelId)}</Badge> : null}
        </div>
        <CardDescription>{t('deployments.pickModel.desc')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {modelsQ.isLoading ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {[0,1,2,3].map((i) => <div key={i} className="h-20 rounded-none border border-enterprise-border bg-enterprise-surface motion-safe:animate-pulse" aria-hidden="true" />)}
          </div>
        ) : models.length === 0 ? (
          <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
            <p className="font-mono text-xs text-enterprise-muted">{t('deployments.pickModel.empty')}</p>
            <Link to="/models" className="mt-2 inline-flex font-mono text-xs text-enterprise-indigo hover:text-[#6366F1]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.pickModel.goToModels')}</Link>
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
                  <span className="mt-3 inline-flex w-full items-center justify-center rounded-full border border-enterprise-border bg-enterprise-bg px-4 py-1.5 font-mono text-xs font-medium text-enterprise-text group-hover:border-enterprise-dim group-hover:bg-enterprise-raised" aria-hidden="true">
                    {t('deployments.selectModel')}
                  </span>
                </div>
              )
            })}
          </div>
        )}
        {modelsQ.isError ? <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">{modelsQ.error instanceof Error ? modelsQ.error.message : t('deployments.error.loadModelsFailed')}</div> : null}
        {/* Expert hidden original controls */}
        <details className="rounded-none border border-enterprise-border bg-enterprise-bg px-3 py-2">
          <summary className="cursor-pointer list-none font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.pickModel.expert')}</summary>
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
            <Button size="sm" variant="ghost" onClick={() => setStep(2)} className="font-mono text-xs">{t('deployments.pickModel.next')}</Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

function StepPickVersion({ w }: { w: DeployWizard }) {
  const { t } = useTranslation()
  const {
    step,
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
    <Card id="deploy-step-2" className={!canShowStep2 ? 'opacity-60' : step === 2 ? 'border-[#6366F1]/30' : undefined} aria-disabled={!canShowStep2}>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold ${!canShowStep2 ? 'border-enterprise-border bg-enterprise-bg text-enterprise-subtle' : step === 2 ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : versionId ? 'border-enterprise-success bg-enterprise-success text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'}`} aria-hidden="true">2</span>
            <CardTitle>{t('deployments.pickVersion.title')}</CardTitle>
          </div>
          {versionId ? <Badge variant="secondary" className="font-mono text-xs">{shortId(versionId)}</Badge> : null}
        </div>
        <CardDescription>{t('deployments.pickVersion.desc')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {!canShowStep2 ? (
          <p className="font-mono text-xs text-enterprise-subtle">{t('deployments.pickVersion.selectModelFirst')}</p>
        ) : versionsQ.isLoading ? (
          <div className="flex flex-wrap gap-2">
            {[0,1,2].map((i) => <span key={i} className="h-7 w-20 rounded-full border border-enterprise-border bg-enterprise-surface motion-safe:animate-pulse" aria-hidden="true" />)}
          </div>
        ) : availableVersions.length === 0 ? (
          <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-4 text-center">
            <p className="font-mono text-xs text-enterprise-muted">{t('deployments.pickVersion.noAvailable')}</p>
          </div>
        ) : (
          <>
            <div className="flex gap-2">
              <Input value={versionFilter} onChange={(e) => setVersionFilter(e.target.value)} placeholder={t('deployments.pickVersion.filterPlaceholder')} className="max-w-sm font-mono text-xs" aria-label={t('deployments.aria.filterVersions')} disabled={!canShowStep2} />
              {versionFilter ? <Button size="sm" variant="ghost" onClick={() => setVersionFilter('')} className="font-mono text-xs">{t('deployments.pickVersion.clear')}</Button> : null}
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
                    {vr.tag ? <span className={`rounded-full px-1.5 py-0.5 text-xs ${isSelected ? 'bg-[#FAFAFA]/20 text-white' : 'bg-enterprise-border text-enterprise-muted'}`}>{String(vr.tag)}</span> : null}
                    <span className={`h-1.5 w-1.5 rounded-full ${isSelected ? 'bg-enterprise-inverse' : 'bg-enterprise-success'}`} aria-hidden="true" />
                  </button>
                )
              })}
            </div>
            {filteredAvailableVersions.length === 0 ? <p className="font-mono text-xs text-enterprise-muted">{t('deployments.pickVersion.noMatch', { query: versionFilter })}</p> : null}
            <p className="font-mono text-xs leading-none text-enterprise-muted">{t('deployments.pickVersion.availableOnly')}</p>
          </>
        )}
        {versionsQ.isError ? <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">{versionsQ.error instanceof Error ? versionsQ.error.message : t('deployments.error.loadVersionsFailed')}</div> : null}
        <details className="rounded-none border border-enterprise-border bg-enterprise-bg px-3 py-2">
          <summary className="cursor-pointer list-none font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.pickVersion.expert')}</summary>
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
            <Button size="sm" variant="ghost" onClick={() => setStep(3)} className="font-mono text-xs">{t('deployments.pickVersion.next')}</Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

function StepSizing({ w }: { w: DeployWizard }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const {
    step,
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
    <Card id="deploy-step-3" className={!canShowStep3 ? 'opacity-60' : step === 3 ? 'border-[#6366F1]/30' : undefined} aria-disabled={!canShowStep3}>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold ${!canShowStep3 ? 'border-enterprise-border bg-enterprise-bg text-enterprise-subtle' : step === 3 ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : plan ? 'border-enterprise-success bg-enterprise-success text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'}`} aria-hidden="true">3</span>
            <CardTitle>{t('deployments.sizingPreview.title')}</CardTitle>
          </div>
          {plan ? <span className="rounded-full bg-enterprise-success px-2 py-0.5 font-mono text-xs font-semibold text-white">{t('deployments.sizing.validated')}</span> : null}
        </div>
        <CardDescription>{t('deployments.sizingPreview.desc')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!canShowStep3 ? (
          <p className="font-mono text-xs text-enterprise-subtle">{t('deployments.sizingPreview.pickFirst')}</p>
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
              {!plan ? <span className="inline-flex items-center font-mono text-xs text-enterprise-muted">{t('deployments.sizing.previewHint')}</span> : <span className="inline-flex items-center font-mono text-xs text-enterprise-success">{t('deployments.sizingPreview.hintValidated')}</span>}
            </div>

            {plan ? (
              <div className="space-y-2 rounded-none border border-enterprise-border bg-enterprise-surface p-4">
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-enterprise-text">
                  <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />{plan.gpuType}×{plan.gpuCount}</span>
                  <span className="text-enterprise-muted">tp:{plan.tensorParallelSize}</span>
                  <span className="text-enterprise-muted">pp:{plan.pipelineParallelSize}</span>
                  <span className="text-enterprise-muted" aria-hidden="true">·</span>
                  <span>{plan.costPreview?.hourlyCostCny != null ? formatPrice(Number(plan.costPreview.hourlyCostCny), { per: 'h', locale }) : '—'}</span>
                  <span className="rounded-full bg-enterprise-success px-2 py-0.5 font-mono text-xs font-semibold text-white">{t('deployments.sizing.validated')}</span>
                </div>
                <div className="font-mono text-xs leading-5 text-enterprise-muted">{t('deployments.sizing.deploymentWillUse')}</div>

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
                    const gr = g as unknown as Record<string, unknown>
                    return <option key={String(gr.id ?? '')} value={String(gr.id ?? '')}>{String(gr.id ?? '—')} <span aria-hidden="true">·</span> {String(gr.vramMb ?? '—')}MB</option>
                  })}
                </Select>
                <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.fields.gpuTypeHint')}</span>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sizing-gpuCount">{t('deployments.fields.gpuCount')}</Label>
                <Select id="sizing-gpuCount" value={String(gpuCount)} onChange={(e) => setGpuCount(Number(e.target.value))} disabled={!canShowStep3}>
                  {[1, 2, 4, 8].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </Select>
                <span className="block text-xs leading-none text-enterprise-muted">{t('deployments.fields.gpuCountHint')}</span>
              </div>
            </div>

            {plan && (
              <div className="flex justify-end">
                <Button size="sm" variant="outline" onClick={() => setStep(4)} className="font-mono text-xs">{t('deployments.sizingPreview.continue')}</Button>
              </div>
            )}

            {/* Skip preview as ghost under Expert only */}
            {expertMode && !plan && modelId.trim() && versionId.trim() && effectiveGpuType ? (
              <div className="flex flex-wrap items-center gap-2 border-t border-enterprise-border pt-3">
                <span className="text-xs text-enterprise-muted">{t('deployments.sizing.advanced')}</span>
                <Button size="sm" variant="ghost" onClick={() => create.mutate()} loading={create.isPending} className="font-mono text-xs border border-enterprise-border">
                  {t('deployments.sizing.skipPreview')}
                </Button>
                <span className="text-xs text-enterprise-muted max-w-[50ch]">{t('deployments.sizing.skipPreviewHint')}</span>
              </div>
            ) : null}
            {!expertMode && !plan && modelId.trim() && versionId.trim() ? (
              <p className="font-mono text-xs text-enterprise-subtle">{t('deployments.sizingPreview.expertSkip')}</p>
            ) : null}

            {planErr && <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">{planErr}</div>}
            {catalogQ.isError && (
              <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">
                {catalogQ.error instanceof Error ? catalogQ.error.message : t('deployments.error.gpuCatalogFailed')}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

function StepDeployConfig({ w, list }: { w: DeployWizard; list: DeploymentsList['list'] }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const {
    step,
    modelId,
    versionId,
    gpuCount,
    name,
    setName,
    idleTimeout,
    setIdleTimeout,
    plan,
    planErr,
    deployErr,
    effectiveGpuType,
    create,
    canShowStep3,
    canShowStep4,
  } = w

  return (
    <Card id="deploy-step-4" className={!canShowStep4 ? 'opacity-60' : step === 4 ? 'border-[#6366F1]/30' : undefined} aria-disabled={!canShowStep4}>
      <CardHeader>
        <div className="flex items-center gap-2">
          <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold ${!canShowStep4 ? 'border-enterprise-border bg-enterprise-bg text-enterprise-subtle' : step === 4 ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'}`} aria-hidden="true">4</span>
          <CardTitle>{t('deployments.deployConfig.title')}</CardTitle>
        </div>
        <CardDescription>{t('deployments.deployConfig.desc')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!canShowStep4 ? (
          <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-4">
            <p className="font-mono text-xs text-enterprise-muted">{t('deployments.deployConfig.validatedRequired')}</p>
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
            <Input id="dep-idle" type="number" min={60} max={3600} value={String(idleTimeout)} onChange={(e) => setIdleTimeout(Number(e.target.value) || 300)} disabled={!canShowStep4} />
            <span className="block font-mono text-xs leading-4 text-enterprise-muted">{t('deployments.idleHint', { seconds: idleTimeout })}</span>
          </div>
          <div className="space-y-1.5">
            <Label>{t('deployments.deploy.plannedResources')}</Label>
            <div className="flex items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface px-3 py-2.5 font-mono text-xs">
              <span className="inline-flex items-center gap-1.5 truncate">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-indigo motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                <span className="truncate">{plan ? `${plan.gpuType}×${plan.gpuCount} · TP:${plan.tensorParallelSize} PP:${plan.pipelineParallelSize} · ${plan.costPreview?.hourlyCostCny != null ? formatPrice(Number(plan.costPreview.hourlyCostCny), { per: 'h', locale }) : '—'}` : `${effectiveGpuType || '—'}×${gpuCount} · ${t('deployments.deploy.manual')}`}</span>
              </span>
              <Button
                size="sm"
                variant="outline"
                className="ml-auto h-6 shrink-0 px-2 font-mono text-xs"
                onClick={() => {
                  document.getElementById('deploy-step-3')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                  document.getElementById('sizing-gpuType')?.focus()
                }}
                disabled={!canShowStep3}
              >{t('deployments.deploy.edit')}</Button>
            </div>
            <span className="block text-xs leading-none text-enterprise-muted">{plan ? t('deployments.deploy.planned', { gpuType: plan.gpuType, gpuCount: plan.gpuCount }) : t('deployments.deploy.previewRequired')}</span>
          </div>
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
          {!plan ? <span className="font-mono text-xs text-enterprise-muted">{t('deployments.deploy.validatedRequired')}</span> : null}
          <Button size="sm" variant="ghost" onClick={() => list.refetch()}>{t('common.refresh')}</Button>
        </div>

        {deployErr && <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">{deployErr}</div>}
        {create.isSuccess && <div role="status" aria-live="polite" className="rounded-none border border-enterprise-border bg-enterprise-surface p-3 text-xs text-enterprise-text">{t('deployments.deploy.deployed')}</div>}
        {planErr && !plan ? <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">{planErr}</div> : null}
      </CardContent>
    </Card>
  )
}

export function DeployWizardSteps({ w, list }: { w: DeployWizard; list: DeploymentsList['list'] }) {
  const { expertMode } = w

  return (
    <>
      {/* Wizard progress — 4 steps */}
      <WizardProgress w={w} />

      <GpuSelectCard w={w} />

      {expertMode ? (
        <ExpertForms w={w} list={list} />
      ) : (
        <>
          {/* Wizard step 1: Pick model */}
          <StepPickModel w={w} />

          {/* Wizard step 2: Pick version */}
          <StepPickVersion w={w} />

          {/* Wizard step 3: Sizing preview */}
          <StepSizing w={w} />

          {/* Wizard step 4: Deploy config */}
          <StepDeployConfig w={w} list={list} />
        </>
      )}
    </>
  )
}

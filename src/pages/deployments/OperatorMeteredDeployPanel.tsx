import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ChevronDown, ShieldCheck } from 'lucide-react'
import { useOrg } from '@/stores/org'
import { useLocale } from '@/stores/locale'
import { useOrgMutation, useOrgQuery } from '@/lib/queries'
import {
  createMeteredDeployment,
  deploymentsKeys,
  fetchMeteredEligibility,
  startDeployment,
} from '@/lib/resources/deployments'
import { fetchModelVersions, modelsKeys } from '@/lib/resources/models'
import { computeSizingPlan, fetchGpuCatalog, sizingKeys } from '@/lib/resources/sizing'
import { explainError } from '@/lib/error-taxonomy'
import { formatCount, formatPrice } from '@/lib/format'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { ListError } from '@/components/ui/list-row'
import { useToast } from '@/components/ui/toast'
import { DedicatedBadgePill, DedicatedPublicSummaryCard } from '@/components/DedicatedBadgeCard'
import type { Deployment, DeploymentPlan, Model, ModelVersion } from '@/types/api'

const NO_VERSIONS: ModelVersion[] = []

function withRequireShelf(plan: DeploymentPlan, requireShelf: boolean): DeploymentPlan {
  return {
    ...plan,
    runtimeConfig: {
      ...plan.runtimeConfig,
      extra: {
        ...plan.runtimeConfig?.extra,
        requireShelf,
      },
    },
  }
}

export function OperatorMeteredDeployPanel({ models }: { models: Model[] }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()

  const meteredAllowedQ = useOrgQuery(
    deploymentsKeys.meteredEligibility,
    (orgId) => fetchMeteredEligibility(orgId),
    { retry: 0, refetchOnWindowFocus: false },
  )
  const meteredAllowed = meteredAllowedQ.data ?? false

  const [open, setOpen] = useState(false)
  const [modelId, setModelId] = useState('')
  const [versionId, setVersionId] = useState('')
  const [name, setName] = useState('')
  const [gpuTypeOverride, setGpuTypeOverride] = useState('')
  const [ttftSensitive, setTtftSensitive] = useState(false)
  const [plan, setPlan] = useState<DeploymentPlan | null>(null)
  const [requireShelf, setRequireShelf] = useState(false)
  const [panelErr, setPanelErr] = useState<string | null>(null)
  const [createdDeployment, setCreatedDeployment] = useState<Deployment | null>(null)

  const versionsQ = useOrgQuery(
    modelsKeys.versions(modelId),
    (orgId) => fetchModelVersions(orgId, modelId),
    { enabled: meteredAllowed && open && !!modelId },
  )

  const catalogQ = useOrgQuery(
    sizingKeys.gpuCatalog,
    (orgId) => fetchGpuCatalog(orgId),
    { enabled: meteredAllowed && open, staleTime: 60_000, retry: 1 },
  )

  const versions = versionsQ.data ?? NO_VERSIONS
  const availableVersions = useMemo(
    () => versions.filter((v) => (v.lifecycleState === 'available' || !v.lifecycleState) && !!v.detectionResult),
    [versions],
  )
  const selectedVersion = availableVersions.find((v) => v.id === versionId) ?? null
  const gpuSpecs = catalogQ.data?.specs ?? []

  const planM = useOrgMutation(
    async (orgId) => {
      if (!selectedVersion?.detectionResult) throw new Error(t('adminMetered.errors.needDetection'))
      const gpuCatalog = catalogQ.data ?? (await fetchGpuCatalog(orgId))
      return computeSizingPlan(orgId, {
        versionId: selectedVersion.id,
        detection: selectedVersion.detectionResult,
        gpuCatalog,
        ...(gpuTypeOverride ? { overrides: { gpuType: gpuTypeOverride } } : {}),
        slo: { ttftSensitive, concurrency: 1 },
      })
    },
    {
      onSuccess: (computed) => {
        setPlan(computed)
        const seededShelf =
          computed.runtimeConfig?.extra?.requireShelf === true ||
          computed.dedicatedProfile?.requireShelf === true
        setRequireShelf(seededShelf)
        setPanelErr(null)
        setCreatedDeployment(null)
      },
      onError: (e) => {
        setPanelErr(explainError(e, { scope: 'deployments', fallback: t('adminMetered.errors.planFailed'), t }).message)
      },
    },
  )

  const deployM = useOrgMutation(
    async (orgId) => {
      if (!modelId || !selectedVersion) throw new Error(t('deployments.error.needIds'))
      if (!plan) throw new Error(t('adminMetered.errors.needPlan'))
      const effectivePlan = withRequireShelf(plan, requireShelf)
      const created = await createMeteredDeployment(orgId, {
        modelId,
        versionId: selectedVersion.id,
        name: name.trim() || `metered-${Date.now()}`,
        plan: effectivePlan,
      })
      return await startDeployment(orgId, created.id)
    },
    {
      onSuccess: (dep) => {
        setPanelErr(null)
        setCreatedDeployment(dep)
        void qc.invalidateQueries({ queryKey: deploymentsKeys.all(activeOrgId) })
        toast({
          variant: 'success',
          title: t('adminMetered.toast.createdTitle'),
          description: t('adminMetered.toast.createdDesc', { name: dep.name }),
        })
      },
      onError: (e) => {
        const msg = explainError(e, { scope: 'deployments', fallback: t('adminMetered.errors.deployFailed'), t }).message
        setPanelErr(msg)
        toast({ variant: 'error', title: t('deployments.toast.deployFailedTitle'), description: msg })
      },
    },
  )

  if (!meteredAllowed) return null

  const effectivePlan = plan ? withRequireShelf(plan, requireShelf) : null

  return (
    <section
      aria-label={t('adminMetered.title')}
      className="border-b border-enterprise-border bg-enterprise-surface"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Badge variant="warning" className="font-mono text-xs">
            <ShieldCheck className="mr-1 h-3 w-3" aria-hidden="true" />
            {t('adminMetered.operatorBadge')}
          </Badge>
          <span className="text-sm font-medium text-enterprise-text">{t('adminMetered.title')}</span>
          <span className="text-xs text-enterprise-muted">{t('adminMetered.desc')}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/dedicated-profiles"
            className="inline-flex h-8 items-center rounded-full border border-enterprise-border bg-enterprise-bg px-3 text-xs font-medium text-enterprise-indigo hover:border-enterprise-indigo/40 hover:bg-enterprise-raised"
          >
            {t('adminMetered.manageProfiles')}
          </Link>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={open}
            aria-controls="operator-metered-panel"
            onClick={() => setOpen((v) => !v)}
            className="gap-1.5"
          >
            {open ? t('adminMetered.collapse') : t('adminMetered.expand')}
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </Button>
        </div>
      </div>

      {open ? (
        <div id="operator-metered-panel" className="space-y-4 border-t border-enterprise-border bg-enterprise-bg px-4 py-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="op-model">{t('adminMetered.fields.model')}</Label>
              <Select
                id="op-model"
                value={modelId}
                onChange={(e) => {
                  setModelId(e.target.value)
                  setVersionId('')
                  setPlan(null)
                  setPanelErr(null)
                }}
              >
                <option value="">{t('adminMetered.placeholders.model')}</option>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="op-version">{t('adminMetered.fields.version')}</Label>
              <Select
                id="op-version"
                value={versionId}
                disabled={!modelId || versionsQ.isLoading}
                onChange={(e) => {
                  setVersionId(e.target.value)
                  setPlan(null)
                  setPanelErr(null)
                }}
              >
                <option value="">{t('adminMetered.placeholders.version')}</option>
                {availableVersions.map((v) => (
                  <option key={v.id} value={v.id}>
                    #{v.versionNumber}
                    {v.tag ? ` · ${v.tag}` : ''}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="op-gpu-type">{t('adminMetered.fields.gpuOverride')}</Label>
              <Select
                id="op-gpu-type"
                value={gpuTypeOverride}
                onChange={(e) => {
                  setGpuTypeOverride(e.target.value)
                  setPlan(null)
                }}
              >
                <option value="">{t('adminMetered.placeholders.autoGpu')}</option>
                {gpuSpecs.map((spec) =>
                  spec.id ? (
                    <option key={spec.id} value={spec.id}>
                      {spec.name ?? spec.id}
                    </option>
                  ) : null,
                )}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="op-dep-name">{t('adminMetered.fields.name')}</Label>
              <Input
                id="op-dep-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="metered-dedicated-01"
                className="font-mono text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-enterprise-text">
              <input
                type="checkbox"
                checked={ttftSensitive}
                onChange={(e) => {
                  setTtftSensitive(e.target.checked)
                  setPlan(null)
                }}
                className="h-4 w-4 accent-[var(--enterprise-indigo-solid)]"
              />
              <span>{t('serverless.sloTtft')}</span>
            </label>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!selectedVersion || planM.isPending}
              loading={planM.isPending}
              onClick={() => planM.mutate()}
            >
              {t('adminMetered.actions.computePlan')}
            </Button>
          </div>

          {panelErr ? <ListError message={panelErr} /> : null}

          {effectivePlan ? (
            <div className="space-y-3 rounded-none border border-enterprise-border bg-enterprise-surface p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-enterprise-text">{t('adminMetered.plan.title')}</span>
                  <DedicatedBadgePill dedicated={effectivePlan.dedicated} />
                </div>
                {effectivePlan.costPreview ? (
                  <span className="font-mono text-xs tabular-nums text-enterprise-indigo">
                    {formatPrice(effectivePlan.costPreview.hourlyCostCny, { locale })} / h
                  </span>
                ) : null}
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs tabular-nums sm:grid-cols-4">
                <div>
                  <dt className="text-enterprise-muted">{t('adminMetered.plan.acceleratorTarget')}</dt>
                  <dd className="mt-0.5 font-mono text-enterprise-text">{effectivePlan.gpuType ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-enterprise-muted">{t('adminMetered.plan.acceleratorCount')}</dt>
                  <dd className="mt-0.5 font-mono text-enterprise-text">{effectivePlan.gpuCount ?? 1}</dd>
                </div>
                <div>
                  <dt className="text-enterprise-muted">{t('adminMetered.plan.parallelism')}</dt>
                  <dd className="mt-0.5 font-mono text-enterprise-text">
                    TP {effectivePlan.tensorParallelSize ?? 1} / PP {effectivePlan.pipelineParallelSize ?? 1}
                  </dd>
                </div>
                <div>
                  <dt className="text-enterprise-muted">{t('adminMetered.plan.shelfState')}</dt>
                  <dd className="mt-0.5 font-mono text-enterprise-text">
                    {requireShelf ? t('adminDedicatedProfiles.badges.shelfRequired') : t('adminDedicatedProfiles.badges.shelfOptional')}
                  </dd>
                </div>
              </dl>

              {effectivePlan.dedicatedProfile ? (
                <div className="rounded-none border border-enterprise-indigo/30 bg-enterprise-indigo/5 p-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <DedicatedBadgePill
                      dedicated={{
                        badge: 'dedicated',
                        ...(effectivePlan.dedicatedProfile.dedicatedTier
                          ? { dedicatedTier: effectivePlan.dedicatedProfile.dedicatedTier }
                          : {}),
                      }}
                    />
                    <span className="font-mono font-medium text-enterprise-text">
                      {effectivePlan.dedicatedProfile.modelKey}
                    </span>
                    <span className="font-mono text-enterprise-muted">
                      id:{effectivePlan.dedicatedProfile.id} · engine:{effectivePlan.dedicatedProfile.engine}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-enterprise-muted">
                    <span>rev:{effectivePlan.dedicatedProfile.revision ?? '*'}</span>
                    <span>gpu:{effectivePlan.dedicatedProfile.gpuType ?? '*'}</span>
                    {effectivePlan.dedicatedProfile.quantization ? (
                      <span>quant:{effectivePlan.dedicatedProfile.quantization}</span>
                    ) : null}
                    {effectivePlan.dedicatedProfile.kvDtype ? (
                      <span>kv:{effectivePlan.dedicatedProfile.kvDtype}</span>
                    ) : null}
                    {effectivePlan.dedicatedProfile.compileCacheDir ? (
                      <span>cache:{effectivePlan.dedicatedProfile.compileCacheDir}</span>
                    ) : null}
                    {effectivePlan.dedicatedProfile.cpuOffloadGb != null ? (
                      <span>cpuOffload:{effectivePlan.dedicatedProfile.cpuOffloadGb} GiB{effectivePlan.dedicatedProfile.cpuOffloadParams?.length ? ` (${effectivePlan.dedicatedProfile.cpuOffloadParams.join(', ')})` : ''}</span>
                    ) : null}
                    {effectivePlan.dedicatedProfile.verifiedSingleStreamTps != null ? (
                      <span>{formatCount(effectivePlan.dedicatedProfile.verifiedSingleStreamTps, locale)} tok/s</span>
                    ) : null}
                  </div>
                </div>
              ) : effectivePlan.dedicated ? (
                <DedicatedPublicSummaryCard dedicated={effectivePlan.dedicated} />
              ) : null}

              <div className="border-t border-enterprise-border pt-3">
                <label htmlFor="op-require-shelf" className="flex cursor-pointer items-start gap-2.5">
                  <input
                    id="op-require-shelf"
                    type="checkbox"
                    checked={requireShelf}
                    onChange={(e) => setRequireShelf(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[var(--enterprise-indigo-solid)]"
                  />
                  <span className="space-y-0.5">
                    <span className="block text-xs font-medium text-enterprise-text">
                      {t('adminMetered.requireShelf.label')}
                    </span>
                    <span className="block text-xs text-enterprise-muted">
                      {t('adminMetered.requireShelf.hint')}
                    </span>
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  size="sm"
                  disabled={deployM.isPending}
                  loading={deployM.isPending}
                  onClick={() => deployM.mutate()}
                >
                  {t('adminMetered.actions.deployMetered')}
                </Button>
                {createdDeployment ? (
                  <Link
                    to={`/deployments/${createdDeployment.id}`}
                    className="text-xs font-medium text-enterprise-indigo underline underline-offset-4"
                  >
                    {t('serverless.openDetail')} ({createdDeployment.name})
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}

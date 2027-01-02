import { shortId } from '@/lib/unwrap'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { ListError } from '@/components/ui/list-row'
import { Skeleton } from '@/components/ui/skeleton'
import { explainError } from '@/lib/error-taxonomy'
import { resolveVersionDisplay } from '@/lib/modelDisplay'
import { reservedRefusalVerdict } from '@/lib/resources/reservedEndpoints'
import { useTranslation } from 'react-i18next'
import type { DeployWizard } from './useDeployWizard'

export function StepPickVersion({ w }: { w: DeployWizard }) {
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

  const selectedLabel = versionId
    ? resolveVersionDisplay(w.models, new Map([[modelId, w.versions]]), versionId) ?? shortId(versionId)
    : null
  const refusalReasons = w.reservedMenuRefusal?.reasons ?? w.reservedRefusal?.reasons ?? null
  const verdict = refusalReasons?.[0] ? reservedRefusalVerdict(refusalReasons[0]) : null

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
      {versionsQ.isError ? <ListError message={explainError(versionsQ.error, { scope: 'models', fallback: t('deployments.error.loadVersionsFailed'), t }).message} onRetry={() => versionsQ.refetch()} /> : null}
      {versionId && canShowStep3 && selectedLabel ? (
        w.reservedMenuError ? (
          <p className="flex flex-wrap items-center gap-2 text-xs leading-5 text-enterprise-text" role="status">
            <span><span className="font-medium">{selectedLabel}</span> {t('deployments.pickVersion.checkFailedNotice')}</span>
            <Button size="sm" variant="outline" onClick={w.reservedMenuRetry} className="h-6 px-2 text-xs">{t('deployments.pickModel.priceRetry')}</Button>
          </p>
        ) : verdict === 'no_measurement' ? (
          <p className="text-xs leading-5 text-enterprise-text" role="status">
            <span className="font-medium">{selectedLabel}</span> {t('deployments.pickVersion.unmeasuredNotice')}
          </p>
        ) : verdict === 'no_capacity' ? (
          <p className="text-xs leading-5 text-enterprise-text" role="status">
            <span className="font-medium">{selectedLabel}</span> {t('deployments.pickVersion.unavailableNotice')}
          </p>
        ) : verdict ? (
          <p className="text-xs leading-5 text-enterprise-text" role="status">
            <span className="font-medium">{selectedLabel}</span> {t(`deployments.reserved.refusalHint.${verdict}`)}
          </p>
        ) : null
      ) : null}
      <details open={w.expertMode} className="rounded-none border border-enterprise-border bg-enterprise-bg px-3 py-2">
        <summary className="cursor-pointer list-none text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.pickVersion.expert')}</summary>
        <div className="mt-3 flex gap-2">
          <Input value={versionId} onChange={(e) => setVersionId(e.target.value)} placeholder={t('deployments.placeholders.availableVersion')} className="flex-1 font-mono text-xs" disabled={!modelId} aria-label={t('deployments.aria.expertVersionId')} />
          <Select value={versionId} onChange={(e) => setVersionId(e.target.value)} className="w-36 shrink-0 font-mono text-xs" disabled={!modelId || versionsQ.isLoading} aria-label={t('deployments.aria.selectVersion')}>
            <option value="">{!modelId ? t('deployments.sizing.pickModelFirst') : versionsQ.isLoading ? t('common.loading') : availableVersions.length ? t('deployments.placeholders.availableOption') : t('deployments.sizing.noAvailableVersions')}</option>
            {availableVersions.map((v) => {
              const vr = v as unknown as Record<string, unknown>
              return <option key={String(vr.id ?? '')} value={String(vr.id ?? '')}>{`${shortId(vr.id)} · ${String(vr.lifecycleState ?? '—')}`}</option>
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

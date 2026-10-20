import { Link } from 'react-router-dom'
import { shortId } from '@/lib/unwrap'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { Badge, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { ListError } from '@/components/ui/list-row'
import { Skeleton } from '@/components/ui/skeleton'
import { formatApiError } from '@/lib/api'
import { useTranslation } from 'react-i18next'
import type { DeployWizard } from './useDeployWizard'

export function StepPickModel({ w }: { w: DeployWizard }) {
  const { t } = useTranslation()
  const {
    setStep,
    modelId,
    setModelId,
    setVersionId,
    invalidateReservedQuote,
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
          <Link to="/models" className="mt-2 inline-flex min-h-7 items-center text-xs text-enterprise-indigo hover:text-enterprise-indigo/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('deployments.pickModel.goToModels')}</Link>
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
          <Input value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); invalidateReservedQuote(); if (e.target.value) setStep(2); else setStep(1); }} placeholder={t('deployments.placeholders.selectOrPaste')} className="flex-1 font-mono text-xs" aria-label={t('deployments.aria.expertModelId')} />
          <Select value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); invalidateReservedQuote(); if (e.target.value) setStep(2); else setStep(1); }} className="w-36 shrink-0 font-mono text-xs" aria-label={t('deployments.aria.selectModel')}>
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


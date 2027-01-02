import { useTranslation } from 'react-i18next'
import type { ResolvedColdStartProgress } from '@/lib/deploymentView'
import { formatBytes } from '@/lib/format'

export function ColdStartProgress({ progress, variant = 'block' }: { progress: ResolvedColdStartProgress; variant?: 'block' | 'inline' }) {
  const { t } = useTranslation()
  const phaseLabel = t(`coldStartProgress.phases.${progress.phase}`)
  const sourceLabel = progress.sourceClass ? t(`coldStartProgress.sources.${progress.sourceClass}`) : null
  const downloaded = progress.bytesTotal !== null
    ? t('coldStartProgress.downloadedOf', { done: formatBytes(progress.bytesDone), total: formatBytes(progress.bytesTotal) })
    : t('coldStartProgress.downloaded', { done: formatBytes(progress.bytesDone) })
  const rate = progress.bytesPerSec !== null ? t('coldStartProgress.rate', { rate: formatBytes(progress.bytesPerSec) }) : null
  const percentLabel = progress.percent !== null ? t('coldStartProgress.percent', { percent: progress.percent }) : null
  const showDownloaded = !(progress.phase === 'provisioning' && progress.bytesDone === 0 && progress.bytesTotal === null)

  if (variant === 'inline') {
    return (
      <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-xs tabular-nums text-enterprise-muted">
        <span className="font-sans font-medium text-enterprise-text">{phaseLabel}</span>
        {showDownloaded ? (
          <>
            <span aria-hidden="true">·</span>
            <span>{downloaded}</span>
          </>
        ) : null}
        {percentLabel ? (
          <>
            <span aria-hidden="true">·</span>
            <span>{percentLabel}</span>
          </>
        ) : null}
        {rate ? (
          <>
            <span aria-hidden="true">·</span>
            <span>{rate}</span>
          </>
        ) : null}
        {sourceLabel ? (
          <>
            <span aria-hidden="true">·</span>
            <span className="font-sans">{sourceLabel}</span>
          </>
        ) : null}
      </span>
    )
  }

  return (
    <div className="rounded-none border border-enterprise-border bg-enterprise-bg p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-xs font-medium text-enterprise-text">{t('coldStartProgress.label')}</p>
        {percentLabel ? <span className="font-mono text-xs tabular-nums text-enterprise-text">{percentLabel}</span> : null}
      </div>
      <p className="mt-1 text-xs leading-relaxed text-enterprise-muted">
        {phaseLabel}
        {sourceLabel ? ` · ${sourceLabel}` : ''}
      </p>
      {progress.percent !== null ? (
        <div className="mt-2 flex items-center gap-3">
          <div
            className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-enterprise-border-subtle"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
            aria-valuetext={t('coldStartProgress.percent', { percent: progress.percent })}
            aria-label={t('coldStartProgress.label')}
          >
            <div className="h-full bg-enterprise-indigo motion-transition-fast" style={{ width: `${progress.percent}%` }} />
          </div>
        </div>
      ) : null}
      {showDownloaded || rate ? (
        <p className="mt-1.5 font-mono text-xs tabular-nums text-enterprise-muted">
          {[showDownloaded ? downloaded : null, rate].filter(Boolean).join(' · ')}
        </p>
      ) : null}
    </div>
  )
}

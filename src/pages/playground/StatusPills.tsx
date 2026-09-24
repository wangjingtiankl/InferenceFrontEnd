import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { AnnouncementPill } from '@/components/blueprint/AnnouncementPill'
import { Badge } from '@/components/ui/badge'

export type StatusPillsProps = {
  coldStart: string | null
  coldStartRemaining: number | null
  err: string | null
  errCode: string | null
  errStatus: number | null
  retryAfter: number | null
  retryCountdown: number | null
  deployment: string
  onAbort: () => void
  onRun: () => void
}

export function StatusPills({
  coldStart,
  coldStartRemaining,
  err,
  errCode,
  errStatus,
  retryAfter,
  retryCountdown,
  deployment,
  onAbort,
  onRun,
}: StatusPillsProps) {
  const { t } = useTranslation()

  return (
    <>
      {coldStart && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="flex flex-wrap items-center gap-2 rounded-none border border-enterprise-indigo/20 bg-enterprise-indigo/10 px-3 py-2"
        >
          <AnnouncementPill variant="warning" size="sm" aria-label={t('playground.coldStartWarming')}>
            {t('playground.coldStartWarming')}
            {' — '}
            {coldStartRemaining !== null && coldStartRemaining > 0
              ? t('playground.retryAfter', { sec: coldStartRemaining })
              : coldStartRemaining === 0
                ? t('playground.retryNow')
                : t('playground.errors.coldStart')}
          </AnnouncementPill>
          <span className="text-xs leading-4 text-enterprise-indigo">{t('playground.scalingFromZero')}</span>
          <Button
            size="sm"
            variant="outline"
            onClick={onAbort}
            type="button"
            className="ml-auto h-7 text-xs focus-visible:ring-enterprise-indigo"
          >{t('playground.abort')}</Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onRun}
            type="button"
            className="h-7 text-xs focus-visible:ring-enterprise-indigo"
          >
            {coldStartRemaining !== null && coldStartRemaining > 0 ? t('playground.retryAfter', { sec: coldStartRemaining }) : t('playground.retryNow')}
          </Button>
        </div>
      )}

      {err && (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-none border border-enterprise-danger/20 bg-enterprise-danger/10 p-3 text-sm leading-5 text-enterprise-danger whitespace-pre-wrap break-all"
        >
          {/* err carries the path's ONE code print (formatApiError semantics:
              `code: message` for ApiError, bare for gateway) — never prefix
              errCode here again */}
          {err}
          {(errStatus === 429 ||
            errCode?.includes('TOKEN_RATE_LIMITED') ||
            errCode?.includes('RATE_LIMIT') ||
            err?.includes('TOKEN_RATE_LIMITED') ||
            err?.includes('RATE_LIMIT')) && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <AnnouncementPill variant="danger" size="sm" aria-label={t('playground.aria.rateLimitedRetryAfter')}>
                429 {t('playground.retryAfter', { sec: retryAfter ?? '?' })} — TOKEN_RATE_LIMITED
              </AnnouncementPill>
              <Button size="sm" variant="outline" onClick={onRun} type="button" className="bg-enterprise-surface focus-visible:ring-enterprise-indigo">
                {retryCountdown !== null && retryCountdown > 0
                  ? t('playground.retryAfter', { sec: retryCountdown })
                  : retryAfter !== null
                    ? t('playground.retryAfter', { sec: retryAfter })
                    : t('playground.retry')}
              </Button>
              <Link to="/billing" className="text-xs underline hover:text-enterprise-danger">{t('playground.viewUsageBilling')}</Link>
              {retryCountdown !== null && retryCountdown > 0 && (
                <span className="text-xs text-enterprise-danger">{t('playground.retryingIn', { sec: retryCountdown })}</span>
              )}
            </div>
          )}
          {(errCode?.includes('COLD_START') ||
            errCode?.toLowerCase().includes('cold_start') ||
            errStatus === 503 ||
            err?.toLowerCase().includes('cold_start')) && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <AnnouncementPill variant="warning" size="sm" aria-label={t('playground.aria.coldStart')}>
                {t('playground.coldStartRetry', { sec: retryAfter !== null ? retryAfter : 5 })}
              </AnnouncementPill>
              <Link to={`/deployments/${encodeURIComponent(deployment.trim())}`} className="inline-flex">
                <Button size="sm" variant="outline" type="button" className="bg-enterprise-surface focus-visible:ring-enterprise-indigo">
                  {t('playground.viewDeployment', { name: deployment.trim() || '…' })}
                </Button>
              </Link>
              <Button size="sm" variant="outline" onClick={onRun} type="button" className="focus-visible:ring-enterprise-indigo">{t('playground.retry')}</Button>
              <span className="text-xs text-enterprise-danger">{t('playground.scalingFromZero')}</span>
            </div>
          )}
          {(errCode?.includes('TOKEN_RATE_LIMITED') || err?.includes('TOKEN_RATE_LIMITED')) && (
            <span className="ml-2 inline-flex">
              <Badge variant="danger" className="text-xs" aria-label={t('playground.aria.rateLimited')}>
                {t('playground.rateLimitedShort')}
              </Badge>
            </span>
          )}
        </div>
      )}
    </>
  )
}

import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { AnnouncementPill } from '@/components/blueprint/AnnouncementPill'
import { Badge } from '@/components/ui/badge'
import type { ErrorKind } from '@/lib/error-taxonomy'

export type StatusPillsProps = {
  coldStart: string | null
  coldStartRemaining: number | null
  err: string | null
  errKind: ErrorKind | null
  retryAfter: number | null
  retryCountdown: number | null
  deployment: string
  onRun: () => void
}

export function StatusPills({
  coldStart,
  coldStartRemaining,
  err,
  errKind,
  retryAfter,
  retryCountdown,
  deployment,
  onRun,
}: StatusPillsProps) {
  const { t } = useTranslation()

  return (
    <>
      {coldStart && (
        <div
          className="flex flex-wrap items-center gap-2 rounded-none border border-enterprise-indigo/20 bg-enterprise-indigo/10 px-3 py-2"
        >
          {/* 纯信息卡 — 唤醒期中止在控制行的「停止」、重试在回答面板的 pills 里，
              这里再放一对按钮会在手机上叠出三份同效控件 */}
          <AnnouncementPill variant="warning" aria-label={t('playground.coldStartWarming')}>
            {t('playground.coldStartWarming')}
            {' — '}
            {coldStartRemaining !== null && coldStartRemaining > 0
              ? t('playground.retryAfter', { sec: coldStartRemaining })
              : coldStartRemaining === 0
                ? t('playground.retryNow')
                : t('playground.errors.coldStart')}
          </AnnouncementPill>
          <span className="text-xs leading-4 text-enterprise-indigo">{t('playground.scalingFromZero')}</span>
        </div>
      )}

      {err && (
        <div
          className="rounded-none border border-enterprise-danger/20 bg-enterprise-danger/10 p-3 text-sm leading-5 text-enterprise-danger whitespace-pre-wrap break-all"
        >
          {/* err carries the path's ONE code print (formatApiError semantics:
              `code: message` for ApiError, bare for gateway) — never prefix
              errCode here again. The arms below branch on the runner's ONE
              classification (errKind, src/lib/error-taxonomy.ts) — no rendered-
              string or status re-derivation here. */}
          {err}
          {errKind === 'rate-limit' && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <AnnouncementPill variant="danger" aria-label={t('playground.aria.rateLimitedRetryAfter')}>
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
          {errKind === 'quota' && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {/* api-gateway.QUOTA_EXCEEDED answers 429 as a balance refusal
                  (frontend-contract §4.2: top up or settle) — it wears the quota
                  label, never the token-rate-limit one (2026-11-15 mislabel). */}
              <AnnouncementPill variant="danger">
                429 {t('playground.retryAfter', { sec: retryAfter ?? '?' })} — QUOTA_EXCEEDED
              </AnnouncementPill>
              <Button size="sm" variant="outline" onClick={onRun} type="button" className="bg-enterprise-surface focus-visible:ring-enterprise-indigo">
                {retryCountdown !== null && retryCountdown > 0
                  ? t('playground.retryAfter', { sec: retryCountdown })
                  : retryAfter !== null
                    ? t('playground.retryAfter', { sec: retryAfter })
                    : t('playground.retry')}
              </Button>
              <Link to="/billing" className="text-xs underline hover:text-enterprise-danger">{t('playground.viewUsageBilling')}</Link>
            </div>
          )}
          {errKind === 'cold-start' && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <AnnouncementPill variant="warning" aria-label={t('playground.aria.coldStart')}>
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
          {errKind === 'rate-limit' && (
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

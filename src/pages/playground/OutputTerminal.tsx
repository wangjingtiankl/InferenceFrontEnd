import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ChevronDown, Loader2, Timer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import { AnnouncementPill } from '@/components/blueprint/AnnouncementPill'
import { ROUTE_PATH } from './shared'
import type { ModelRoute } from './shared'
import type { ErrorKind } from '@/lib/error-taxonomy'

export type OutputTerminalProps = {
  deployment: string
  modelRoute: ModelRoute
  loading: boolean
  isStreaming: boolean
  ttfbMs: number | null
  totalMs: number | null
  output: string
  rawEvents: string[]
  autoFollow: boolean
  outputRef: RefObject<HTMLPreElement | null>
  eventsRef: RefObject<HTMLPreElement | null>
  onOutputScroll: () => void
  onJumpToBottom: () => void
  coldStart: string | null
  coldStartRemaining: number | null
  errKind: ErrorKind | null
  retryAfter: number | null
  retryCountdown: number | null
  onRun: () => void
  onAbort: () => void
}

export function OutputTerminal({
  deployment,
  modelRoute,
  loading,
  isStreaming,
  ttfbMs,
  totalMs,
  output,
  rawEvents,
  autoFollow,
  outputRef,
  eventsRef,
  onOutputScroll,
  onJumpToBottom,
  coldStart,
  coldStartRemaining,
  errKind,
  retryAfter,
  retryCountdown,
  onRun,
  onAbort,
}: OutputTerminalProps) {
  const { t } = useTranslation()
  // empty answer pane reads as a light placeholder; the dark terminal surface
  // appears only once tokens (or a live stream) give it something to show.
  const outputActive = output.length > 0 || isStreaming

  return (
    <div className="space-y-4">
      <TerminalCard
        title={t('playground.terminalTitle', { model: deployment.trim() || t('playground.noDeployment') })}
        subtitle={t('playground.terminalSubtitle', { path: ROUTE_PATH[modelRoute] })}
        headerAction={
          <div className="flex items-center gap-2">
            {isStreaming ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-enterprise-indigo">
                <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin motion-reduce:animate-none" aria-hidden="true" />{t('playground.streaming')}</span>
            ) : null}
            {ttfbMs !== null && totalMs !== null ? (
              <Badge variant="outline" className="font-mono text-xs" aria-label={t('playground.ttfbTotal', { ttfb: ttfbMs, total: totalMs })}>
                {t('playground.ttfbTotal', { ttfb: ttfbMs, total: totalMs })}
              </Badge>
            ) : ttfbMs !== null ? (
              <Badge variant="outline" className="font-mono text-xs">
                {t('playground.ttfb', { ms: ttfbMs })}
              </Badge>
            ) : null}
          </div>
        }
        loading={loading}
      >
        {/* Token stream renders in terminal cell — gatewayFetch/readSSE */}
        <div className="space-y-3">
          {/* cold start and rate limited pills inside terminal */}
          {coldStart && (
            <div className="flex flex-wrap items-center gap-2">
              <AnnouncementPill variant="warning">{t('playground.coldStartWarming')} {t('playground.retryAfter', { sec: coldStartRemaining ?? 5 })}</AnnouncementPill>
              <Button size="sm" variant="outline" onClick={onRun} type="button" className="h-7 text-xs focus-visible:ring-enterprise-indigo">{t('playground.retry')}</Button>
              <Button size="sm" variant="ghost" onClick={onAbort} type="button" className="h-7 text-xs focus-visible:ring-enterprise-indigo">{t('playground.abort')}</Button>
            </div>
          )}
          {/* Both arms branch on the runner's ONE classification (errKind,
              src/lib/error-taxonomy.ts) — no status/code-substring sniffing.
              QUOTA_EXCEEDED answers 429 as a balance refusal (frontend-contract
              §4.2), so it wears the quota label here too, never the token-
              rate-limit one (2026-11-15 mislabel). */}
          {errKind === 'rate-limit' && (
            <div className="flex flex-wrap items-center gap-2">
              <AnnouncementPill variant="danger">429 {t('playground.retryAfter', { sec: retryAfter ?? '?' })} — TOKEN_RATE_LIMITED</AnnouncementPill>
              <Button size="sm" variant="outline" onClick={onRun} type="button" className="h-7 text-xs focus-visible:ring-enterprise-indigo">
                {retryCountdown !== null && retryCountdown > 0 ? t('playground.retryAfter', { sec: retryCountdown }) : t('playground.retry')}
              </Button>
            </div>
          )}
          {errKind === 'quota' && (
            <div className="flex flex-wrap items-center gap-2">
              <AnnouncementPill variant="danger">429 {t('playground.retryAfter', { sec: retryAfter ?? '?' })} — QUOTA_EXCEEDED</AnnouncementPill>
              <Button size="sm" variant="outline" onClick={onRun} type="button" className="h-7 text-xs focus-visible:ring-enterprise-indigo">
                {retryCountdown !== null && retryCountdown > 0 ? t('playground.retryAfter', { sec: retryCountdown }) : t('playground.retry')}
              </Button>
            </div>
          )}
          <div className="relative">
            <pre
              ref={outputRef}
              onScroll={onOutputScroll}
              tabIndex={0}
              aria-label={t('playground.aria.modelOutput')}
              className={`max-h-[420px] min-h-[120px] overflow-auto whitespace-pre-wrap break-words rounded-none border border-enterprise-border p-4 font-mono text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none ${outputActive ? 'bg-enterprise-terminal text-white' : 'bg-enterprise-bg text-enterprise-muted'}`}
            >
              {output}
              {isStreaming && <span className="landing-cursor" aria-hidden="true">▌</span>}
              {!output && !isStreaming ? t('playground.noOutput') : null}
            </pre>
            {!autoFollow && output.length > 300 && (
              <div className="absolute bottom-3 right-3">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={onJumpToBottom}
                  type="button"
                  className="shadow-none motion-reduce:transition-none focus-visible:ring-enterprise-indigo"
                  aria-label={t('playground.aria.jumpToBottom')}
                >
                  <ArrowDown className="h-3 w-3 mr-1" aria-hidden="true" />{t('playground.jumpToBottom')}</Button>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-enterprise-muted">
            {ttfbMs !== null && (
              <span className="inline-flex items-center gap-1 font-mono" aria-label={t('playground.aria.timeToFirstByte', { ms: ttfbMs })}>
                <Timer className="h-3 w-3" aria-hidden="true" />
                {t('playground.ttfb', { ms: ttfbMs })}
              </span>
            )}
            {totalMs !== null && <span className="font-mono">{t('playground.totalMs', { ms: totalMs })}</span>}
            {output && <span className="font-mono">{t('playground.chars', { count: output.length })}</span>}
            {!autoFollow && output.length > 300 && <span className="text-enterprise-muted">{t('playground.paused')}</span>}
            {isStreaming && ttfbMs === null && <span className="inline-flex items-center gap-1 text-enterprise-indigo">{t('playground.waitingForFirstByte')}</span>}
          </div>
        </div>
      </TerminalCard>

      {/* raw SSE frames are diagnostic detail, not the answer — collapsed by
          default so they stop competing with the completion output */}
      <details className="group rounded-none border border-enterprise-border bg-enterprise-bg">
        <summary className="flex min-h-10 cursor-pointer list-none flex-wrap items-center gap-2 px-4 py-2 text-xs font-medium text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
          <span className="text-enterprise-text">{t('playground.eventsTitle')}</span>
          <Badge variant="outline" className="font-mono text-xs tabular-nums">
            {t('playground.eventsCount', { count: rawEvents.length })}
          </Badge>
          <ChevronDown
            className="ml-auto h-3.5 w-3.5 transition-transform group-open:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </summary>
        <div className="border-t border-enterprise-border p-3">
          <pre
            ref={eventsRef}
            className={`max-h-[420px] overflow-auto whitespace-pre-wrap break-words rounded-none border border-enterprise-border p-4 font-mono text-xs leading-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none ${rawEvents.length ? 'bg-enterprise-terminal text-white' : 'bg-enterprise-bg text-enterprise-muted'}`}
            tabIndex={0}
            aria-label={t('playground.rawSseAria')}
          >
            {rawEvents.length ? rawEvents.join('\n') : t('playground.noEvents')}
          </pre>
        </div>
      </details>
    </div>
  )
}

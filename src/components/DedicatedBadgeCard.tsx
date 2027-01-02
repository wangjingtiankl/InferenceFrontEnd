import { Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useLocale } from '@/stores/locale'
import type { Locale } from '@/i18n/config'
import type { DedicatedProfilePublicSummary } from '@/types/api'

function formatContextShort(tokens: number, locale: Locale): string {
  if (!Number.isFinite(tokens) || tokens < 1024) return formatCount(tokens, locale)
  return `${Math.round(tokens / 1024)}k`
}

function formatTtft(ms: number, locale: Locale): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)} s (${formatCount(ms, locale)} ms)`
  return `${formatCount(ms, locale)} ms`
}

export function DedicatedBadgePill({
  dedicated,
  className,
}: {
  dedicated?: DedicatedProfilePublicSummary | null
  className?: string
}) {
  const { t } = useTranslation()
  if (dedicated?.badge !== 'dedicated') return null
  return (
    <Badge
      variant="info"
      className={cn('inline-flex items-center gap-1 font-sans text-xs font-medium', className)}
    >
      <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{t('dedicated.badge')}</span>
      {dedicated.dedicatedTier ? (
        <span className="font-mono text-[11px] opacity-85">· {dedicated.dedicatedTier}</span>
      ) : null}
    </Badge>
  )
}

export function DedicatedPublicSummaryCard({
  dedicated,
  className,
}: {
  dedicated?: DedicatedProfilePublicSummary | null
  className?: string
}) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  if (dedicated?.badge !== 'dedicated') return null

  const contextShort =
    typeof dedicated.verifiedContextTokens === 'number'
      ? formatContextShort(dedicated.verifiedContextTokens, locale)
      : null
  const metrics: Array<{ key: string; label: string; value: string }> = []
  if (typeof dedicated.verifiedSingleStreamTps === 'number') {
    metrics.push({
      key: 'tps',
      label: contextShort ? t('dedicated.metrics.tpsAt', { context: contextShort }) : t('dedicated.metrics.tps'),
      value: `${formatCount(dedicated.verifiedSingleStreamTps, locale)} tok/s`,
    })
  }
  if (typeof dedicated.verifiedTtftMs === 'number') {
    metrics.push({
      key: 'ttft',
      label: contextShort ? t('dedicated.metrics.ttftAt', { context: contextShort }) : t('dedicated.metrics.ttft'),
      value: formatTtft(dedicated.verifiedTtftMs, locale),
    })
  }
  if (typeof dedicated.verifiedContextTokens === 'number') {
    metrics.push({
      key: 'context',
      label: t('dedicated.metrics.context'),
      value: `${formatCount(dedicated.verifiedContextTokens, locale)} tokens`,
    })
  }
  if (typeof dedicated.verifiedConcurrency === 'number') {
    metrics.push({
      key: 'concurrency',
      label: t('dedicated.metrics.concurrency'),
      value: `${formatCount(dedicated.verifiedConcurrency, locale)}×`,
    })
  }

  return (
    <div
      className={cn(
        'rounded-none border border-enterprise-indigo/30 bg-enterprise-indigo/5 p-3',
        className,
      )}
      role="region"
      aria-label={t('dedicated.badge')}
    >
      <div className="flex flex-wrap items-center gap-2">
        <DedicatedBadgePill dedicated={dedicated} />
        <span className="text-xs text-enterprise-muted">{t('dedicated.verifiedSubtitle')}</span>
      </div>
      {metrics.length > 0 ? (
        <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-enterprise-indigo/15 pt-2.5 text-xs tabular-nums sm:grid-cols-4">
          {metrics.map((m) => (
            <div key={m.key}>
              <dt className="text-enterprise-muted">{m.label}</dt>
              <dd className="mt-0.5 font-mono font-medium text-enterprise-text">{m.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  )
}

import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Check, Copy } from 'lucide-react'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import type { Deployment } from '@/types/api'

const linkCls =
  'inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'

export function ServiceAccessPanel({
  deployment,
  canPlayground,
  curlExample,
  curlCopied,
  onCopyCurl,
  onRefresh,
  onRelease,
  pollPill,
  termLines,
  showRenewJump,
}: {
  deployment: Deployment
  canPlayground: boolean
  curlExample: string | null
  curlCopied: boolean
  onCopyCurl: () => void
  onRefresh: () => void
  onRelease: () => void
  pollPill: ReactNode
  termLines: Array<{ label: string; value: string }>
  showRenewJump: boolean
}) {
  const { t } = useTranslation()
  const d = deployment
  const stateLabel = humanStateLabel(d.state, { t, domain: 'deployment' })
  return (
    <BlueprintGridCell className="bg-enterprise-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-semibold text-enterprise-text">{t('deploymentDetail.access.title')}</h2>
        <Badge variant={stateBadge(d.state)} className="shrink-0 whitespace-nowrap font-mono text-xs" title={stateLabel.hint ? `${stateLabel.label} · ${stateLabel.hint}` : d.state}>
          {stateLabel.label}
        </Badge>
        {pollPill}
      </div>
      <p className="mt-1 text-xs leading-4 text-enterprise-muted">{t('deploymentDetail.access.desc')}</p>
      {termLines.length > 0 ? (
        <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs">
          {termLines.map((line) => (
            <div key={line.label} className="flex items-baseline gap-1.5">
              <dt className="text-enterprise-muted">{line.label}</dt>
              <dd className="font-mono tabular-nums text-enterprise-text">{line.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {curlExample ? (
        <div className="mt-3 space-y-2 rounded-none border border-enterprise-border bg-enterprise-bg p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-enterprise-text">{t('deploymentDetail.curlExample.title')}</p>
            <Button type="button" size="sm" variant="outline" onClick={onCopyCurl} className="h-7 shrink-0 gap-1 px-2.5 text-xs">
              {curlCopied ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
              {curlCopied ? t('common.copied') : t('common.copy')}
            </Button>
          </div>
          <pre tabIndex={0} aria-label={t('deploymentDetail.curlExample.title')} className="overflow-x-auto whitespace-pre rounded-none bg-enterprise-terminal p-3 font-mono text-xs leading-5 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
            {curlExample}
          </pre>
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {canPlayground ? (
          <Link to={`/playground?deployment=${encodeURIComponent(d.name)}`} className="inline-flex min-h-9 items-center rounded-full bg-enterprise-indigo px-4 text-xs font-medium tabular-nums text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
            {t('deploymentDetail.playground')}
          </Link>
        ) : (
          <Button type="button" variant="outline" size="sm" disabled title={t('deploymentDetail.details.availableWhenReady')} className="min-h-9 px-4 text-xs tabular-nums">
            {t('deploymentDetail.playground')}
          </Button>
        )}
        <Link to="/api-keys" className={linkCls}>
          {t('nav.keys')}
        </Link>
        <Link to={`/observability?tab=inspect&deploymentId=${encodeURIComponent(d.id)}`} className={linkCls}>
          {t('consoleUx.handoff.inspectInObs')}
        </Link>
        {d.projectId ? (
          <Link to={`/projects/${encodeURIComponent(d.projectId)}`} className={linkCls}>
            {t('nav.projects')}
          </Link>
        ) : null}
        {showRenewJump ? (
          <a href="#dep-renew" className={linkCls}>
            {t('deploymentDetail.access.renewJump')}
          </a>
        ) : null}
        <Button type="button" variant="secondary" size="sm" onClick={onRefresh} className="min-h-9 px-4 text-xs tabular-nums">
          {t('deploymentDetail.refresh')}
        </Button>
        {d.state !== 'failed' ? (
          <Button type="button" variant="destructive-outline" size="sm" onClick={onRelease} className="min-h-9 px-4 text-xs tabular-nums">
            {t('deploymentDetail.release')}
          </Button>
        ) : null}
      </div>
    </BlueprintGridCell>
  )
}

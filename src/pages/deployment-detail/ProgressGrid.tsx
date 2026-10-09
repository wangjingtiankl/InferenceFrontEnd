import { Badge, stateBadge } from '@/components/ui/badge'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import { DEPLOYMENT_MAIN_FLOW, DEPLOYMENT_IDLE_BRANCH, DEPLOYMENT_AUX_STATES } from '@/lib/states'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'
import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'

export function ProgressGrid({ activeState, pollPill }: { activeState: string; pollPill: ReactNode }) {
  const { t } = useTranslation()
  return (
    <>
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-enterprise-text">{t('deploymentDetail.progress.title')}</h2>
              <p className="text-xs leading-4 text-enterprise-muted">{t('deploymentDetail.progress.desc', { seconds: DEPLOYMENT_POLL_MS / 1000 })}</p>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface p-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2" aria-live="polite" aria-atomic="true">
              {pollPill}
              <span className="font-mono text-xs text-enterprise-muted">{t('deploymentDetail.progress.stateVia', { state: activeState })}</span>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium tracking-wide text-enterprise-muted">{t('deploymentDetail.progress.mainFlow')}</div>
              <BlueprintGrid className="gap-px bg-enterprise-border rounded-none overflow-hidden" cols={2}>
                {DEPLOYMENT_MAIN_FLOW.map((s, idx) => {
                  const n = String(idx + 1).padStart(2, '0')
                  const active = activeState === s
                  return (
                    <NumberedRow
                      key={s}
                      num={n}
                      title={s}
                      description={t(`deployments.stateDescriptions.${s}`, { defaultValue: s })}
                      className={active ? 'bg-enterprise-indigo/10 focus-visible:ring-enterprise-indigo' : 'focus-visible:ring-enterprise-indigo'}
                    >
                      <span className="mt-1 inline-flex">
                        <Badge variant={stateBadge(s)} className={`font-mono text-xs${active ? ' ring-1 ring-enterprise-indigo/20' : ''}`}>{s}</Badge>
                      </span>
                    </NumberedRow>
                  )
                })}
              </BlueprintGrid>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium tracking-wide text-enterprise-muted">{t('deploymentDetail.progress.idleBranch')}</div>
              <BlueprintGrid className="gap-px bg-enterprise-border rounded-none overflow-hidden" cols={2}>
                {DEPLOYMENT_IDLE_BRANCH.map((s, idx) => {
                  const n = String(DEPLOYMENT_MAIN_FLOW.length + idx + 1).padStart(2, '0')
                  const active = activeState === s
                  return (
                    <NumberedRow
                      key={s}
                      num={n}
                      title={s}
                      description={t(`deployments.stateDescriptions.${s}`, { defaultValue: s })}
                      className={active ? 'bg-enterprise-indigo/10 focus-visible:ring-enterprise-indigo' : 'focus-visible:ring-enterprise-indigo'}
                    >
                      <span className="mt-1 inline-flex">
                        <Badge variant={stateBadge(s)} className="font-mono text-xs">{s}</Badge>
                      </span>
                    </NumberedRow>
                  )
                })}
                {DEPLOYMENT_AUX_STATES.map((s, idx) => {
                  const n = String(DEPLOYMENT_MAIN_FLOW.length + DEPLOYMENT_IDLE_BRANCH.length + idx + 1).padStart(2, '0')
                  const active = activeState === s
                  return (
                    <NumberedRow
                      key={s}
                      num={n}
                      title={s}
                      description={t(`deployments.stateDescriptions.${s}`, { defaultValue: s })}
                      className={active ? 'bg-enterprise-indigo/10 focus-visible:ring-enterprise-indigo' : 'focus-visible:ring-enterprise-indigo'}
                    >
                      <span className="mt-1 inline-flex">
                        <Badge variant={stateBadge(s)} className="font-mono text-xs">{s}</Badge>
                      </span>
                    </NumberedRow>
                  )
                })}
              </BlueprintGrid>
              <p className="text-xs text-enterprise-muted">{t('deploymentDetail.progress.autoScaleHint')}</p>
            </div>
          </BlueprintGridCell>
    </>
  )
}

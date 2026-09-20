import type { Dispatch, SetStateAction } from 'react'
import { Button } from '@/components/ui/button'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { BlueprintGrid } from '@/components/blueprint/BlueprintGrid'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import { DEPLOYMENT_AUX_STATES, DEPLOYMENT_IDLE_BRANCH, DEPLOYMENT_MAIN_FLOW } from '@/lib/states'
import { useTranslation } from 'react-i18next'

type Props = {
  stateCounts: Record<string, number>
  glossaryOpen: boolean
  setGlossaryOpen: Dispatch<SetStateAction<boolean>>
}

export function DeploymentStateDiagram({ stateCounts, glossaryOpen, setGlossaryOpen }: Props) {
  const { t } = useTranslation()

  return (
    <>
      {/* 部署状态说明 — 折叠文档：状态机图/辅助状态/词汇表收进 details，不再占据首屏；原始枚举仅在此展示 */}
      <details className="rounded-none border border-enterprise-border bg-enterprise-bg">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 px-4 py-2 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
        <span>{t('deployments.stateMachine.detailsSummary')}</span>
        <span className="ml-auto font-mono text-enterprise-subtle" aria-hidden="true">?</span>
      </summary>
      <div className="space-y-3 border-t border-enterprise-border p-4">
        <p className="font-mono text-xs text-enterprise-muted">{t('deployments.stateMachine.title')}</p>

        {/* Main flow row: 4 cells in single row, highlighted when count>0 */}
        <div className="grid grid-cols-4 gap-px bg-enterprise-border border border-enterprise-border rounded-none overflow-hidden">
          {DEPLOYMENT_MAIN_FLOW.map((s) => {
            const cnt = stateCounts[s] ?? 0
            const present = cnt > 0
            const h = humanStateLabel(s, { t, domain: 'deployment' })
            return (
              <div
                key={s}
                className={`relative p-3 ${present ? 'bg-[#6366F1]/15 ring-1 ring-inset ring-[#6366F1]/30 opacity-100' : 'bg-enterprise-bg opacity-60'}`}
                aria-label={`${s} ${cnt} deployments`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-mono text-xs font-semibold tracking-tight ${present ? 'text-white' : 'text-enterprise-muted'}`}>{h.label}</span>
                  {cnt > 0 ? <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-enterprise-indigo px-1.5 font-mono text-xs font-bold text-white tabular-nums">{cnt}</span> : <span className="font-mono text-xs text-enterprise-subtle">0</span>}
                </div>
                <p className={`mt-1 font-mono text-xs leading-4 ${present ? 'text-enterprise-text' : 'text-enterprise-subtle'}`}>{t(`deployments.stateDescriptions.${s}`, { defaultValue: s })}</p>
                <span className="mt-2 inline-flex">
                  <Badge variant={stateBadge(s)} className="font-mono text-xs" title={s}>{s}</Badge>
                </span>
              </div>
            )
          })}
        </div>

        {/* Idle branch row: muted secondary */}
        <div className="border border-enterprise-border bg-enterprise-bg p-2">
          <div className="flex items-center gap-2 font-mono text-xs text-enterprise-subtle">
            <span aria-hidden="true">└─</span>
            <span>{t('deployments.stateMachine.idleBranch')}</span>
            <span className="text-enterprise-muted" aria-hidden="true">·</span>
            <span className="text-enterprise-muted">{t('deployments.stateMachine.autoscale')}</span>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-px bg-enterprise-border border border-enterprise-border rounded-none overflow-hidden">
            {DEPLOYMENT_IDLE_BRANCH.map((s) => {
              const cnt = stateCounts[s] ?? 0
              const present = cnt > 0
              const h = humanStateLabel(s, { t, domain: 'deployment' })
              return (
                <div key={s} className={`px-3 py-2 ${present ? 'bg-[#6366F1]/15 ring-1 ring-inset ring-[#6366F1]/30 opacity-100' : 'bg-enterprise-bg opacity-60'}`}>
                  <div className="flex items-center justify-between gap-1">
                    <span className={`font-mono text-xs font-medium tracking-tight ${present ? 'text-white font-bold' : 'text-enterprise-subtle'}`}>{h.label}</span>
                    <span className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-xs tabular-nums ${present ? 'bg-enterprise-indigo text-white font-bold' : 'bg-enterprise-border text-enterprise-subtle'}`}>{cnt}</span>
                  </div>
                  <p className={`mt-0.5 font-mono text-xs leading-4 ${present ? 'text-enterprise-text' : 'text-enterprise-subtle'}`}>{t(`deployments.stateDescriptions.${s}`, { defaultValue: s })}</p>
                  <span className="mt-1 inline-flex">
                    <Badge variant={stateBadge(s)} className="font-mono text-xs scale-90 origin-left" title={s}>{s}</Badge>
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* AUX states: pills + glossary */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-enterprise-subtle">{t('deployments.stateMachine.aux')}</span>
          {DEPLOYMENT_AUX_STATES.map((s) => {
            const cnt = stateCounts[s] ?? 0
            const present = cnt > 0
            const h = humanStateLabel(s, { t, domain: 'deployment' })
            return (
              <span key={s} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-xs ${present ? 'border-enterprise-indigo bg-[#6366F1]/15 text-enterprise-indigo' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted opacity-70'}`}>
                <Badge variant={stateBadge(s)} className="font-mono text-xs scale-90" title={s}>{s}</Badge>
                <span className="tabular-nums">{cnt}</span>
                <span className="hidden sm:inline text-enterprise-subtle">{h.label}</span>
              </span>
            )
          })}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setGlossaryOpen((v) => !v)}
            aria-expanded={glossaryOpen}
            aria-controls="deploy-glossary"
            className="ml-auto font-mono text-xs"
          >
            {glossaryOpen ? t('deployments.glossary.hide') : t('deployments.glossary.show')}
          </Button>
        </div>
        {glossaryOpen ? (
          <div id="deploy-glossary" className="space-y-2 border border-enterprise-border bg-enterprise-surface p-3">
            <p className="font-mono text-xs font-medium text-enterprise-text">{t('deployments.glossary.title')}</p>
            <BlueprintGrid className="gap-px bg-enterprise-border rounded-none overflow-hidden" cols={2}>
              {([...DEPLOYMENT_MAIN_FLOW, ...DEPLOYMENT_IDLE_BRANCH, ...DEPLOYMENT_AUX_STATES] as const).map((s, idx) => {
                const n = String(idx + 1).padStart(2, '0')
                return (
                  <NumberedRow
                    key={s}
                    num={n}
                    title={s}
                    description={t(`deployments.stateDescriptions.${s}`, { defaultValue: s })}
                    className="focus-visible:ring-enterprise-indigo"
                  >
                    <span className="mt-1 inline-flex items-center gap-2">
                      <Badge variant={stateBadge(s)} className="font-mono text-xs">{s}</Badge>
                      <span className="font-mono text-xs tabular-nums text-enterprise-muted">{stateCounts[s] ?? 0}</span>
                    </span>
                  </NumberedRow>
                )
              })}
            </BlueprintGrid>
          </div>
        ) : null}
      </div>
      </details>
    </>
  )
}

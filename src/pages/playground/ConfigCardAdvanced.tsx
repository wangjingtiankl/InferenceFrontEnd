import { ChevronDown, ChevronUp } from 'lucide-react'
import { Input, Label } from '@/components/ui/input'
import { useTranslation } from 'react-i18next'
import { ROUTE_PATH } from './shared'
import type { ModelRoute } from './shared'
import type { Deployment } from '@/types/api'
import type { Dispatch, SetStateAction } from 'react'

export function ConfigCardAdvanced({
  advancedOpen,
  setAdvancedOpen,
  advancedSummary,
  modelRoute,
  setModelRoute,
  temperature,
  setTemperature,
  maxTokens,
  setMaxTokens,
  stream,
  setStream,
  deployment,
  setDeployment,
  streamableDeployments,
  activeOrgId,
  stateLabel,
}: {
  advancedOpen: boolean
  setAdvancedOpen: Dispatch<SetStateAction<boolean>>
  advancedSummary: string
  modelRoute: ModelRoute
  setModelRoute: Dispatch<SetStateAction<ModelRoute>>
  temperature: string | number
  setTemperature: (v: number) => void
  maxTokens: string | number
  setMaxTokens: (v: number) => void
  stream: boolean
  setStream: (v: boolean) => void
  deployment: string
  setDeployment: (v: string) => void
  streamableDeployments: Deployment[]
  activeOrgId: string | null
  stateLabel: (d: Deployment) => string
}) {
  const { t } = useTranslation()
  return (
          <details
            open={advancedOpen}
            onToggle={(e) => setAdvancedOpen((e.currentTarget as HTMLDetailsElement).open)}
            className="rounded-none border border-transparent bg-enterprise-raised px-3 py-2.5 transition-colors"
          >
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-enterprise-text">
              <span className="shrink-0">{t('playground.advancedTitle')}</span>
              {!advancedOpen && (
                <span className="min-w-0 flex-1 truncate font-mono text-xs font-normal text-enterprise-muted" title={advancedSummary}>
                  {advancedSummary}
                </span>
              )}
              <span className="ml-auto shrink-0 text-enterprise-muted" aria-hidden="true">
                {advancedOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </span>
            </summary>
            <div className="mt-3 grid gap-3 md:grid-cols-4">
              <div className="space-y-1.5">
                <span id="pg-route-label" className="block text-xs font-medium tracking-tight text-enterprise-muted">{t('playground.routeLabel')}</span>
                <div role="radiogroup" aria-labelledby="pg-route-label" aria-describedby="pg-route-help" className="flex flex-wrap gap-1.5">
                  {(['chat', 'completions', 'embeddings', 'messages'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      role="radio"
                      aria-checked={modelRoute === r}
                      onClick={() => setModelRoute(r)}
                      className={`inline-flex min-h-7 items-center rounded-full border px-3 py-1 font-mono text-xs font-medium tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${modelRoute === r ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text'}`}
                      title={ROUTE_PATH[r]}
                    >
                      {ROUTE_PATH[r]}
                    </button>
                  ))}
                </div>
                <p id="pg-route-help" className="text-xs leading-4 text-enterprise-muted">
                  {t('playground.routeHelp')}
                </p>
              </div>
              {modelRoute !== 'embeddings' ? (
              <>
              <div className="space-y-1.5">
                <Label htmlFor="pg-temperature">{t('playground.temperatureLabel')}</Label>
                <Input
                  id="pg-temperature"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={0}
                  max={2}
                  value={temperature}
                  onChange={(e) => {
                    const v = e.target.value === '' ? 0 : Number(e.target.value)
                    setTemperature(Number.isFinite(v) ? v : 0)
                  }}
                  className="font-mono text-sm"
                />
                <p className="text-xs leading-4 text-enterprise-muted">{t('playground.temperatureHelp')}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pg-maxtokens">{t('playground.maxTokensLabel')}</Label>
                <Input
                  id="pg-maxtokens"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={8192}
                  value={maxTokens}
                  onChange={(e) => {
                    const v = e.target.value === '' ? 1 : Number(e.target.value)
                    setMaxTokens(Number.isFinite(v) ? Math.floor(v) : 1)
                  }}
                  className="font-mono text-sm"
                />
                <p className="text-xs leading-4 text-enterprise-muted">{t('playground.maxTokensHelp')}</p>
              </div>
              <div className="space-y-1.5 flex flex-col justify-end pb-1">
                <Label htmlFor="pg-stream" className="sr-only">{t('playground.streamToggleAria')}</Label>
                <label htmlFor="pg-stream" className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <input
                    id="pg-stream"
                    type="checkbox"
                    checked={stream}
                    onChange={(e) => setStream(e.target.checked)}
                    className="h-4 w-4 rounded-none border-enterprise-border text-enterprise-indigo transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-0"
                  />
                  {t('playground.streamResponse')}
                </label>
                <p className="text-xs leading-4 text-enterprise-muted">{stream ? t('playground.sseStreaming') : t('playground.singleJson')}</p>
              </div>
              </>
              ) : null}
            </div>
            <div className="mt-3 space-y-1.5 border-t border-enterprise-border-subtle pt-3">
              <Label htmlFor="deployment-manual">{t('playground.manualDeploymentLabel')}</Label>
              <Input
                id="deployment-manual"
                list="deployment-list"
                value={deployment}
                onChange={(e) => setDeployment(e.target.value)}
                placeholder={t('playground.deploymentPlaceholder')}
                className="font-mono text-sm"
                aria-label={t('playground.aria.manualDeployment')}
                disabled={!activeOrgId}
                autoComplete="off"
                spellCheck={false}
              />
              <datalist id="deployment-list">
                {streamableDeployments.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name} ({stateLabel(d)})
                  </option>
                ))}
              </datalist>
              <p className="text-xs leading-4 text-enterprise-muted">{t('playground.manualDeploymentHelp')}</p>
            </div>
          </details>
  )
}

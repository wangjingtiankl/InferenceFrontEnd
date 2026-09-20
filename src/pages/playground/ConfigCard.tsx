import { useEffect, useState } from 'react'
import type { Dispatch, ReactNode, RefObject, SetStateAction } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ChevronDown, ChevronUp, Eye, EyeOff, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { Input, Label, Textarea } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { shortId } from '@/lib/unwrap'
import type { Deployment } from '@/types/api'
import type { ApiKeyField } from './useApiKeyField'
import { ROUTE_PATH, clamp } from './shared'
import type { ModelRoute } from './shared'

export type ConfigCardProps = {
  deployment: string
  setDeployment: Dispatch<SetStateAction<string>>
  deploymentRef: RefObject<HTMLInputElement | null>
  allDeployments: Deployment[]
  streamableDeployments: Deployment[]
  isDeploymentInvalid: boolean
  isModelMissing: boolean
  isAuthMissing: boolean
  isOrgMissing: boolean
  activeOrgId: string | null
  keyField: ApiKeyField
  modelRoute: ModelRoute
  setModelRoute: Dispatch<SetStateAction<ModelRoute>>
  temperature: number
  setTemperature: Dispatch<SetStateAction<number>>
  maxTokens: number
  setMaxTokens: Dispatch<SetStateAction<number>>
  stream: boolean
  setStream: Dispatch<SetStateAction<boolean>>
  prompt: string
  setPrompt: Dispatch<SetStateAction<string>>
  loading: boolean
  isStreaming: boolean
  showUndo: boolean
  onRun: () => void
  onAbort: () => void
  onClear: () => void
  onUndo: () => void
  children?: ReactNode
}

export function ConfigCard({
  deployment,
  setDeployment,
  deploymentRef,
  allDeployments,
  streamableDeployments,
  isDeploymentInvalid,
  isModelMissing,
  isAuthMissing,
  isOrgMissing,
  activeOrgId,
  keyField,
  modelRoute,
  setModelRoute,
  temperature,
  setTemperature,
  maxTokens,
  setMaxTokens,
  stream,
  setStream,
  prompt,
  setPrompt,
  loading,
  isStreaming,
  showUndo,
  onRun,
  onAbort,
  onClear,
  onUndo,
  children,
}: ConfigCardProps) {
  const { t } = useTranslation()
  const { apiKey, setApiKey, showKey, setShowKey, saved, isValidSk, storedKey, apiKeyRef, save } = keyField

  const [advancedOpen, setAdvancedOpen] = useState(() => {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem('playground_advanced_open') === 'true' : false
    } catch {
      return false
    }
  })

  // persist advanced disclosure
  useEffect(() => {
    try {
      window.localStorage.setItem('playground_advanced_open', String(advancedOpen))
    } catch {
      // ignore quota
    }
  }, [advancedOpen])

  const clampedTempForDisplay = clamp(Number(temperature), 0, 2)
  const clampedMaxForDisplay = clamp(Math.floor(Number(maxTokens) || 256), 1, 8192)
  const advancedSummary = t('playground.advancedSummary', {
    path: ROUTE_PATH[modelRoute],
    temp: clampedTempForDisplay,
    tokens: clampedMaxForDisplay,
    mode: stream ? t('playground.modeStreaming') : t('playground.modeNonStreaming'),
  })

  const deploymentInvalidForA11y = isDeploymentInvalid
  const deploymentMissing = isModelMissing && !deployment.trim()
  const apiKeyMissing = isAuthMissing && !apiKey.trim()

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('playground.controlsTitle')}</CardTitle>
        <CardDescription>{t('playground.controlsDesc')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!apiKey.trim() && (
          <div className="border border-enterprise-border-strong bg-enterprise-raised rounded-control p-3 font-mono text-xs">
            {t('playground.noApiKey')}{' '}
            <Link to="/api-keys?return=/playground" className="underline decoration-[#6366F1] underline-offset-4">
              {t('playground.goCreate')} <ArrowRight className="h-3 w-3 inline" aria-hidden="true" />
            </Link>
            {t('playground.afterCreateAuto')}
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="deployment">{t('playground.deploymentLabel')}</Label>
            {streamableDeployments.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {streamableDeployments.slice(0, 4).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDeployment(d.name)}
                    className="inline-flex items-center gap-1.5 rounded-none border border-enterprise-border bg-enterprise-surface px-2 py-1 font-mono text-xs text-enterprise-muted hover:border-enterprise-border-strong hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-0 motion-transition-fast"
                    aria-label={t('playground.useDeployment', { name: d.name })}
                    title={`${d.name} · ${d.state}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${d.state === 'ready' || d.state === 'idle' ? '' : 'landing-status-pulse'}`}
                      style={{ backgroundColor: d.state === 'ready' || d.state === 'idle' ? '#22c55e' : '#6366F1' }}
                      aria-hidden="true"
                    />
                    <span className="max-w-[14ch] truncate">{d.name}</span>
                  </button>
                ))}
                {allDeployments.length - streamableDeployments.length > 0 && (
                  <span className="font-mono text-xs text-enterprise-subtle">
                    {t('playground.nonStreamable', { count: allDeployments.length - streamableDeployments.length })}
                  </span>
                )}
              </div>
            )}
            <div className="flex gap-2 items-start">
              <div className="flex-1 space-y-1.5">
                <Input
                  ref={deploymentRef}
                  id="deployment"
                  list="deployment-list"
                  value={deployment}
                  onChange={(e) => setDeployment(e.target.value)}
                  placeholder={t('playground.deploymentPlaceholder')}
                  className={`font-mono text-sm transition-colors ${deploymentMissing ? 'border-[#ef4444]/20 ring-2 ring-[#ef4444]/20' : deploymentInvalidForA11y ? 'border-[#6366F1]/30 ring-1 ring-[#6366F1]/20' : ''}`}
                  aria-label={t('playground.aria.deploymentName')}
                  aria-describedby="deployment-help"
                  aria-invalid={deploymentMissing || deploymentInvalidForA11y ? true : undefined}
                  disabled={!activeOrgId}
                  autoComplete="off"
                  spellCheck={false}
                />
                <datalist id="deployment-list">
                  {streamableDeployments.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name} ({d.state})
                    </option>
                  ))}
                </datalist>
                {deployment.trim() && (
                  <div className="rounded-none border border-transparent bg-enterprise-raised px-3 py-2 font-mono text-xs">
                    <span className="text-enterprise-subtle">{t('playground.modelField', { defaultValue: 'model:' })}</span> &quot;{deployment.trim()}&quot; <span className="text-enterprise-subtle">{t('playground.deploymentNameHint', { defaultValue: '← deployment.name' })}</span>
                  </div>
                )}
                {deploymentInvalidForA11y ? (
                  <p className="font-mono text-xs leading-4 text-enterprise-danger" role="alert">
                    {t('playground.notStreamable')}
                    <span className="mx-1" aria-hidden="true">
                      ·
                    </span>
                    <a href="/deployments" className="underline hover:text-enterprise-danger">{t('playground.viewDeployments')}</a>
                  </p>
                ) : deploymentMissing ? (
                  <p id="deployment-help" className="text-xs leading-4 text-enterprise-danger">
                    {t('playground.deploymentNameRequired')}
                  </p>
                ) : (
                  <p id="deployment-help" className="text-xs leading-4 text-enterprise-muted">
                    {t('playground.deploymentHelp')}
                    <span className="mx-1" aria-hidden="true">
                      ·
                    </span>
                    <a href="/deployments" className="underline hover:text-enterprise-text">{t('playground.viewDeployments')}</a>
                    {streamableDeployments.length > 0 && (
                      <span className="ml-1 font-mono">
                        <span aria-hidden="true">· </span>
                        {t('playground.readyCount', { count: streamableDeployments.length })}
                      </span>
                    )}
                  </p>
                )}
                {isOrgMissing && (
                  <p className="text-xs leading-4 text-enterprise-danger" role="alert">{t('playground.noOrg')}</p>
                )}
              </div>
              <Badge
                variant="outline"
                className="font-mono text-xs shrink-0 mt-1.5"
                aria-label={t('playground.activeDeploymentsAria', { active: streamableDeployments.length, total: allDeployments.length })}
                title={t('playground.streamableTitle', { active: streamableDeployments.length, total: allDeployments.length })}
              >
                {t('playground.activeDeployments', { active: streamableDeployments.length, total: allDeployments.length })}
              </Badge>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-xs text-enterprise-subtle" aria-label={t('playground.aria.activeOrgContext')}>
              <span>{t('playground.org')} {activeOrgId ? shortId(activeOrgId) : '—'} ✓</span>
              {activeOrgId && <CopyableId id={activeOrgId} len={8} />}
            </div>
            <Label htmlFor="pg-apikey">{t('playground.apiKeyLabel')}</Label>
            <div className="flex gap-2 items-start">
              <div className="relative flex-1">
                <Input
                  ref={apiKeyRef}
                  id="pg-apikey"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  onBlur={() => setApiKey((v) => v.trim())}
                  placeholder={t('playground.apiKeyPlaceholder')}
                  type={showKey ? 'text' : 'password'}
                  aria-describedby="apikey-hint"
                  aria-invalid={!isValidSk && apiKey.length > 0 ? true : apiKeyMissing ? true : undefined}
                  className={`font-mono text-sm pr-10 transition-colors ${!isValidSk && apiKey.length > 0 ? 'border-enterprise-danger ring-1 ring-[#ef4444]/20' : apiKeyMissing ? 'border-[#ef4444]/20 ring-2 ring-[#ef4444]/20' : ''}`}
                  autoComplete="off"
                  spellCheck={false}
                />
                <IconButton
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? t('playground.hideApiKey') : t('playground.showApiKey')}
                  className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2 text-enterprise-muted hover:text-enterprise-text"
                  title={showKey ? t('playground.hideApiKey') : t('playground.showApiKey')}
                >
                  {showKey ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </IconButton>
              </div>
              <Button
                size="sm"
                variant={isValidSk ? 'default' : 'outline'}
                onClick={save}
                type="button"
                disabled={!isValidSk}
                className="mt-0.5 shrink-0"
              >{t('playground.save')}</Button>
              {saved && (
                <Badge variant="success" className="font-mono text-xs mt-1 shrink-0" aria-label={t('playground.savedForOrg')}>{t('playground.saved')}</Badge>
              )}
            </div>
            <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
              {saved ? t('playground.savedForOrg') : ''}
            </div>
            <p id="apikey-hint" className="text-xs leading-4 text-enterprise-muted">
              <a href="/api-keys" className="underline hover:text-enterprise-text">{t('playground.createApiKeyHint')}</a>{' '}
              {t('playground.secureHint')}
              {storedKey && activeOrgId && (
                <span className="ml-2 font-mono text-xs text-enterprise-indigo">{t('playground.savedFor', { id: activeOrgId.slice(0, 8) })}</span>
              )}
              {!isValidSk && apiKey.length > 0 ? <span className="ml-2 text-enterprise-danger">{t('playground.apiKeyNeedPrefix')}</span> : null}
            </p>
          </div>
        </div>

        <details
          open={advancedOpen}
          onToggle={(e) => setAdvancedOpen((e.currentTarget as HTMLDetailsElement).open)}
          className="rounded-none border border-transparent bg-enterprise-raised p-3 transition-colors"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-enterprise-text">
            <span>{t('playground.advancedTitle')}</span>
            {!advancedOpen && (
              <span className="ml-auto truncate font-mono text-xs font-normal text-enterprise-muted" title={advancedSummary}>
                {advancedSummary}
              </span>
            )}
            <span className="text-enterprise-muted ml-1 shrink-0" aria-hidden="true">
              {advancedOpen ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </span>
          </summary>
          <div className="mt-4 grid gap-4 md:grid-cols-4">
            <div className="space-y-1.5">
              <span id="pg-route-label" className="block font-mono text-xs font-medium tracking-tight text-enterprise-muted">{t('playground.routeLabel')}</span>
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
          </div>
        </details>

        <div className="space-y-1.5 rounded-none border border-transparent bg-enterprise-raised p-3">
          <Label htmlFor="pg-prompt">{t('playground.promptLabel')}</Label>
          <Textarea
            id="pg-prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
            placeholder={t('playground.promptPlaceholder')}
            className="border-transparent bg-enterprise-raised focus-visible:border-enterprise-indigo"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={onRun}
            disabled={loading || isStreaming || !deployment.trim() || !apiKey.trim()}
            aria-busy={loading || isStreaming || undefined}
            variant="default"
            type="button"
            className={`transition-colors ${loading || isStreaming ? 'motion-safe:animate-pulse' : ''}`}
          >
            {loading || isStreaming ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                {t('playground.running')}
              </>
            ) : stream ? (
              t('playground.runStream')
            ) : (
              t('playground.run')
            )}
          </Button>
          <Button
            variant="outline"
            onClick={onAbort}
            disabled={!loading && !isStreaming}
            type="button"
            className={`transition-colors ${loading || isStreaming ? 'motion-safe:animate-pulse border-[#6366F1]/30' : ''}`}
            aria-busy={loading || isStreaming || undefined}
          >{t('playground.stop')}</Button>
          <Button variant="ghost" onClick={onClear} type="button" className="transition-colors">{t('playground.clear')}</Button>
          {showUndo && (
            <span className="inline-flex items-center gap-2 text-xs text-enterprise-muted">
              {t('playground.cleared')}
              <Button size="sm" variant="outline" onClick={onUndo} type="button" className="h-7 text-xs">{t('playground.undo')}</Button>
            </span>
          )}
        </div>

        {children}
      </CardContent>
    </Card>
  )
}

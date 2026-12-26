import { useEffect, useState } from 'react'
import type { Dispatch, ReactNode, RefObject, SetStateAction } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ChevronDown, ChevronUp, Eye, EyeOff, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, humanStateLabel } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { ListError } from '@/components/ui/list-row'
import { cn } from '@/lib/utils'
import { SK } from '@/lib/storageKeys'
import { useOpenOn } from '@/lib/use-open-on'
import type { Deployment } from '@/types/api'
import type { ApiKeyField } from './useApiKeyField'
import { ROUTE_PATH, clamp } from './shared'
import type { ModelRoute } from './shared'
import { ConfigCardAdvanced } from './ConfigCardAdvanced'

export type ConfigCardProps = {
  deployment: string
  setDeployment: Dispatch<SetStateAction<string>>
  deploymentRef: RefObject<HTMLSelectElement | null>
  allDeployments: Deployment[]
  streamableDeployments: Deployment[]
  deploymentsLoaded: boolean
  deploymentsPending: boolean
  deploymentsError: string | null
  onRetryDeployments: () => void
  isDeploymentInvalid: boolean
  isModelMissing: boolean
  isAuthMissing: boolean
  isOrgMissing: boolean
  activeOrgId: string | null
  orgName?: string | null
  compareTargetMissing?: boolean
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
  canClear: boolean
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
  deploymentsLoaded,
  deploymentsPending,
  deploymentsError,
  onRetryDeployments,
  isDeploymentInvalid,
  isModelMissing,
  isAuthMissing,
  isOrgMissing,
  activeOrgId,
  orgName,
  compareTargetMissing,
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
  canClear,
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
      return typeof window !== 'undefined' ? window.localStorage.getItem(SK.playgroundAdvanced) === 'true' : false
    } catch {
      return false
    }
  })
  const [mobileControlsOpen, setMobileControlsOpen] = useState(() => !deployment.trim() || !apiKey.trim())

  useOpenOn(!!deploymentsError || isModelMissing || isAuthMissing, () => setMobileControlsOpen(true))

  useEffect(() => {
    try {
      window.localStorage.setItem(SK.playgroundAdvanced, String(advancedOpen))
    } catch {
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

  const trimmedDeployment = deployment.trim()
  const streamableIds = new Set(streamableDeployments.map((d) => d.id))
  const nonStreamableDeployments = allDeployments.filter((d) => !streamableIds.has(d.id))
  const isCustomDeployment = trimmedDeployment !== '' && !allDeployments.some((d) => d.name === trimmedDeployment)
  const stateLabel = (d: Deployment) => humanStateLabel(d.state, { t, domain: 'deployment' }).label

  const deploymentInvalidForA11y = isDeploymentInvalid
  const deploymentMissing = isModelMissing && !trimmedDeployment
  const apiKeyMissing = isAuthMissing && !apiKey.trim()

  const deploymentBlockReason =
    deploymentsLoaded && allDeployments.length === 0
      ? t('playground.noDeploymentsYet')
      : deploymentsLoaded && streamableDeployments.length === 0
        ? t('playground.noReadyDeployments')
        : !trimmedDeployment
          ? t('playground.selectDeploymentFirst')
          : isDeploymentInvalid
            ? t('playground.notStreamable')
            : null
  const runBlockHint = deploymentBlockReason ?? (compareTargetMissing ? t('playground.compareTargetRequired') : null) ?? (!apiKey.trim() ? t('playground.enterApiKeyFirst') : null)
  const runDisabled = loading || isStreaming || deploymentBlockReason !== null || !apiKey.trim() || !!compareTargetMissing

  return (
    <Card>
      <CardHeader className="px-4 py-4 md:px-6">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1.5">
            <CardTitle>{t('playground.controlsTitle')}</CardTitle>
            <CardDescription>{t('playground.controlsDesc')}</CardDescription>
            {!mobileControlsOpen && trimmedDeployment ? (
              <p className="truncate text-xs text-enterprise-muted md:hidden">
                {t('playground.deploymentLabel')} · <span className="font-mono">{trimmedDeployment}</span>
              </p>
            ) : null}
          </div>
          <IconButton
            type="button"
            size="sm"
            onClick={() => setMobileControlsOpen((v) => !v)}
            aria-expanded={mobileControlsOpen}
            aria-controls="pg-controls-body"
            aria-label={mobileControlsOpen ? t('playground.collapseControls') : t('playground.expandControls')}
            title={mobileControlsOpen ? t('playground.collapseControls') : t('playground.expandControls')}
            className="-mr-1.5 -mt-1 shrink-0 md:hidden"
          >
            {mobileControlsOpen ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </IconButton>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 px-4 pb-4 md:px-6 md:pb-6">
        <div
          id="pg-controls-body"
          className={cn('space-y-3', mobileControlsOpen ? 'block' : 'hidden md:block')}
        >
          {!apiKey.trim() && (
            <div className="border border-enterprise-border-strong bg-enterprise-raised rounded-control p-3 text-xs">
              {t('playground.noApiKey')}{' '}
              <Link to="/api-keys?return=/playground" className="underline decoration-enterprise-indigo underline-offset-4">
                {t('playground.goCreate')} <ArrowRight className="h-3 w-3 inline" aria-hidden="true" />
              </Link>
              {t('playground.afterCreateAuto')}
            </div>
          )}
          <div className="grid gap-3">
            <div className="space-y-1.5">
              <div className="flex min-h-6 items-center justify-between gap-2">
                <Label htmlFor="deployment">{t('playground.deploymentLabel')}</Label>
                {deploymentsLoaded && (
                  <span
                    className="shrink-0 whitespace-nowrap font-mono text-xs text-enterprise-muted"
                    aria-label={t('playground.activeDeploymentsAria', { active: streamableDeployments.length, total: allDeployments.length })}
                    title={t('playground.streamableTitle', { active: streamableDeployments.length, total: allDeployments.length })}
                  >
                    {t('playground.activeDeployments', { active: streamableDeployments.length, total: allDeployments.length })}
                  </span>
                )}
              </div>
              <Select
                ref={deploymentRef}
                id="deployment"
                value={trimmedDeployment}
                onChange={(e) => setDeployment(e.target.value)}
                aria-label={t('playground.aria.deploymentName')}
                aria-describedby="deployment-help"
                aria-invalid={deploymentMissing || deploymentInvalidForA11y ? true : undefined}
                disabled={!activeOrgId}
                className={`font-mono text-sm transition-colors ${deploymentMissing ? 'border-enterprise-danger/20 ring-2 ring-enterprise-danger/20' : deploymentInvalidForA11y ? 'border-enterprise-indigo/30 ring-1 ring-enterprise-indigo/20' : ''}`}
              >
                <option value="">
                  {allDeployments.length > 0
                    ? t('playground.selectDeploymentPlaceholder')
                    : deploymentsLoaded
                      ? t('playground.noDeploymentsYet')
                      : !activeOrgId
                        ? t('playground.noOrg')
                        : deploymentsPending
                          ? t('playground.loadingDeployments')
                          : t('playground.loadDeploymentsFailed')}
                </option>
                {streamableDeployments.length > 0 && (
                  <optgroup label={t('playground.readyGroup', { count: streamableDeployments.length })}>
                    {streamableDeployments.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name} · {stateLabel(d)}
                      </option>
                    ))}
                  </optgroup>
                )}
                {nonStreamableDeployments.length > 0 && (
                  <optgroup label={t('playground.notReadyGroup', { count: nonStreamableDeployments.length })}>
                    {nonStreamableDeployments.map((d) => (
                      <option key={d.id} value={d.name} disabled>
                        {d.name} · {stateLabel(d)}
                      </option>
                    ))}
                  </optgroup>
                )}
                {isCustomDeployment && (
                  <option value={trimmedDeployment}>
                    {trimmedDeployment} · {t('playground.customDeployment')}
                  </option>
                )}
              </Select>
              {trimmedDeployment && (
                <div className="rounded-none border border-transparent bg-enterprise-raised px-3 py-1.5 font-mono text-xs">
                  <span className="text-enterprise-muted">{t('playground.modelField', { defaultValue: 'model:' })}</span> &quot;{trimmedDeployment}&quot; <span className="text-enterprise-muted">{t('playground.deploymentNameHint', { defaultValue: '← deployment.name' })}</span>
                </div>
              )}
              {deploymentInvalidForA11y ? (
                <p id="deployment-help" className="text-xs leading-4 text-enterprise-danger">
                  {t('playground.notStreamable')}
                  <span className="mx-1" aria-hidden="true">
                    ·
                  </span>
                  <Link to="/deployments" className="inline-flex min-h-7 items-center whitespace-nowrap underline hover:text-enterprise-danger">{t('playground.viewDeployments')}</Link>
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
                  <Link to="/deployments" className="inline-flex min-h-7 items-center whitespace-nowrap underline hover:text-enterprise-text">{t('playground.viewDeployments')}</Link>
                </p>
              )}
              {isOrgMissing && (
                <p className="text-xs leading-4 text-enterprise-danger">{t('playground.noOrg')}</p>
              )}
              {deploymentsError && (
                <ListError message={deploymentsError} onRetry={onRetryDeployments} />
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex min-h-6 items-center justify-between gap-2">
                <Label htmlFor="pg-apikey">{t('playground.apiKeyLabel')}</Label>
                <span
                  className="flex shrink-0 items-center gap-1 whitespace-nowrap text-xs text-enterprise-muted"
                  aria-label={t('playground.aria.activeOrgContext')}
                >
                  {t('playground.org')}
                  {orgName?.trim() ? (
                    <span className="max-w-[14ch] truncate font-medium text-enterprise-text" title={orgName.trim()}>{orgName.trim()}</span>
                  ) : activeOrgId ? (
                    <CopyableId id={activeOrgId} len={8} />
                  ) : (
                    <span aria-hidden="true">—</span>
                  )}
                </span>
              </div>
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
                    className={`font-mono text-sm pr-10 transition-colors ${!isValidSk && apiKey.length > 0 ? 'border-enterprise-danger ring-1 ring-enterprise-danger/20' : apiKeyMissing ? 'border-enterprise-danger/20 ring-2 ring-enterprise-danger/20' : ''}`}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <IconButton
                    type="button"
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
                  variant="outline"
                  onClick={save}
                  type="button"
                  disabled={!isValidSk}
                  className="mt-0.5 shrink-0"
                >{t('playground.save')}</Button>
                {saved && (
                  <Badge variant="success" className="text-xs mt-1 shrink-0" aria-label={t('playground.savedForOrg')}>{t('playground.saved')}</Badge>
                )}
              </div>
              <p id="apikey-hint" className="text-xs leading-4 text-enterprise-muted">
                <Link to="/api-keys" className="underline hover:text-enterprise-text">{t('playground.createApiKeyHint')}</Link>{' '}
                {t('playground.secureHint')}
                {storedKey && activeOrgId && (
                  <span className="ml-2 font-mono text-xs text-enterprise-indigo">{t('playground.savedFor', { id: orgName?.trim() || activeOrgId.slice(0, 8) })}</span>
                )}
                {!isValidSk && apiKey.length > 0 ? <span className="ml-2 text-enterprise-danger">{t('playground.apiKeyNeedPrefix')}</span> : null}
              </p>
            </div>
          </div>

          <ConfigCardAdvanced
            advancedOpen={advancedOpen}
            setAdvancedOpen={setAdvancedOpen}
            advancedSummary={advancedSummary}
            modelRoute={modelRoute}
            setModelRoute={setModelRoute}
            temperature={temperature}
            setTemperature={setTemperature}
            maxTokens={maxTokens}
            setMaxTokens={setMaxTokens}
            stream={stream}
            setStream={setStream}
            deployment={deployment}
            setDeployment={setDeployment}
            streamableDeployments={streamableDeployments}
            activeOrgId={activeOrgId}
            stateLabel={stateLabel}
          />

          <div className="space-y-1.5 rounded-none border border-transparent bg-enterprise-raised px-3 py-2.5">
            <Label htmlFor="pg-prompt">{t('playground.promptLabel')}</Label>
            <Textarea
              id="pg-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !runDisabled) {
                  e.preventDefault()
                  onRun()
                }
              }}
              rows={2}
              placeholder={t('playground.promptPlaceholder')}
              className="border-transparent bg-enterprise-raised focus-visible:border-enterprise-indigo"
            />
            <p className="text-xs text-enterprise-subtle">{t('playground.shortcutHint')}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={onRun}
            disabled={runDisabled}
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
          {!loading && !isStreaming && runBlockHint ? (
            <span className="text-xs text-enterprise-muted">{runBlockHint}</span>
          ) : null}
          <Button
            variant="outline"
            onClick={onAbort}
            disabled={!loading && !isStreaming}
            type="button"
            className={`transition-colors ${loading || isStreaming ? 'motion-safe:animate-pulse border-enterprise-indigo/30' : ''}`}
            aria-busy={loading || isStreaming || undefined}
          >{t('playground.stop')}</Button>
          <Button
            variant="outline"
            onClick={onClear}
            disabled={!canClear}
            type="button"
            className="transition-colors"
          >{t('playground.clear')}</Button>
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

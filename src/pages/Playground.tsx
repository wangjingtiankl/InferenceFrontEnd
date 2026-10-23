import { useEffect, useRef, useState } from 'react'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { useOrgQuery } from '@/lib/queries'
import { formatApiError } from '@/lib/api'
import { classifyCode } from '@/lib/error-taxonomy'
import { deploymentsKeys, fetchDeployments } from '@/lib/resources/deployments'
import { apiKeysKeys, fetchApiKeys } from '@/lib/resources/apiKeys'
import { useSearchParams } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { PageHeader } from '@/components/PageHeader'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { STREAMABLE_STATES } from '@/lib/states'
import { useTranslation } from 'react-i18next'
import { useApiKeyField } from '@/pages/playground/useApiKeyField'
import { useAutoFollow } from '@/pages/playground/useAutoFollow'
import { useInferenceRunner } from '@/pages/playground/useInferenceRunner'
import type { InferenceRunParams } from '@/pages/playground/useInferenceRunner'
import { ConfigCard } from '@/pages/playground/ConfigCard'
import { StatusPills } from '@/pages/playground/StatusPills'
import { OutputTerminal } from '@/pages/playground/OutputTerminal'
import { KeysTab } from '@/pages/playground/KeysTab'
import type { ModelRoute } from '@/pages/playground/shared'

// check-tokens only exempts setOutput(JSON.stringify(...)) in this file —
// keep the pretty-printer page-local and hand it to the runner.
function writeJsonOutput(j: unknown, setOutput: (v: string) => void): void {
  setOutput(JSON.stringify(j, null, 2))
}

export function Playground() {
  // Org switch = tenant-context reset: remount wipes key/deployment/output/
  // timers/abort state atomically instead of hand-clearing each field —
  // a stale key can never linger in the input or get persisted into the
  // new org's slot by run().
  const activeOrgId = useOrg((s) => s.activeOrgId)
  return <PlaygroundInner key={activeOrgId ?? ''} />
}

function PlaygroundInner() {
  const { t } = useTranslation()
  const { activeOrgId } = useOrg()
  // Playground fetches org-scoped deployments/keys — without an org the picker
  // would just be empty. The guard gives the standard no-org branch instead.
  const orgGuard = useOrgGuard({ titleKey: 'common.noOrgTitle', descKey: 'common.noOrgDesc' })
  const initialDep = typeof window !== 'undefined' ? (new URLSearchParams(window.location.search).get('deployment') ?? '') : ''
  const [deployment, setDeployment] = useState(initialDep)
  const [modelRoute, setModelRoute] = useState<ModelRoute>('chat')
  const [prompt, setPrompt] = useState('Hello, who are you?')
  const [stream, setStream] = useState(true)
  const [temperature, setTemperature] = useState(0.7)
  const [maxTokens, setMaxTokens] = useState(256)
  const [searchParams, setSearchParams] = useSearchParams()
  const VALID_TABS = ['experience', 'keys'] as const
  const rawTab = searchParams.get('tab')
  const activeTab = (VALID_TABS as readonly string[]).includes(rawTab ?? '') ? (rawTab as typeof VALID_TABS[number]) : 'experience'
  const setActiveTab = (tab: string) => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', tab)
    setSearchParams(next, { replace: true })
  }
  const tabRefs = useRef<Partial<Record<(typeof VALID_TABS)[number], HTMLButtonElement | null>>>({})
  // APG tabs, automatic activation: Arrow keys move focus AND select the tab,
  // Home/End jump to first/last. Focus is moved imperatively after selection.
  const onTablistKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const i = VALID_TABS.indexOf(activeTab)
    const next =
      e.key === 'Home'
        ? VALID_TABS[0]
        : e.key === 'End'
          ? VALID_TABS[VALID_TABS.length - 1]
          : e.key === 'ArrowRight'
            ? VALID_TABS[(i + 1) % VALID_TABS.length]
            : e.key === 'ArrowLeft'
              ? VALID_TABS[(i - 1 + VALID_TABS.length) % VALID_TABS.length]
              : undefined
    if (!next) return
    e.preventDefault()
    setActiveTab(next)
    tabRefs.current[next]?.focus()
  }
  const deploymentRef = useRef<HTMLSelectElement>(null)
  const keyField = useApiKeyField(activeOrgId)
  // run()/clear() reset auto-follow synchronously; the follow hook exists only
  // after this render commits, so its reset arrives via this ref indirection.
  const resetFollowRef = useRef<() => void>(() => {})
  const runner = useInferenceRunner({
    deploymentRef,
    apiKeyRef: keyField.apiKeyRef,
    restoreDemoKey: keyField.restoreDemoKey,
    resetFollow: () => resetFollowRef.current(),
    writeJsonOutput,
  })
  const follow = useAutoFollow(runner.output, runner.isStreaming)
  useEffect(() => {
    resetFollowRef.current = follow.reset
  }, [follow.reset])

  const deps = useOrgQuery(deploymentsKeys.list, (orgId) => fetchDeployments(orgId))
  const keysQ = useOrgQuery(
    apiKeysKeys.list,
    (orgId) => fetchApiKeys(orgId),
    { enabled: activeTab === 'keys' },
  )

  const allDeployments = deps.data?.deployments ?? []
  const streamableDeployments = allDeployments.filter((d) => STREAMABLE_STATES.has(d.state))
  const streamableNames = new Set(streamableDeployments.map((d) => d.name))
  const isDeploymentInvalid = deployment.trim().length > 0 && streamableDeployments.length > 0 && !streamableNames.has(deployment.trim())
  const canClear = runner.output.length > 0 || runner.rawEvents.length > 0 || runner.err !== null || runner.coldStart !== null

  // ONE code classifier (src/lib/error-taxonomy.ts) — no prefix/substring
  // double-checks; exact/prefix on code regardless of the domain prefix.
  const errHint = runner.errCode ? classifyCode(runner.errCode) : null
  const isModelMissing = errHint?.action === 'focus-model-field'
  const isAuthMissing = errHint?.action === 'focus-api-key'
  const isOrgMissing = errHint?.action === 'select-org'

  // ONE live region on the page: phase transitions only. The streaming <pre>,
  // per-tick countdowns and char counters stay silent — announcing every token
  // would be a screen-reader storm. Priority: error > key-saved > cold-start
  // hold > streaming > connecting > done-summary > idle — err first because
  // the 2s saved-notice window must never mask a failed run.
  const phaseAnnouncement = runner.err
    ? runner.retryAfter !== null
      ? `${runner.err} ${t('playground.retryAfter', { sec: runner.retryAfter })}`
      : runner.err
    : keyField.saved
      ? t('playground.savedForOrg')
      : runner.coldStart
        ? runner.coldStart
        : runner.isStreaming
          ? t('playground.streaming')
          : runner.loading
            ? t('playground.running')
            : runner.output
              ? t('playground.outputChars', { count: runner.output.length, total: runner.totalMs ?? '?' })
              : ''

  const runParams: InferenceRunParams = {
    deployment,
    apiKey: keyField.apiKey,
    modelRoute,
    prompt,
    stream,
    temperature,
    maxTokens,
  }
  const onRun = () => void runner.run(runParams)

  // No org context → the standard no-org branch (the guard owns the inset),
  // exactly like the other console pages. Every hook above already ran, so
  // the hook count stays stable across the ready/blocked transition.
  if (orgGuard.state !== 'ready') {
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader titleKey="playground.title" />
        </div>
        {orgGuard.node}
      </BlueprintShell>
    )
  }

  return (
    <BlueprintShell>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {phaseAnnouncement}
      </div>
      <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
        <PageHeader
          titleKey="playground.title"
          actions={
            <Badge variant="secondary" className="cursor-default text-xs" aria-label={t('playground.secureInference')}>
              {t('playground.secureInference')}
            </Badge>
          }
        />
      </div>

      <div
        className="flex items-center gap-2 border-b border-enterprise-border bg-enterprise-bg px-4"
        role="tablist"
        aria-label={t('playground.tabs.aria', { defaultValue: '演练场标签页' })}
        onKeyDown={onTablistKeyDown}
      >
        <button
          type="button"
          role="tab"
          id="pg-tab-experience"
          aria-selected={activeTab === 'experience'}
          aria-controls="pg-panel-experience"
          tabIndex={activeTab === 'experience' ? 0 : -1}
          ref={(el) => {
            tabRefs.current.experience = el
          }}
          onClick={() => setActiveTab('experience')}
          className={`inline-flex min-h-10 items-center rounded-full border px-3 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${activeTab === 'experience' ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-text'}`}
        >
          {t('playground.tabs.experience', { defaultValue: '体验' })}
        </button>
        <button
          type="button"
          role="tab"
          id="pg-tab-keys"
          aria-selected={activeTab === 'keys'}
          aria-controls="pg-panel-keys"
          tabIndex={activeTab === 'keys' ? 0 : -1}
          ref={(el) => {
            tabRefs.current.keys = el
          }}
          onClick={() => setActiveTab('keys')}
          className={`inline-flex min-h-10 items-center rounded-full border px-3 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${activeTab === 'keys' ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-text'}`}
        >
          {t('playground.tabs.keys', { defaultValue: '密钥' })}
        </button>
      </div>

      {/* both panels stay mounted so every tab's aria-controls resolves;
          contents mount lazily — KeysTab's fetches stay enabled-gated */}
      <div
        role="tabpanel"
        id="pg-panel-keys"
        aria-labelledby="pg-tab-keys"
        tabIndex={0}
        hidden={activeTab !== 'keys'}
        className="p-4 md:p-6"
      >
        {activeTab === 'keys' ? <KeysTab keysData={keysQ.data} /> : null}
      </div>
      <div
        role="tabpanel"
        id="pg-panel-experience"
        aria-labelledby="pg-tab-experience"
        tabIndex={0}
        hidden={activeTab !== 'experience'}
        className="space-y-4 p-4 md:space-y-6 md:p-6"
      >
        {activeTab === 'experience' ? (
          <>
            <ConfigCard
              deployment={deployment}
              setDeployment={setDeployment}
              deploymentRef={deploymentRef}
              allDeployments={allDeployments}
              streamableDeployments={streamableDeployments}
              deploymentsLoaded={deps.data !== undefined}
              deploymentsPending={deps.isPending}
              deploymentsError={deps.isError ? formatApiError(deps.error, t('playground.loadDeploymentsFailed')) : null}
              onRetryDeployments={() => void deps.refetch()}
              isDeploymentInvalid={isDeploymentInvalid}
              isModelMissing={isModelMissing}
              isAuthMissing={isAuthMissing}
              isOrgMissing={isOrgMissing}
              activeOrgId={activeOrgId}
              keyField={keyField}
              modelRoute={modelRoute}
              setModelRoute={setModelRoute}
              temperature={temperature}
              setTemperature={setTemperature}
              maxTokens={maxTokens}
              setMaxTokens={setMaxTokens}
              stream={stream}
              setStream={setStream}
              prompt={prompt}
              setPrompt={setPrompt}
              loading={runner.loading}
              isStreaming={runner.isStreaming}
              showUndo={runner.showUndo}
              canClear={canClear}
              onRun={onRun}
              onAbort={runner.abort}
              onClear={runner.clear}
              onUndo={runner.undo}
            >
              <StatusPills
                coldStart={runner.coldStart}
                coldStartRemaining={runner.coldStartRemaining}
                err={runner.err}
                errCode={runner.errCode}
                errStatus={runner.errStatus}
                retryAfter={runner.retryAfter}
                retryCountdown={runner.retryCountdown}
                deployment={deployment}
                onRun={onRun}
              />
            </ConfigCard>

            <OutputTerminal
              deployment={deployment}
              modelRoute={modelRoute}
              loading={runner.loading}
              isStreaming={runner.isStreaming}
              ttfbMs={runner.ttfbMs}
              totalMs={runner.totalMs}
              output={runner.output}
              rawEvents={runner.rawEvents}
              autoFollow={follow.autoFollow}
              outputRef={follow.outputRef}
              eventsRef={follow.eventsRef}
              onOutputScroll={follow.handleOutputScroll}
              onJumpToBottom={follow.jumpToBottom}
              coldStart={runner.coldStart}
              coldStartRemaining={runner.coldStartRemaining}
              errStatus={runner.errStatus}
              errCode={runner.errCode}
              retryAfter={runner.retryAfter}
              retryCountdown={runner.retryCountdown}
              onRun={onRun}
              onAbort={runner.abort}
            />
          </>
        ) : null}
      </div>
    </BlueprintShell>
  )
}

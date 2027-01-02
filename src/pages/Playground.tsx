import { useEffect, useRef, useState } from 'react'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { useOrgQuery } from '@/lib/queries'
import { formatApiError } from '@/lib/api'
import { classifyCode } from '@/lib/error-taxonomy'
import { deploymentsKeys, fetchDeployments } from '@/lib/resources/deployments'
import { apiKeysKeys, fetchApiKeys } from '@/lib/resources/apiKeys'
import { Link, useSearchParams } from 'react-router-dom'
import { handleTablistKeyDown } from '@/lib/tablist'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label, Select, Textarea } from '@/components/ui/input'
import { PageHeader } from '@/components/PageHeader'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { STREAMABLE_STATES } from '@/lib/states'
import { useOpenOn } from '@/lib/use-open-on'
import { useTranslation } from 'react-i18next'
import { useApiKeyField } from '@/pages/playground/useApiKeyField'
import { useAutoFollow } from '@/pages/playground/useAutoFollow'
import { useInferenceRunner, type ChatMessage, type InferenceRunParams } from '@/pages/playground/useInferenceRunner'
import { ConfigCard } from '@/pages/playground/ConfigCard'
import { StatusPills } from '@/pages/playground/StatusPills'
import { OutputTerminal } from '@/pages/playground/OutputTerminal'
import { CodeSnippetCard } from '@/pages/playground/CodeSnippetCard'
import { KeysTab } from '@/pages/playground/KeysTab'
import { buildPlaygroundJsonl } from '@/pages/playground/exportJsonl'
import type { ModelRoute } from '@/pages/playground/shared'
import { Columns2, MessageSquare, Code2, Trash2, Download } from 'lucide-react'

export function Playground() {
  const activeOrgId = useOrg((s) => s.activeOrgId)
  return <PlaygroundInner key={activeOrgId ?? ''} />
}

function PlaygroundInner() {
  const { t } = useTranslation()
  const { activeOrgId, orgs } = useOrg()
  const orgGuard = useOrgGuard({ titleKey: 'common.noOrgTitle', descKey: 'common.noOrgDesc' })
  const initialDep = typeof window !== 'undefined' ? (new URLSearchParams(window.location.search).get('deployment') ?? '') : ''
  const [deployment, setDeployment] = useState(initialDep)
  const [compareMode, setCompareMode] = useState(false)
  const [deploymentB, setDeploymentB] = useState('')
  const [modelRoute, setModelRoute] = useState<ModelRoute>('chat')
  const [systemPrompt, setSystemPrompt] = useState('')
  const defaultPrompt = t('playground.defaultPrompt')
  const [prompt, setPrompt] = useState(defaultPrompt)
  const [prevDefaultPrompt, setPrevDefaultPrompt] = useState(defaultPrompt)
  if (defaultPrompt !== prevDefaultPrompt) {
    setPrevDefaultPrompt(defaultPrompt)
    if (prompt === prevDefaultPrompt) setPrompt(defaultPrompt)
  }
  const [stream, setStream] = useState(true)
  const [temperature, setTemperature] = useState(0.7)
  const [maxTokens, setMaxTokens] = useState(256)
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([])
  const [rightView, setRightView] = useState<'output' | 'code'>('output')
  const [searchParams, setSearchParams] = useSearchParams()
  const VALID_TABS = ['experience', 'keys'] as const
  const rawTab = searchParams.get('tab')
  const activeTab = (VALID_TABS as readonly string[]).includes(rawTab ?? '') ? (rawTab as typeof VALID_TABS[number]) : 'experience'
  const setActiveTab = (tab: string) => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', tab)
    setSearchParams(next, { replace: true })
    if (tab === 'experience') keyField.syncFromStorage()
  }
  const tabRefs = useRef<Partial<Record<(typeof VALID_TABS)[number], HTMLButtonElement | null>>>({})
  const onTablistKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    handleTablistKeyDown(e, VALID_TABS, activeTab, setActiveTab, tabRefs)
  }
  const deploymentRef = useRef<HTMLSelectElement>(null)
  const deploymentBRef = useRef<HTMLSelectElement>(null)
  const keyField = useApiKeyField(activeOrgId)
  const resetFollowRef = useRef<() => void>(() => {})
  const runner = useInferenceRunner({
    deploymentRef,
    apiKeyRef: keyField.apiKeyRef,
    restoreDemoKey: keyField.restoreDemoKey,
    resetFollow: () => resetFollowRef.current(),
  })
  const follow = useAutoFollow(runner.output, runner.isStreaming)
  useEffect(() => {
    resetFollowRef.current = follow.reset
  }, [follow.reset])

  const resetFollowBRef = useRef<() => void>(() => {})
  const runnerB = useInferenceRunner({
    deploymentRef: deploymentBRef,
    apiKeyRef: keyField.apiKeyRef,
    restoreDemoKey: keyField.restoreDemoKey,
    resetFollow: () => resetFollowBRef.current(),
  })
  const followB = useAutoFollow(runnerB.output, runnerB.isStreaming)
  useEffect(() => {
    resetFollowBRef.current = followB.reset
  }, [followB.reset])

  const deps = useOrgQuery(deploymentsKeys.list, (orgId) => fetchDeployments(orgId))
  const keysQ = useOrgQuery(
    apiKeysKeys.list,
    (orgId) => fetchApiKeys(orgId),
    { enabled: activeTab === 'keys' },
  )

  const allDeployments = deps.data?.deployments ?? []
  const streamableDeployments = allDeployments.filter((d) => STREAMABLE_STATES.has(d.state))
  const firstReadyDeployment = allDeployments.find((d) => d.state === 'ready')
  const currentService = allDeployments.find(d => d.name === deployment)
  const [autoSelectDone, setAutoSelectDone] = useState(false)
  useOpenOn(!initialDep && !deployment && !!firstReadyDeployment && !autoSelectDone, () => {
    if (!firstReadyDeployment) return
    setAutoSelectDone(true)
    setDeployment(firstReadyDeployment.name)
  })
  const latestAssistantReply = [...chatHistory].reverse().find((m) => m.role === 'assistant')?.content
  const outputDuplicatesChatHistory =
    modelRoute === 'chat' && !compareMode && runner.output.length > 0 && latestAssistantReply === runner.output && !runner.isStreaming && !runner.loading
  const streamableNames = new Set(streamableDeployments.map((d) => d.name))
  const isDeploymentInvalid = deployment.trim().length > 0 && streamableDeployments.length > 0 && !streamableNames.has(deployment.trim())
  const canClear = runner.output.length > 0 || runner.rawEvents.length > 0 || runner.err !== null || runner.coldStart !== null || chatHistory.length > 0
  const canExportJsonl = chatHistory.length >= 2 || (prompt.trim().length > 0 && runner.output.trim().length > 0)

  const errHint = runner.errCode ? classifyCode(runner.errCode) : null
  const isModelMissing = errHint?.action === 'focus-model-field'
  const isAuthMissing = errHint?.action === 'focus-api-key'
  const isOrgMissing = errHint?.action === 'select-org'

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

  const onRun = () => {
    if (compareMode && !deploymentB.trim()) return
    const nextUserMsg: ChatMessage = { role: 'user', content: prompt }
    const messagesForRun = modelRoute === 'chat' && !compareMode ? [...chatHistory, nextUserMsg] : undefined
    const runParams: InferenceRunParams = {
      deployment,
      apiKey: keyField.apiKey,
      modelRoute,
      prompt,
      stream,
      temperature,
      maxTokens,
      systemPrompt,
      messages: messagesForRun,
      onComplete: (reply) => {
        if (modelRoute === 'chat' && !compareMode) {
          setChatHistory((prev) => [...prev, nextUserMsg, { role: 'assistant', content: reply }])
        }
      },
    }
    if (modelRoute === 'chat' && !compareMode) setPrompt('')
    void runner.run(runParams)
    if (compareMode && deploymentB.trim()) {
      void runnerB.run({
        ...runParams,
        deployment: deploymentB,
        messages: undefined,
        onComplete: undefined,
      })
    }
  }

  const onExportJsonl = () => {
    const jsonl = buildPlaygroundJsonl({ chatHistory, prompt, output: runner.output, systemPrompt })
    if (!jsonl) return
    const blob = new Blob([jsonl + '\n'], { type: 'application/x-ndjson;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `playground-eval-sample.jsonl`
    a.click()
    URL.revokeObjectURL(url)
  }

  const onAbortAll = () => {
    runner.abort()
    if (compareMode) runnerB.abort()
  }

  const onClearAll = () => {
    runner.clear()
    if (compareMode) runnerB.clear()
    setChatHistory([])
  }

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

      {activeTab === 'experience' && currentService && <div className="flex flex-wrap items-center gap-5 bg-enterprise-surface px-4 py-3 text-sm">
        <Link to={`/deployments/${currentService.id}`} className="mr-auto font-semibold text-enterprise-indigo">{currentService.name} ↗</Link>
        <button type="button" onClick={() => setRightView('code')} className="text-enterprise-indigo">{t('studio.sdk')}</button>
        <button type="button" onClick={() => setActiveTab('keys')}>{t('studio.keys')}</button>
      </div>}
      <div
        className="flex flex-wrap items-center gap-2 border-b border-enterprise-border bg-enterprise-bg px-4 py-2"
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
          className={`inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${activeTab === 'experience' ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-text'}`}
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
          className={`inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${activeTab === 'keys' ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-text'}`}
        >
          {t('playground.tabs.keys', { defaultValue: '密钥' })}
        </button>

        {activeTab === 'experience' ? (
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            {canExportJsonl ? (
              <button
                type="button"
                onClick={onExportJsonl}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium text-enterprise-text transition-colors hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('consoleUx.playground.exportJsonl')}</span>
              </button>
            ) : null}
            <button
              type="button"
              aria-pressed={compareMode}
              onClick={() => setCompareMode((v) => !v)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${compareMode ? 'border-enterprise-indigo bg-enterprise-indigo/10 text-enterprise-indigo' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:text-enterprise-text'}`}
            >
              <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('consoleUx.playground.compareToggle')}</span>
            </button>
            <button
              type="button"
              aria-pressed={rightView === 'output'}
              onClick={() => setRightView('output')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${rightView === 'output' ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:text-enterprise-text'}`}
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('consoleUx.playground.viewOutput')}</span>
            </button>
            <button
              type="button"
              aria-pressed={rightView === 'code'}
              onClick={() => setRightView('code')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${rightView === 'code' ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:text-enterprise-text'}`}
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('consoleUx.playground.viewCode')}</span>
            </button>
          </div>
        ) : null}
      </div>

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
        className="p-4 md:p-6"
      >
        {activeTab === 'experience' ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:items-start">
            <div className="space-y-4">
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
                orgName={orgs.find((o) => o.id === activeOrgId)?.name ?? null}
                compareTargetMissing={compareMode && !deploymentB.trim()}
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
                onAbort={onAbortAll}
                onClear={onClearAll}
                onUndo={runner.undo}
              >
                <div className="space-y-1.5 border-t border-enterprise-border pt-3">
                  <Label htmlFor="pg-system-prompt" className="text-xs text-enterprise-muted">
                    {t('consoleUx.playground.systemPromptLabel')}
                  </Label>
                  <Textarea
                    id="pg-system-prompt"
                    value={systemPrompt}
                    onChange={(e) => setSystemPrompt(e.target.value)}
                    rows={2}
                    placeholder={t('consoleUx.playground.systemPromptPlaceholder')}
                    className="border-enterprise-border bg-enterprise-bg text-xs focus-visible:border-enterprise-indigo"
                  />
                </div>
                {compareMode ? (
                  <div className="space-y-1.5 border-t border-enterprise-border pt-3">
                    <Label htmlFor="pg-deployment-b" className="text-xs text-enterprise-muted">
                      {t('consoleUx.playground.compareTargetLabel')}
                    </Label>
                    <Select
                      ref={deploymentBRef}
                      id="pg-deployment-b"
                      value={deploymentB}
                      onChange={(e) => setDeploymentB(e.target.value)}
                      className="font-mono text-xs"
                    >
                      <option value="">{t('consoleUx.playground.compareTargetPlaceholder')}</option>
                      {streamableDeployments.map((d) => (
                        <option key={d.id} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                ) : null}
                <StatusPills
                  coldStart={runner.coldStart}
                  coldStartRemaining={runner.coldStartRemaining}
                  err={runner.err}
                  errKind={runner.errKind}
                  retryAfter={runner.retryAfter}
                  retryCountdown={runner.retryCountdown}
                  deployment={deployment}
                  onRun={onRun}
                />
              </ConfigCard>
            </div>

            <div className="min-w-0 space-y-4">
              {rightView === 'code' ? (
                <CodeSnippetCard
                  deployment={deployment}
                  modelRoute={modelRoute}
                  systemPrompt={systemPrompt}
                  prompt={prompt}
                  temperature={temperature}
                  maxTokens={maxTokens}
                  stream={stream}
                />
              ) : (
                <>
                  {compareMode && (runner.totalMs !== null || runnerB.totalMs !== null) ? (
                    <div className="border border-enterprise-border bg-enterprise-surface px-4 py-2 font-mono text-xs tabular-nums text-enterprise-muted">
                      {t('consoleUx.playground.latencyDelta', {
                        ttfbA: runner.ttfbMs ?? '—',
                        totalA: runner.totalMs ?? '—',
                        ttfbB: runnerB.ttfbMs ?? '—',
                        totalB: runnerB.totalMs ?? '—',
                      })}
                    </div>
                  ) : null}
                  {chatHistory.length > 0 && !compareMode ? (
                    <div className="border border-enterprise-border bg-enterprise-surface">
                      <div className="flex items-center justify-between border-b border-enterprise-border px-4 py-2">
                        <span className="font-mono text-xs text-enterprise-muted">
                          {t('consoleUx.playground.chatTurns', { count: Math.floor(chatHistory.length / 2) })}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setChatHistory([])}
                          className="h-7 gap-1 px-2 text-xs text-enterprise-muted hover:text-enterprise-text"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          {t('consoleUx.playground.resetChat')}
                        </Button>
                      </div>
                      <div className="max-h-[260px] divide-y divide-enterprise-border overflow-y-auto">
                        {chatHistory.map((m, idx) => (
                          <div key={idx} className="px-4 py-2.5 text-xs">
                            <span className="font-mono text-eyebrow uppercase text-enterprise-subtle">{m.role}</span>
                            <p className="mt-1 whitespace-pre-wrap break-words leading-5 text-enterprise-text">{m.content}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className={compareMode ? 'grid gap-4 xl:grid-cols-2' : 'space-y-4'}>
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
                      errKind={runner.errKind}
                      retryAfter={runner.retryAfter}
                      retryCountdown={runner.retryCountdown}
                      onRun={onRun}
                      onAbort={runner.abort}
                      outputHidden={outputDuplicatesChatHistory}
                    />
                    {compareMode ? (
                      <OutputTerminal
                        deployment={deploymentB}
                        modelRoute={modelRoute}
                        loading={runnerB.loading}
                        isStreaming={runnerB.isStreaming}
                        ttfbMs={runnerB.ttfbMs}
                        totalMs={runnerB.totalMs}
                        output={runnerB.output}
                        rawEvents={runnerB.rawEvents}
                        autoFollow={followB.autoFollow}
                        outputRef={followB.outputRef}
                        eventsRef={followB.eventsRef}
                        onOutputScroll={followB.handleOutputScroll}
                        onJumpToBottom={followB.jumpToBottom}
                        coldStart={runnerB.coldStart}
                        coldStartRemaining={runnerB.coldStartRemaining}
                        errKind={runnerB.errKind}
                        retryAfter={runnerB.retryAfter}
                        retryCountdown={runnerB.retryCountdown}
                        onRun={onRun}
                        onAbort={runnerB.abort}
                      />
                    ) : null}
                  </div>
                </>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </BlueprintShell>
  )
}

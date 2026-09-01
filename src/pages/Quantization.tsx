import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge, stateBadge } from '@/components/ui/badge'
import { JsonViewer } from '@/components/JsonViewer'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { BlueprintShell, BlueprintGrid, BlueprintGridCell, PricingRow } from '@/components/blueprint'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState } from '@/components/ui/empty-state'
import { motionSafeScrollBehavior } from '@/lib/motion'
import type { QuantizationOption, ModelVersion, Model } from '@/types/api'
import { useTranslation } from 'react-i18next'

type OptionsResponse = { options: QuantizationOption[] }
export function Quantization() {
  const { t } = useTranslation()
  const { activeOrgId } = useOrg()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [modelId, setModelId] = useState(() => searchParams.get('modelId') ?? '')
  const [versionId, setVersionId] = useState(() => searchParams.get('versionId') ?? '')
  const [preMethod, setPreMethod] = useState<'awq' | 'gptq' | 'gguf'>('awq')
  const [bits, setBits] = useState<4 | 8>(4)
  const [selectMethod, setSelectMethod] = useState<'bitsandbytes_4bit' | 'fp8'>('bitsandbytes_4bit')
  const [result, setResult] = useState<unknown>(null)
  const [derived, setDerived] = useState<ModelVersion | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const resultRef = useRef<HTMLDivElement>(null)
  const modelsQ = useQuery({
    queryKey: ['models', activeOrgId],
    queryFn: () => apiFetch<Model[]>('/models', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })
  const versionsQ = useQuery({
    queryKey: ['model-versions', modelId, activeOrgId],
    queryFn: () => apiFetch<ModelVersion[]>(`/models/${modelId}/versions`, { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId && !!modelId,
  })
  const opts = useQuery({
    queryKey: ['quant-options', versionId, activeOrgId],
    queryFn: () => apiFetch<OptionsResponse>(`/quantization/options/${versionId}`, { orgId: activeOrgId ?? undefined }),
    enabled: !!versionId && !!activeOrgId,
  })
  const pre = useMutation({
    mutationFn: () => apiFetch<unknown>('/quantization/pre-quantize', { method: 'POST', body: JSON.stringify({ orgId: activeOrgId, versionId, method: preMethod, bits }) }),
    onSuccess: (data) => {
      const peeled = data as Record<string, unknown>
      const candidate = (peeled?.version as ModelVersion | undefined) ?? (peeled?.id ? (peeled as unknown as ModelVersion) : null)
      const derivedVal = candidate && typeof candidate === 'object' && 'id' in (candidate as object) ? (candidate as ModelVersion) : null
      setErr(null)
      setResult(data)
      setDerived(derivedVal)
      setConfirmOpen(false)
      toast({ variant: 'success', title: t('quantization.toast.preQuantizeStarted'), description: derivedVal?.id ? t('quantization.toast.derivedBaking', { id: derivedVal.id.slice(0, 8) }) : t('quantization.toast.preQuantizeDesc', { method: preMethod, bits }) })
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : t('common.failed')
      setResult(null); setDerived(null); setErr(msg)
      toast({ variant: 'error', title: t('quantization.toast.preQuantizeFailed'), description: msg })
    },
  })
  const sel = useMutation({
    mutationFn: () => apiFetch<unknown>('/quantization/select', { method: 'POST', body: JSON.stringify({ orgId: activeOrgId, versionId, method: selectMethod }) }),
    onSuccess: (data) => {
      const peeled = data as Record<string, unknown>
      const candidate = (peeled?.version as ModelVersion | undefined) ?? (peeled?.id ? (peeled as unknown as ModelVersion) : null)
      const derivedVal = candidate && typeof candidate === 'object' && 'id' in (candidate as object) ? (candidate as ModelVersion) : null
      setErr(null); setResult(data); setDerived(derivedVal)
      toast({ variant: 'success', title: t('quantization.toast.realtimeApplied'), description: t(`quantization.${selectMethod}`, { defaultValue: selectMethod }) })
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : t('common.failed')
      setResult(null); setDerived(null); setErr(msg)
      toast({ variant: 'error', title: t('quantization.toast.selectFailed'), description: msg })
    },
  })
  const pending = pre.isPending || sel.isPending
  useEffect(() => {
    const next = new URLSearchParams()
    if (modelId) next.set('modelId', modelId)
    if (versionId) next.set('versionId', versionId)
    const curr = searchParams.toString(), nxt = next.toString()
    if (curr !== nxt) setSearchParams(next, { replace: true })
  }, [modelId, versionId]) // eslint-disable-line react-hooks/exhaustive-deps
  const versions = (versionsQ.data as unknown as ModelVersion[] | undefined) ?? []
  const models = (modelsQ.data as unknown as Model[] | undefined) ?? []
  const availableVersions = versions.filter((v) => v.lifecycleState === 'available')
  const prevModelRef = useRef(modelId)
  useEffect(() => {
    if (prevModelRef.current !== modelId) {
      prevModelRef.current = modelId
      if (versionId && versions.length > 0 && !versions.some((v) => v.id === versionId)) setVersionId('')
      setDerived(null); setResult(null); setErr(null); setConfirmOpen(false)
    }
  }, [modelId, versionId, versions])
  const prevVerRef = useRef(versionId)
  useEffect(() => {
    if (prevVerRef.current !== versionId) { prevVerRef.current = versionId; setDerived(null); setResult(null); setErr(null); setConfirmOpen(false) }
  }, [versionId])
  useEffect(() => {
    if (!pending) { setStartedAt(null); setElapsed(0); return }
    if (startedAt === null) setStartedAt(Date.now())
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - (startedAt ?? Date.now())) / 1000)), 1000)
    return () => window.clearInterval(id)
  }, [pending, startedAt])
  useEffect(() => { if (derived || result) { resultRef.current?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'start' }); resultRef.current?.focus() } }, [derived, result])
  const handleCopyOrg = async () => {
    if (!activeOrgId) return
    try { await navigator.clipboard.writeText(activeOrgId); setCopied(true); window.setTimeout(() => setCopied(false), 1500) } catch { setCopied(false) }
  }
  if (!activeOrgId)
    return (
      <BlueprintShell>
        <div className="border-b border-[#222225] bg-[#111113] px-4 py-4">
          <PageHeader titleKey="quantization.title" descriptionKey="quantization.headerDesc" />
        </div>
        <div className="border border-dashed border-[#222225] bg-[#000] p-8 text-center">
          <p className="font-mono text-sm font-medium text-[#FAFAFA]">{t('quantization.noOrgTitle')}</p>
          <p className="mt-1 font-mono text-xs leading-5 text-[#A1A1AA]">{t('quantization.noOrgDesc')}</p>
          <a href="/" className="mt-4 inline-flex min-h-9 items-center rounded-full border border-[#222225] bg-[#111113] px-4 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">{t('quantization.selectOrg')}</a>
        </div>
      </BlueprintShell>
    )
  const options = opts.data?.options ?? []
  const preOptions = options.filter((o) => ['awq', 'gptq', 'gguf'].includes(o.method))
  const rtOptions = options.filter((o) => ['bitsandbytes_4bit', 'fp8'].includes(o.method))
  const baseline = options.length ? Math.max(...options.map((o) => o.estimatedVramMb)) : null
  const selectedPre = preOptions.find((o) => o.method === preMethod && o.bits === bits) ?? null
  const selectedRt = rtOptions.find((o) => o.method === selectMethod) ?? null
  const statusText = [opts.isFetching ? t('quantization.status.fetching') : opts.isSuccess ? t('quantization.status.loaded', { count: options.length }) : '', opts.isError ? t('quantization.status.failedFetch') : '', pre.isPending ? t('quantization.status.baking', { time: elapsed }) : '', sel.isPending ? t('quantization.status.selecting', { time: elapsed }) : '', err ? t('quantization.status.error', { msg: err }) : '', derived ? t('quantization.status.derived', { id: derived.id, state: derived.lifecycleState ? t(`quantization.state.${derived.lifecycleState}`, { defaultValue: derived.lifecycleState }) : '' }) : result ? t('quantization.status.resultReady') : ''].filter(Boolean).join(' · ')
  const shortOrg = activeOrgId ? `${activeOrgId.slice(0, 8)}…` : '—'
  const handleFetch = () => { if (!versionId.trim() || !activeOrgId) return; setErr(null); void opts.refetch() }
  const handlePreClick = () => { if (!versionId.trim()) return; setConfirmOpen(true) }
  const handleDismiss = () => { setResult(null); setDerived(null); setErr(null); setConfirmOpen(false) }
  const isFetching = opts.isFetching
  return (
    <BlueprintShell>
      <div className="space-y-0">
        <div aria-live="polite" aria-atomic="true" className="sr-only">{statusText}</div>
        <div className="border-b border-[#222225] bg-[#111113] px-4 py-4">
          <PageHeader
            titleKey="quantization.title"
            
            descriptionKey="quantization.headerDesc"
            actions={
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#222225] bg-[#111113] px-2.5 py-1 font-mono text-xs tabular-nums text-[#A1A1AA]">
                <span
                  aria-hidden="true"
                  className={`inline-block h-2 w-2 shrink-0 rounded-full motion-reduce:animate-none ${isFetching || pending ? 'bg-[#6366F1] motion-safe:animate-pulse' : 'bg-[#222225]'}`}
                />
                <span className="min-w-[3ch] text-center">{pending ? t('quantization.baking') : isFetching ? t('quantization.live') : t('quantization.idle')}</span>
              </span>
            }
          />
          <span className="sr-only" aria-live="polite">{pending ? t('quantization.bakingWithTime', { time: elapsed }) : isFetching ? t('quantization.fetchingOptions') : t('quantization.idle')}</span>
        </div>

        <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
          <BlueprintGridCell className="bg-[#111113] p-4">
            <div className="space-y-1">
              <h2 className="font-mono text-sm font-bold leading-none tracking-tight text-[#FAFAFA]">{t('quantization.optionsTitle')}</h2>
              <p className="text-xs leading-4 text-[#A1A1AA]">{t('quantization.optionsDesc')}</p>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-[#111113] p-4">
            <div className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <div className={modelId ? 'space-y-1.5' : 'space-y-1.5 md:col-span-2'}>
                  <Label htmlFor="quant-modelId">{t('quantization.modelIdLabel')}</Label>
                  <div className="flex gap-2">
                    <Input
                      id="quant-modelId"
                      value={modelId}
                      onChange={(e) => {
                        setModelId(e.target.value)
                        setVersionId('')
                      }}
                      placeholder={t('quantization.selectModelHint')}
                      className="flex-1 font-mono text-xs focus-visible:ring-[#6366F1]"
                      aria-label={t('quantization.aria.modelId')}
                    />
                    <Select
                      id="quant-model-select"
                      value={modelId}
                      onChange={(e) => {
                        setModelId(e.target.value)
                        setVersionId('')
                      }}
                      className="w-32 shrink-0 font-mono text-xs focus-visible:ring-[#6366F1]"
                      aria-label={t('quantization.aria.pickModel')}
                      aria-busy={modelsQ.isLoading}
                    >
                      <option value="">{modelsQ.isLoading ? t('common.loading') : t('quantization.selectModel', { defaultValue: '— select model —' })}</option>
                      {models.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} · {m.id.slice(0, 8)}
                        </option>
                      ))}
                    </Select>
                  </div>
                  {modelsQ.isLoading && <div className="flex h-9 items-center gap-2 rounded-none border border-transparent bg-[#0a0a0a] px-3" aria-busy="true"><div className="h-3 w-3 animate-pulse rounded-full bg-[#222225] motion-reduce:animate-none" /><span className="font-mono text-xs text-[#A1A1AA]">{t('quantization.loadingModels')}</span></div>}
                  {!modelId && <p className="font-mono text-xs text-[#A1A1AA]">{t('quantization.form.preferredModel')}</p>}
                </div>
                {modelId ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="quant-versionId">{t('quantization.versionIdLabel')}</Label>
                    <div className="flex gap-2">
                      <Input id="quant-versionId" value={versionId} onChange={(e) => setVersionId(e.target.value)} placeholder={t('quantization.versionPlaceholder')} className="flex-1 font-mono text-xs focus-visible:ring-[#6366F1]" />
                      <Select
                        id="quant-version-select"
                        value={versionId}
                        onChange={(e) => setVersionId(e.target.value)}
                        className="w-36 shrink-0 font-mono text-xs focus-visible:ring-[#6366F1] disabled:cursor-not-allowed disabled:opacity-40"
                        disabled={versionsQ.isLoading || availableVersions.length === 0}
                        aria-label={t('quantization.aria.pickVersion')}
                        aria-busy={versionsQ.isLoading}
                      >
                        <option value="">{versionsQ.isLoading ? t('common.loading') : availableVersions.length === 0 ? t('quantization.noModel') : t('quantization.available')}</option>
                        {availableVersions.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.id.slice(0, 8)} · {t(`quantization.state.${v.lifecycleState}`, { defaultValue: v.lifecycleState })}
                          </option>
                        ))}
                      </Select>
                      <Button variant="outline" onClick={handleFetch} disabled={!versionId.trim() || opts.isFetching} className="shrink-0 rounded-full focus-visible:ring-[#6366F1]">{opts.isFetching ? t('quantization.loading') : t('quantization.fetch')}</Button>
                    </div>
                    {versionsQ.isLoading && <div className="flex h-9 items-center gap-2 rounded-none border border-transparent bg-[#0a0a0a] px-3" aria-busy="true"><div className="h-3 w-3 animate-pulse rounded-full bg-[#222225] motion-reduce:animate-none" /><span className="font-mono text-xs text-[#A1A1AA]">{t('quantization.loadingVersions')}</span></div>}
                    {!versionsQ.isLoading && availableVersions.length === 0 && (
                      <EmptyState illustration="models" title={t('quantization.noVersion')} description={t('quantization.noModel')} action={<Link to={`/models?orgId=${activeOrgId ?? ''}`} className="inline-flex h-8 items-center justify-center rounded-full border border-[#222225] bg-[#000] px-4 font-mono text-xs font-medium tracking-tight text-[#FAFAFA] hover:bg-[#111113] hover:border-[#3f3f46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]">{t('quantization.selectModel')}</Link>} />
                    )}
                  </div>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2 break-all font-mono text-xs text-[#A1A1AA]">
                <span title={activeOrgId} className="inline-flex items-center gap-1">{t('quantization.orgId')} <span className="text-[#FAFAFA] tabular-nums">{shortOrg}</span><button type="button" onClick={handleCopyOrg} className="rounded-full border border-[#222225] bg-[#111113] px-1.5 py-0.5 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none" title={activeOrgId}>{copied ? t('common.copied') : t('common.copy')}</button></span>
                <span className="hidden sm:inline" aria-hidden="true">·</span><span><code className="rounded-none bg-[#0a0a0a] px-1 py-0.5 font-mono text-xs">/quantization/options/{'{'}versionId{'}'}</code></span>
              </div>
              {versionId && modelId && <p className="break-all font-mono text-xs leading-5 text-[#A1A1AA]">{t('quantization.provenance', { modelId: modelId.slice(0, 8) + '…' })}</p>}
              {opts.isError && (
                <div className="border border-dashed border-[#222225] bg-[#000] p-4 text-center">
                  <p className="font-mono text-sm font-medium text-[#FAFAFA]">{t('quantization.failedFetchTitle')}</p>
                  <p className="mt-1 font-mono text-xs break-all leading-5 text-[#A1A1AA]">{opts.error instanceof ApiError ? `${opts.error.code}: ${opts.error.message}` : opts.error instanceof Error ? opts.error.message : 'Failed to fetch options'}</p>
                  <button type="button" onClick={handleFetch} className="mt-3 inline-flex min-h-8 items-center rounded-full border border-[#222225] bg-[#111113] px-4 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">{t('common.retry')}</button>
                </div>
              )}
              {opts.isFetching && !opts.data ? (
                <BlueprintGrid cols={2} className="gap-px bg-[#222225]">
                  <BlueprintGridCell className="bg-[#111113] p-4"><div className="h-24 animate-pulse rounded-full bg-[#222225] motion-reduce:animate-none" /></BlueprintGridCell>
                  <BlueprintGridCell className="bg-[#111113] p-4"><div className="h-24 animate-pulse rounded-full bg-[#222225] motion-reduce:animate-none" /></BlueprintGridCell>
                </BlueprintGrid>
              ) : opts.data ? (
                <div className="space-y-3">
                  {baseline !== null && options.length > 0 && (
                    <div className="rounded-none border border-transparent bg-[#0a0a0a] p-3 font-mono text-xs leading-5 text-[#A1A1AA]">
                      <span className="text-[#FAFAFA] tabular-nums">{t('quantization.source', { size: baseline })}</span>
                      {preOptions.slice(0, 2).map((o) => { const s = baseline - o.estimatedVramMb, pct = Math.round((s / baseline) * 100); return <span key={`cmp-${o.method}-${o.bits}`} className="ml-2"><span aria-hidden="true">→</span> {o.method} {o.bits}b {o.estimatedVramMb} MB (−{pct}%)</span> })}
                      {rtOptions.slice(0, 1).map((o) => { const s = baseline - o.estimatedVramMb, pct = Math.round((s / baseline) * 100); return <span key={`cmp-rt-${o.method}`} className="ml-2"><span aria-hidden="true">·</span> {o.method} {o.estimatedVramMb} MB (−{pct}%)</span> })}
                    </div>
                  )}
                  {opts.isFetching && <div className="flex items-center gap-2 font-mono text-xs text-[#A1A1AA]" aria-busy="true"><span className="h-3 w-3 animate-pulse rounded-full bg-[#222225] motion-reduce:animate-none" />{t('quantization.fetching')}</div>}
                  {options.length > 0 ? (
                    <BlueprintGrid cols={2} className="gap-px bg-[#222225]">
                      <BlueprintGridCell className="bg-[#111113] p-0">
                        <div className="px-3 py-2 text-xs font-medium tracking-wide text-[#FAFAFA]">{t('quantization.preQuantizeTitle')} <span className="font-mono text-xs text-[#A1A1AA]">{t('quantization.preQuantizeMono')}</span></div>
                        <div className="gap-px bg-[#222225] grid">
                          {preOptions.length ? preOptions.map((o) => {
                            const pct = baseline ? Math.round(((baseline - o.estimatedVramMb) / baseline) * 100) : 0
                            return <PricingRow key={`${o.method}-${o.bits}`} title={o.method} description={`${o.bits}b · ${o.estimatedVramMb} MB est. VRAM ${baseline !== null && baseline !== o.estimatedVramMb ? `· −${pct}% vs source` : ''}`} badge={`${o.bits}b`} price={`${o.estimatedVramMb} MB`} period={`−${pct}%`} />
                          }) : <div className="border border-transparent bg-[#0a0a0a] p-3 text-xs text-[#A1A1AA]">{t('quantization.noOptionsDesc')}</div>}
                        </div>
                      </BlueprintGridCell>
                      <BlueprintGridCell className="bg-[#111113] p-0">
                        <div className="px-3 py-2 text-xs font-medium tracking-wide text-[#FAFAFA]">{t('quantization.realtimeTitle')} <span className="font-mono text-xs text-[#A1A1AA]">{t('quantization.realtimeMono')}</span></div>
                        <div className="gap-px bg-[#222225] grid">
                          {rtOptions.length ? rtOptions.map((o) => {
                            const pct = baseline ? Math.round(((baseline - o.estimatedVramMb) / baseline) * 100) : 0
                            return <PricingRow key={`${o.method}-${o.bits}`} title={o.method} description={`${o.bits}b · ${o.estimatedVramMb} MB est. VRAM ${baseline !== null && baseline !== o.estimatedVramMb ? `· −${pct}%` : ''}`} badge={`${o.bits}b`} price={`${o.estimatedVramMb} MB`} period={`−${pct}%`} />
                          }) : <div className="border border-transparent bg-[#0a0a0a] p-3 text-xs text-[#A1A1AA]">{t('quantization.noOptionsDesc')}</div>}
                        </div>
                      </BlueprintGridCell>
                    </BlueprintGrid>
                  ) : (
                    <div className="border border-dashed border-[#222225] bg-[#000] p-4 text-center">
                      <p className="font-mono text-sm font-medium text-[#FAFAFA]">{t('quantization.noOptionsTitle')}</p>
                      <p className="mt-1 font-mono text-xs leading-5 text-[#A1A1AA]">{t('quantization.noOptionsDesc')}</p>
                      <button type="button" onClick={handleFetch} className="mt-3 inline-flex min-h-8 items-center rounded-full border border-[#222225] bg-[#111113] px-4 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">{t('quantization.tryAnotherVersion')}</button>
                    </div>
                  )}
                  <JsonViewer data={opts.data} title={t('common.rawJsonWithCount', { count: options.length })} defaultCollapsed variant="reference" />
                </div>
              ) : (
                <EmptyState
                  illustration="models"
                  title={t('quantization.waitVersion')}
                  description={t('quantization.waitVersionDesc')}
                  action={
                    <Link to={`/models?orgId=${activeOrgId ?? ''}`} className="inline-flex h-9 items-center justify-center rounded-full bg-[#6366F1] px-5 py-2 font-mono text-xs font-medium tracking-tight text-white hover:bg-[#6366F1]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]">{t('quantization.selectModel')}</Link>
                  }
                />
              )}
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>

        <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
          <BlueprintGridCell className="bg-[#111113] p-4">
            <div className="space-y-1">
              <h2 className="font-mono text-sm font-bold leading-none tracking-tight text-[#FAFAFA]">{t('quantization.quantizeTitle')}</h2>
              <p className="text-xs leading-4 text-[#A1A1AA]">{t('quantization.quantizeDesc')}</p>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-[#111113] p-0">
            <div className={`grid gap-px bg-[#222225] md:grid-cols-2 ${pending ? 'opacity-50' : ''}`}>
              <div className="border border-transparent bg-[#0a0a0a] p-4 space-y-3">
                <div><h3 className="font-mono text-sm font-bold leading-none tracking-tight text-[#FAFAFA]">{t('quantization.preQuantizeHeading')}</h3><p className="mt-1 text-xs leading-4 text-[#A1A1AA]">{t('quantization.preQuantizeHeadingDesc')}</p></div>
                <div className="grid gap-3 grid-cols-2">
                  <div className="space-y-1"><Label htmlFor="quant-pre-method">{t('quantization.method')}</Label><Select id="quant-pre-method" value={preMethod} onChange={(e) => setPreMethod(e.target.value as never)} disabled={pending} className="font-mono text-xs focus-visible:ring-[#6366F1]"><option value="awq">{t('quantization.awq')}</option><option value="gptq">{t('quantization.gptq')}</option><option value="gguf">{t('quantization.gguf')}</option></Select>{opts.data && selectedPre ? <span className="block font-mono text-xs leading-4 text-[#A1A1AA]">{selectedPre.estimatedVramMb} MB{baseline !== null ? ` · −${Math.round(((baseline - selectedPre.estimatedVramMb) / baseline) * 100)}% vs ${baseline} MB` : ''}</span> : <span className="block font-mono text-xs leading-4 text-[#A1A1AA]">{t('quantization.awqGptqHelp')}</span>}</div>
                  <div className="space-y-1"><Label htmlFor="quant-pre-bits">{t('quantization.bits')}</Label><Select id="quant-pre-bits" value={String(bits)} onChange={(e) => setBits(Number(e.target.value) as 4 | 8)} disabled={pending} className="font-mono text-xs focus-visible:ring-[#6366F1]"><option value="4">{t('quantization.halvesVram')}</option><option value="8">{t('quantization.save30')}</option></Select>{opts.data && selectedPre ? <span className="block font-mono text-xs leading-4 text-[#A1A1AA]">{selectedPre.method} {selectedPre.bits}b ready</span> : null}</div>
                </div>
                {opts.data && !selectedPre && <div className="rounded-none border border-[#6366F1]/20 bg-[#6366F1]/5 p-2 font-mono text-xs text-[#6366F1]">{t('quantization.noOptionForVersion', { method: preMethod, bits })}</div>}
                <Button onClick={handlePreClick} loading={pre.isPending} disabled={!versionId.trim() || sel.isPending} className="w-full rounded-full focus-visible:ring-[#6366F1]">{pre.isPending ? t('quantization.bakingButton', { time: elapsed }) : t('quantization.preQuantizeButton')}</Button>
                {pending ? <p className="font-mono text-xs tabular-nums text-[#A1A1AA]" aria-live="polite">{pre.isPending ? t('quantization.bakingButton', { time: elapsed }) : sel.isPending ? t('quantization.selectingButton', { time: elapsed }) : ''}</p> : null}
              </div>
              <div className="border border-transparent bg-[#0a0a0a] p-4 space-y-3">
                <div><h3 className="font-mono text-sm font-bold leading-none tracking-tight text-[#FAFAFA]">{t('quantization.selectHeading')}</h3><p className="mt-1 text-xs leading-4 text-[#A1A1AA]">{t('quantization.selectHeadingDesc')}</p></div>
                <div className="space-y-1"><Label htmlFor="quant-sel-method">{t('quantization.method')}</Label><Select id="quant-sel-method" value={selectMethod} onChange={(e) => setSelectMethod(e.target.value as never)} disabled={pending} className="font-mono text-xs focus-visible:ring-[#6366F1]"><option value="bitsandbytes_4bit">{t('quantization.bitsandbytes')}</option><option value="fp8">{t('quantization.fp8')}</option></Select>{opts.data && selectedRt ? <span className="block font-mono text-xs leading-4 text-[#A1A1AA]">{selectedRt.estimatedVramMb} MB{baseline !== null ? ` · −${Math.round(((baseline - selectedRt.estimatedVramMb) / baseline) * 100)}%` : ''}</span> : <span className="block font-mono text-xs leading-4 text-[#A1A1AA]">{t('quantization.noDerived')}</span>}</div>
                {opts.data && !selectedRt && rtOptions.length === 0 && <div className="rounded-none border border-dashed border-[#222225] bg-[#000] p-2 font-mono text-xs text-[#A1A1AA]">{t('quantization.noOptionsDesc')}</div>}
                {opts.data && !selectedRt && rtOptions.length > 0 && <div className="rounded-none border border-[#6366F1]/20 bg-[#6366F1]/5 p-2 font-mono text-xs text-[#6366F1]">{t('quantization.noOptionForVersionRealtime', { method: selectMethod })}</div>}
                <Button variant="outline" onClick={() => { setErr(null); void sel.mutateAsync().catch(() => {}) }} loading={sel.isPending} disabled={!versionId.trim() || pre.isPending} className="w-full rounded-full focus-visible:ring-[#6366F1]">{sel.isPending ? t('quantization.selectingButton', { time: elapsed }) : t('quantization.selectRealtime')}</Button>
              </div>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>

        {(result != null || err) && (
          <div ref={resultRef} tabIndex={-1} className="focus:outline-none focus:ring-2 focus:ring-[#6366F1] rounded-none motion-reduce:transition-none">
            <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
              <BlueprintGridCell className="bg-[#111113] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-mono text-sm font-bold leading-none tracking-tight text-[#FAFAFA]">{t('quantization.resultTitle')}</h3>
                    <p className="mt-1 text-xs leading-4 text-[#A1A1AA]">{derived ? t('quantization.derivedCreated') : t('quantization.rawResponse')}</p>
                  </div>
                  {derived && <Badge variant={stateBadge(String(derived.lifecycleState ?? 'available')) as never} className="font-mono text-xs tabular-nums">{t(`quantization.state.${derived.lifecycleState ?? 'available'}`, { defaultValue: String(derived.lifecycleState ?? 'available') })}</Badge>}
                </div>
              </BlueprintGridCell>
              <BlueprintGridCell className="bg-[#111113] p-4 space-y-3">
                {err && <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs break-all text-[#ef4444]">{err}</div>}
                {result != null && (
                  <>
                    <JsonViewer data={result} title={t('quantization.resultTitle')} defaultCollapsed={false} variant={derived ? 'result' : 'reference'} />
                    {derived && <div className="rounded-none border border-transparent bg-[#0a0a0a] p-3 space-y-2"><div className="font-mono text-xs text-[#FAFAFA]">{t('quantization.derivedVersion', { defaultValue: 'derived version' })} <span className="font-mono text-xs font-bold text-[#6366F1] break-all tabular-nums">{derived.id}</span></div><div className="font-mono text-xs break-all text-[#A1A1AA]">{t('quantization.model', { defaultValue: 'model' })} {derived.modelId} · {t('quantization.lineage', { defaultValue: 'lineage' })} {derived.lineageType} · {t('quantization.parent', { defaultValue: 'parent' })} {derived.parentVersionId ?? '—'} · {t(`quantization.state.${derived.lifecycleState ?? ''}`, { defaultValue: String(derived.lifecycleState ?? '') })} <Badge variant={stateBadge(String(derived.lifecycleState ?? '')) as never} className="ml-1 font-mono text-xs tabular-nums">{t(`quantization.state.${derived.lifecycleState ?? ''}`, { defaultValue: String(derived.lifecycleState ?? '') })}</Badge></div><div className="flex flex-wrap gap-2 pt-1"><Link to={`/deployments/new?modelId=${derived.modelId}&versionId=${derived.id}`} className="inline-flex h-9 items-center justify-center rounded-full bg-[#FAFAFA] px-4 text-sm font-medium tabular-nums text-[#FAFAFA] hover:bg-[#FAFAFA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">{t('quantization.deployDerived')}</Link><Link to={`/models/${derived.modelId}`} className="inline-flex h-9 items-center justify-center rounded-full border border-[#222225] bg-[#111113] px-4 text-sm font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">{t('quantization.viewModel')}</Link><button type="button" onClick={handleDismiss} className="inline-flex h-9 items-center rounded-full border border-[#222225] bg-[#111113] px-4 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">{t('quantization.dismiss')}</button></div></div>}
                    {derived == null && <div className="flex gap-2"><Button variant="outline" onClick={handleDismiss} className="rounded-full focus-visible:ring-[#6366F1]">{t('common.dismiss')}</Button></div>}
                  </>
                )}
              </BlueprintGridCell>
            </BlueprintGrid>
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('quantization.bakeTitle')}
        description={t('quantization.confirm.description', { versionId: versionId || '—', method: preMethod, bits })}
        confirmText={pre.isPending ? t('quantization.bakingButton', { time: elapsed }) : t('quantization.confirm.confirmText')}
        cancelText={t('quantization.confirm.cancelText')}
        variant="destructive"
        loading={pre.isPending}
        onConfirm={() => { setErr(null); void pre.mutateAsync().catch(() => {}) }}
        onCancel={() => setConfirmOpen(false)}
      />
    </BlueprintShell>
  )
}

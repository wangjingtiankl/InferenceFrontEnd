import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { ApiError, formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { fetchModels, fetchModelVersions, modelsKeys } from '@/lib/resources/models'
import { quantizationKeys, fetchQuantizationOptions, preQuantize, selectQuantization } from '@/lib/resources/quantization'
import { Button } from '@/components/ui/button'
import { Label, Select } from '@/components/ui/input'
import { Badge, stateBadge } from '@/components/ui/badge'
import { JsonViewer } from '@/components/JsonViewer'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint'
import type { QuantizationOption, ModelVersion, Model } from '@/types/api'
import { useTranslation } from 'react-i18next'

export function QuantizePanel() {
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
  const [notStaged, setNotStaged] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const resultRef = useRef<HTMLDivElement>(null)

  const modelsQ = useOrgQuery(modelsKeys.list, (orgId) => fetchModels(orgId))
  const versionsQ = useOrgQuery(
    modelsKeys.versions(modelId),
    (orgId) => fetchModelVersions(orgId, modelId),
    { enabled: !!modelId },
  )
  // {options: [...]} → the peeler's lone-array rule strips the wrapper to the bare
  // QuantizationOption[] (the mock's peeler-era extra `versionId` key was removed).
  const opts = useOrgQuery(
    quantizationKeys.options(versionId),
    (orgId) => fetchQuantizationOptions(orgId, versionId),
    { enabled: !!versionId },
  )

  const pre = useOrgMutation(
    (orgId) => preQuantize(orgId, { versionId, method: preMethod, bits }),
    {
      onSuccess: (data) => {
        const peeled = data as Record<string, unknown>
        const candidate = (peeled?.version as ModelVersion | undefined) ?? (peeled?.id ? (peeled as unknown as ModelVersion) : null)
        const derivedVal = candidate && typeof candidate === 'object' && 'id' in (candidate as object) ? (candidate as ModelVersion) : null
        setErr(null)
        setNotStaged(false)
        setResult(data)
        setDerived(derivedVal)
        setConfirmOpen(false)
        toast({
          variant: 'success',
          title: t('quantization.toast.preQuantizeStarted'),
          description: derivedVal?.id ? t('quantization.toast.derivedBaking', { id: derivedVal.id.slice(0, 8) }) : t('quantization.toast.preQuantizeDesc', { method: preMethod, bits }),
        })
      },
      onError: (e: unknown) => {
        // Hub-sourced weights may still live on ModelScope — swap the generic
        // error for the pin-first hint (the code catalog's documented 409 path).
        const notStagedHit = e instanceof ApiError && e.code === 'quantization.VERSION_NOT_STAGED'
        const msg = formatApiError(e, String(e))
        setResult(null)
        setDerived(null)
        setErr(notStagedHit ? null : msg)
        setNotStaged(notStagedHit)
        toast({ variant: 'error', title: t('quantization.toast.preQuantizeFailed', { defaultValue: '预量化失败' }), description: notStagedHit ? t('quantization.toast.versionNotStaged') : msg })
      },
    },
  )

  const sel = useOrgMutation(
    (orgId) => selectQuantization(orgId, { versionId, method: selectMethod }),
    {
      onSuccess: (data) => {
        setErr(null)
        setNotStaged(false)
        setResult(data)
        const peeled = data as Record<string, unknown>
        const candidate = (peeled?.version as ModelVersion | undefined) ?? (peeled?.id ? (peeled as unknown as ModelVersion) : null)
        const derivedVal = candidate && typeof candidate === 'object' && 'id' in (candidate as object) ? (candidate as ModelVersion) : null
        if (derivedVal) setDerived(derivedVal)
        toast({ variant: 'success', title: t('quantization.toast.selected'), description: String(selectMethod) })
      },
      onError: (e: unknown) => {
        const notStagedHit = e instanceof ApiError && e.code === 'quantization.VERSION_NOT_STAGED'
        const msg = formatApiError(e, String(e))
        setResult(null)
        setDerived(null)
        setErr(notStagedHit ? null : msg)
        setNotStaged(notStagedHit)
        toast({ variant: 'error', title: t('quantization.toast.selectFailed', { defaultValue: '选择失败' }), description: notStagedHit ? t('quantization.toast.versionNotStaged') : msg })
      },
    },
  )

  useEffect(() => {
    const next = new URLSearchParams(searchParams)
    if (modelId) next.set('modelId', modelId)
    else next.delete('modelId')
    if (versionId) next.set('versionId', versionId)
    else next.delete('versionId')
    // preserve tab
    const tab = searchParams.get('tab')
    if (tab) next.set('tab', tab)
    const curr = searchParams.toString()
    const nxt = next.toString()
    if (curr !== nxt) setSearchParams(next, { replace: true })
  }, [modelId, versionId, searchParams, setSearchParams])

  const versions = (versionsQ.data as unknown as ModelVersion[] | undefined) ?? []
  const availableVersions = versions.filter((v) => v.lifecycleState === 'available')

  // invalidate stale versionId when availableVersions changes (e.g. model switch or refetch)
  const prevModelRef = useRef(modelId)
  useEffect(() => {
    if (prevModelRef.current !== modelId) {
      prevModelRef.current = modelId
      if (versionId && versions.length > 0 && !versions.some((v) => v.id === versionId)) setVersionId('')
      setDerived(null)
      setResult(null)
      setErr(null)
      setNotStaged(false)
      setConfirmOpen(false)
    }
  }, [modelId, versionId, versions])

  const prevVerRef = useRef(versionId)
  useEffect(() => {
    if (prevVerRef.current !== versionId) {
      prevVerRef.current = versionId
      setDerived(null)
      setResult(null)
      setErr(null)
      setNotStaged(false)
      setConfirmOpen(false)
    }
  }, [versionId])

  useEffect(() => {
    if (derived || result) {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      resultRef.current?.focus()
    }
  }, [derived, result])

  if (!activeOrgId) {
    return (
      <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-8 text-center">
        <p className="font-mono text-sm font-medium text-enterprise-text">{t('quantization.noOrgTitle', { defaultValue: '未选择组织' })}</p>
        <p className="mt-1 font-mono text-xs text-enterprise-muted">{t('quantization.noOrgDesc', { defaultValue: '请选择组织以查看量化选项' })}</p>
      </div>
    )
  }

  const options = opts.data ?? []
  const preOptions = options.filter(
    (o): o is QuantizationOption & { method: 'awq' | 'gptq' | 'gguf' } => ['awq', 'gptq', 'gguf'].includes(o.method),
  )
  const rtOptions = options.filter(
    (o): o is QuantizationOption & { method: 'bitsandbytes_4bit' | 'fp8' } => ['bitsandbytes_4bit', 'fp8'].includes(o.method),
  )
  const baseline = options.length ? Math.max(...options.map((o) => o.estimatedVramMb)) : null

  const handlePreClick = () => {
    if (!versionId.trim()) return
    setConfirmOpen(true)
  }

  const handleDismiss = () => {
    setResult(null)
    setDerived(null)
    setErr(null)
    setNotStaged(false)
    setConfirmOpen(false)
  }

  // human display helpers
  const humanFor = (opt: QuantizationOption) => {
    if (baseline == null || baseline === 0) return { vram: t('quantization.humanDash'), speed: t('quantization.humanDash'), acc: t('quantization.humanDash') }
    const red = Math.round(((baseline - opt.estimatedVramMb) / baseline) * 100)
    const speedMap: Record<string, string> = { awq: '1.8x', gptq: '1.5x', gguf: '1.3x', bitsandbytes_4bit: '1.2x', fp8: '1.4x' }
    const accMap: Record<string, string> = { awq: '-1.2%', gptq: '-0.8%', gguf: '-1.5%', bitsandbytes_4bit: '-0.5%', fp8: '-0.9%' }
    return {
      vram: t('quantization.humanVram', { n: red }),
      speed: t('quantization.humanSpeed', { s: speedMap[opt.method] ?? '—' }),
      acc: t('quantization.humanAcc', { a: accMap[opt.method] ?? '—' }),
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-4">
        <h3 className="font-mono text-sm font-semibold text-enterprise-text">{t('quantization.pickVersion', { defaultValue: '选择版本' })}</h3>
        <p className="mt-1 font-mono text-xs leading-5 text-enterprise-muted">{t('quantization.pickVersionDesc', { defaultValue: '选择一个 available 版本以查看量化选项' })}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>{t('quantization.model', { defaultValue: '模型' })}</Label>
            <Select value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); setResult(null); setDerived(null); }}>
              <option value="">{modelsQ.isLoading ? t('common.loading') : t('quantization.selectModel', { defaultValue: '选择模型' })}</option>
              {(modelsQ.data as unknown as Model[] | undefined)?.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.id.slice(0, 8)}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t('quantization.version', { defaultValue: '版本' })}</Label>
            <Select value={versionId} onChange={(e) => { setVersionId(e.target.value); setResult(null); setDerived(null); }}>
              <option value="">{!modelId ? t('quantization.pickModelFirst', { defaultValue: '请先选择模型' }) : versionsQ.isLoading ? t('common.loading') : availableVersions.length ? t('quantization.selectVersion', { defaultValue: '选择可用版本' }) : t('quantization.noAvailableVersions', { defaultValue: '暂无可用版本' })}</option>
              {availableVersions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.id.slice(0, 8)} · {v.lifecycleState}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => void opts.refetch()} disabled={!versionId} loading={opts.isFetching}>
            {opts.isFetching ? t('quantization.fetching') : t('quantization.fetchOptions', { defaultValue: '拉取选项' })}
          </Button>
        </div>
        {opts.isError ? <p className="mt-2 font-mono text-xs text-enterprise-danger">{formatApiError(opts.error, String(opts.error))}</p> : null}
        {notStaged ? (
          <div className="mt-2 space-y-1 rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-2 font-mono text-xs leading-5 text-enterprise-text">
            <p>{t('quantization.toast.versionNotStaged')}</p>
            <Link
              to={modelId ? `/models/${modelId}${activeOrgId ? `?orgId=${activeOrgId}` : ''}` : '/models'}
              className="inline-flex items-center gap-1 font-medium text-enterprise-indigo underline underline-offset-2 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {t('quantization.toast.goPin')} <span aria-hidden="true">→</span>
            </Link>
          </div>
        ) : err ? (
          <p className="mt-2 font-mono text-xs text-enterprise-danger">{err}</p>
        ) : null}
      </div>

      {options.length > 0 ? (
        <>
          <div className="rounded-none border border-enterprise-border bg-enterprise-bg p-4">
            <h4 className="font-mono text-xs font-semibold tracking-wide text-enterprise-text">{t('quantization.cardTitle')}</h4>
            <p className="mt-1 font-mono text-xs leading-5 text-enterprise-muted">{t('quantization.cardDesc')}</p>
            <BlueprintGrid cols={3} className="mt-3 gap-px bg-enterprise-border">
              {preOptions.slice(0, 3).map((o) => {
                const h = humanFor(o)
                const isSelected = o.method === preMethod && o.bits === bits
                return (
                  <BlueprintGridCell key={`${o.method}-${o.bits}`} className={`p-4 ${isSelected ? 'bg-[#6366F1]/10 border border-enterprise-indigo' : 'bg-enterprise-surface'}`}>
                    <div className="flex items-center gap-2">
                      <Badge variant={isSelected ? 'default' : 'secondary'} className="font-mono text-xs">
                        {o.method.toUpperCase()} · {o.bits}bit
                      </Badge>
                      {isSelected ? <span className="h-2 w-2 rounded-full bg-enterprise-indigo" aria-hidden="true" /> : null}
                    </div>
                    <div className="mt-2 font-mono text-xs font-medium text-enterprise-text">
                      {h.vram} · {h.speed} · {h.acc}
                    </div>
                    <div className="mt-1 font-mono text-xs text-enterprise-muted">{o.estimatedVramMb}MB · baseline {baseline}MB</div>
                    <Button
                      size="sm"
                      variant={isSelected ? 'default' : 'outline'}
                      className="mt-3 w-full font-mono text-xs"
                      onClick={() => {
                        setPreMethod(o.method)
                        setBits(o.bits === 8 ? 8 : 4)
                      }}
                    >
                      {isSelected ? t('quantization.picked') : t('quantization.pick')}
                    </Button>
                  </BlueprintGridCell>
                )
              })}
            </BlueprintGrid>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-enterprise-muted">{t('quantization.selectedIs', { method: preMethod.toUpperCase(), bits })}</span>
              <Button size="sm" onClick={handlePreClick} loading={pre.isPending} disabled={!versionId || pre.isPending}>
                {t('quantization.preQuantize', { defaultValue: '预量化' })}
              </Button>
              <Button size="sm" variant="outline" onClick={handleDismiss}>
                {t('common.dismiss', { defaultValue: '清除' })}
              </Button>
            </div>

            <ConfirmDialog
              open={confirmOpen}
              onOpenChange={setConfirmOpen}
              title={t('quantization.confirmPreQuantize', { defaultValue: '确认预量化' })}
              description={t('quantization.confirmPreQuantizeDesc', { defaultValue: `将使用 ${preMethod} ${bits}bit 对版本 ${versionId.slice(0, 8)} 进行预量化` })}
              confirmText={t('quantization.confirm', { defaultValue: '确认' })}
              cancelText={t('common.cancel', { defaultValue: '取消' })}
              onConfirm={() => void pre.mutate()}
              loading={pre.isPending}
            />
          </div>

          <div className="rounded-none border border-enterprise-border bg-enterprise-bg p-4">
            <h4 className="font-mono text-xs font-semibold tracking-wide text-enterprise-text">运行时量化 · 轻量</h4>
            <BlueprintGrid cols={2} className="mt-3 gap-px bg-enterprise-border">
              {rtOptions.map((o) => {
                const h = humanFor(o)
                const isSel = o.method === selectMethod
                return (
                  <BlueprintGridCell key={o.method} className={`p-4 ${isSel ? 'bg-[#6366F1]/10 border border-enterprise-indigo' : 'bg-enterprise-surface'}`}>
                    <div className="flex items-center gap-2">
                      <Badge variant={isSel ? 'default' : 'secondary'} className="font-mono text-xs">
                        {o.method} · {o.bits}bit
                      </Badge>
                    </div>
                    <div className="mt-2 font-mono text-xs text-enterprise-text">
                      {h.vram} · {h.speed} · {h.acc}
                    </div>
                    <div className="mt-1 font-mono text-xs text-enterprise-muted">{o.estimatedVramMb}MB</div>
                    <Button size="sm" variant={isSel ? 'default' : 'outline'} className="mt-3 w-full font-mono text-xs" onClick={() => setSelectMethod(o.method)}>
                      {isSel ? t('quantization.picked') : t('quantization.pick')}
                    </Button>
                  </BlueprintGridCell>
                )
              })}
            </BlueprintGrid>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => void sel.mutate()} loading={sel.isPending} disabled={!versionId || sel.isPending}>
                {t('quantization.select', { defaultValue: '应用运行时量化' })}
              </Button>
            </div>
          </div>
        </>
      ) : null}

      {(result || derived) && (
        <div ref={resultRef} tabIndex={-1} className="rounded-none border border-enterprise-border bg-enterprise-surface p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
          {derived && <Badge variant={stateBadge(String(derived.lifecycleState ?? 'available'))} className="font-mono text-xs">{String(derived.lifecycleState ?? 'available')}</Badge>}
          <JsonViewer data={result} title={t('quantization.resultTitle', { defaultValue: '结果' })} defaultCollapsed={false} variant={derived ? 'result' : 'reference'} />
          {derived && (
            <div className="mt-2 font-mono text-xs text-enterprise-muted">
              derived {derived.id} · {derived.modelId}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

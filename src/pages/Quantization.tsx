import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import type { QuantizationOption } from '@/types/api'

export function Quantization() {
  const { activeOrgId } = useOrg()
  const [versionId, setVersionId] = useState('')
  const [method, setMethod] = useState<'awq'|'gptq'|'gguf'>('awq')
  const [bits, setBits] = useState<4|8>(4)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const opts = useQuery({
    queryKey: ['quant-options', versionId, activeOrgId],
    queryFn: () => apiFetch<{ options: QuantizationOption[] }>(`/quantization/options/${versionId}`, { orgId: activeOrgId ?? undefined }),
    enabled: !!versionId && !!activeOrgId,
  })

  const pre = useMutation({
    mutationFn: () => apiFetch('/quantization/pre-quantize', { method: 'POST', body: JSON.stringify({ orgId: activeOrgId, versionId, method, bits }) }),
    onSuccess: (data) => { setErr(null); setMsg(`Derived version: ${JSON.stringify(data).slice(0,300)}`) },
    onError: (e) => setErr(e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Failed'),
  })
  const sel = useMutation({
    mutationFn: (m: string) => apiFetch('/quantization/select', { method: 'POST', body: JSON.stringify({ orgId: activeOrgId, versionId, method: m }) }),
    onSuccess: (data) => { setErr(null); setMsg(`Selected: ${JSON.stringify(data).slice(0,300)}`) },
    onError: (e) => setErr(e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Failed'),
  })

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Quantization</h1>
      <Card>
        <CardHeader><CardTitle>Options for version</CardTitle><CardDescription><code>GET /quantization/options/:versionId?orgId=</code> lists <code>awq/gptq/gguf/bitsandbytes_4bit/fp8</code> with <code>estimatedVramMb</code>.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2"><Input value={versionId} onChange={e=>setVersionId(e.target.value)} placeholder="versionId" className="font-mono text-xs" /><Button size="sm" variant="outline" onClick={()=> opts.refetch()} disabled={!versionId}>Fetch</Button></div>
          {opts.data && <div className="grid gap-2 md:grid-cols-3">{opts.data.options.map(o=> <div key={`${o.method}-${o.bits}`} className="rounded border p-3 text-sm"><div className="font-medium">{o.method} {o.bits}b</div><div className="text-xs text-zinc-600">{o.estimatedVramMb} MB</div><Button size="sm" className="mt-2" onClick={()=>{
            if (['awq','gptq','gguf'].includes(o.method)) { setMethod(o.method as never); setBits(o.bits as never); pre.mutate() }
            else sel.mutate(o.method)
          }}>Apply</Button></div>)}</div>}
          {opts.isError && <div className="text-sm text-red-600">{opts.error instanceof Error ? opts.error.message : 'Failed'}</div>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Pre-quantize (AWQ/GPTQ/GGUF → derived version)</CardTitle><CardDescription><code>POST /quantization/pre-quantize {'{'}orgId, versionId, method, bits{'}'}</code> — lineage <code>quantize</code>.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 md:grid-cols-3">
            <div><Label>method</Label><Select value={method} onChange={e=> setMethod(e.target.value as never)}><option value="awq">awq</option><option value="gptq">gptq</option><option value="gguf">gguf</option></Select></div>
            <div><Label>bits</Label><Select value={String(bits)} onChange={e=> setBits(Number(e.target.value) as 4|8)}><option value="4">4</option><option value="8">8</option></Select></div>
            <div className="flex items-end"><Button onClick={()=> pre.mutate()} disabled={!versionId || pre.isPending} className="w-full">{pre.isPending?'Working…':'Pre-quantize'}</Button></div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Realtime (bitsandbytes)</CardTitle><CardDescription><code>POST /quantization/select</code> — no derived version, runtime handles it.</CardDescription></CardHeader>
        <CardContent className="flex gap-2"><Button variant="outline" onClick={()=> sel.mutate('bitsandbytes_4bit')} disabled={!versionId}>Select bitsandbytes_4bit</Button><Button variant="outline" onClick={()=> sel.mutate('fp8')} disabled={!versionId}>Select fp8</Button></CardContent>
      </Card>

      {msg && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800 break-all">{msg}</div>}
      {err && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{err}</div>}
    </div>
  )
}

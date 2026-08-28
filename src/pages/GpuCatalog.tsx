import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label, Select } from '@/components/ui/input'
import type { GpuType } from '@/types/api'

// helpers tolerant of shape variance: id/type/gpuType/name, memory/memoryGB/vram/vramMb, price/priceCnyPerHour/priceHourly/pricePerSecondCny
function gpuId(g: unknown): string {
  const r = g as Record<string, unknown>
  const v = (r.id ?? r.type ?? r.gpuType ?? r.name) as unknown
  return v != null ? String(v) : '—'
}
function gpuMemoryLabel(g: unknown): string {
  const r = g as Record<string, unknown>
  const memGB = r.memoryGB as unknown
  const vramMb = r.vramMb as unknown
  const mem = r.memory as unknown
  const vram = r.vram as unknown
  const priceGBFallback = r.memoryGB ?? r.memory ?? r.vram ?? r.vramMb
  if (memGB != null && memGB !== '') {
    const n = Number(memGB)
    return Number.isFinite(n) ? `${n} GB` : `${String(memGB)}`
  }
  if (vramMb != null && vramMb !== '') {
    const n = Number(vramMb)
    return Number.isFinite(n) ? `${n} MB` : `${String(vramMb)}`
  }
  if (priceGBFallback != null && priceGBFallback !== '') {
    const n = Number(priceGBFallback)
    if (Number.isFinite(n)) {
      // heuristic: if value < 256 likely GB, else MB
      return n < 256 ? `${n} GB` : `${n} MB`
    }
    return String(priceGBFallback)
  }
  // last resort: check mem / vram string
  if (mem != null && mem !== '') return String(mem)
  if (vram != null && vram !== '') return String(vram)
  return '—'
}
function gpuPriceLabel(g: unknown): string {
  const r = g as Record<string, unknown>
  const perSec = r.pricePerSecondCny as unknown
  const perHour = r.priceCnyPerHour as unknown
  const price = r.price as unknown
  const hourly = r.priceHourly as unknown
  const perHourAlt = r.pricePerHour as unknown
  let raw: unknown = perSec ?? perHour ?? price ?? hourly ?? perHourAlt
  if (raw == null || raw === '') return '—'
  const n = Number(raw)
  if (!Number.isFinite(n)) return `¥${String(raw)}`
  // if source is per-hour, convert to per-second
  const isHourly = perHour != null || hourly != null || perHourAlt != null
  if (isHourly) {
    // if value already very small (<0.1) assume already per-second, don't double convert
    // heuristic: per-hour prices typically >= 1 CNY/h; per-second < 0.01
    if (n >= 0.1) return `¥${(n / 3600).toFixed(6)}`
    return `¥${n}`
  }
  return `¥${n}`
}
function gpuAvailableLabel(g: unknown): string {
  const r = g as Record<string, unknown>
  const a = (r.available ?? r.availableCount ?? r.count ?? r.capacity ?? r.stock ?? r.availableGpus) as unknown
  if (a == null || a === '') return '—'
  if (typeof a === 'boolean') return a ? 'Yes' : 'No'
  return String(a)
}

function Disclosure({ data }: { data: unknown }) {
  return (
    <details className="mt-2 rounded-xl border border-[oklch(0.92_0.01_75)] bg-white">
      <summary className="cursor-pointer select-none px-3 py-2 text-xs font-medium text-[oklch(0.21_0.015_55)]">Raw response</summary>
      <pre className="overflow-auto border-t border-[oklch(0.92_0.01_75)] bg-zinc-900 p-3 text-xs leading-5 text-zinc-100 font-mono whitespace-pre-wrap break-words break-all">
        {JSON.stringify(data, null, 2)}
      </pre>
    </details>
  )
}

export function GpuCatalog() {
  const { activeOrgId } = useOrg()
  const [gpuType, setGpuType] = useState('A100-80GB')

  const catalog = useQuery({
    queryKey: ['gpu-catalog', activeOrgId],
    queryFn: () => apiFetch<{ gpus: GpuType[] }>('/gpu/catalog', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const capacity = useQuery({
    queryKey: ['gpu-capacity', gpuType, activeOrgId],
    queryFn: () => apiFetch<unknown>(`/gpu/capacity/${gpuType}`, { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId && !!gpuType,
  })

  const dispatchRuntimes = useQuery({
    queryKey: ['dispatch-runtimes'],
    queryFn: () => apiFetch<unknown>('/dispatch/runtimes'),
  })

  const dispatchConfig = useQuery({
    queryKey: ['dispatch-config'],
    queryFn: () => apiFetch<unknown>('/dispatch/config'),
  })

  const pool = useQuery({
    queryKey: ['pool-state', activeOrgId],
    queryFn: () => apiFetch<unknown>('/pool/state', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const queue = useQuery({
    queryKey: ['queue-state', activeOrgId],
    queryFn: () => apiFetch<unknown>('/queue/state', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>

  const gpus: GpuType[] = (() => {
    const raw = catalog.data as unknown
    if (!raw || typeof raw !== 'object') return []
    const r = raw as Record<string, unknown>
    if (Array.isArray(r.gpus)) return r.gpus as GpuType[]
    if ('data' in r) {
      const d = (r as { data: unknown }).data
      if (d && typeof d === 'object') {
        const dd = d as Record<string, unknown>
        if (Array.isArray(dd.gpus)) return dd.gpus as GpuType[]
        if ('catalog' in dd) {
          const cat = (dd as { catalog: unknown }).catalog
          if (cat && typeof cat === 'object' && 'specs' in (cat as Record<string, unknown>)) {
            const specs = (cat as { specs: unknown }).specs
            if (Array.isArray(specs)) return specs as GpuType[]
          }
        }
        if (Array.isArray(dd.specs)) return dd.specs as GpuType[]
      }
    }
    if ('catalog' in r) {
      const cat = (r as { catalog: unknown }).catalog
      if (cat && typeof cat === 'object' && 'specs' in (cat as Record<string, unknown>)) {
        const specs = (cat as { specs: unknown }).specs
        if (Array.isArray(specs)) return specs as GpuType[]
      }
    }
    if (Array.isArray(r.specs)) return r.specs as GpuType[]
    return []
  })()
  const count = gpus.length

  // prefill first gpuType when catalog loads
  useEffect(() => {
    if (gpus.length === 0) return
    const ids = gpus.map((g) => gpuId(g))
    if (!ids.includes(gpuType)) {
      const first = ids[0]
      if (first && first !== '—') setGpuType(first)
    }
  }, [gpus, gpuType])

  const capacitySelectDisabled = catalog.isLoading || gpus.length === 0

  return (
    <div className="space-y-6">
      {/* Header — serif Display + Badge count */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-[1.1] tracking-[-0.02em] text-[oklch(0.21_0.015_55)] text-balance">
          算力市场 GPU Catalog
        </h1>
        <Badge variant="secondary" className="font-mono text-xs shrink-0 border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] text-[oklch(0.21_0.015_55)]">
          {count} types
        </Badge>
      </div>

      {/* Catalog — table */}
      <Card>
        <CardHeader>
          <CardTitle>Catalog</CardTitle>
          <CardDescription className="break-all whitespace-pre-wrap break-words">
            <code className="break-all font-mono text-xs">GET /gpu/catalog?orgId=</code> — pricing per second (CNY).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {catalog.isLoading ? (
            <div className="text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
          ) : catalog.isError ? (
            <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
              {catalog.error instanceof Error ? catalog.error.message : 'Failed to load catalog'}
            </div>
          ) : gpus.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
              暂无算力
            </div>
          ) : (
            <div className="space-y-3">
              <div className="overflow-x-auto rounded-xl border border-[oklch(0.92_0.01_75)]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[oklch(0.98_0.012_75)] text-[oklch(0.50_0.02_55)]">
                    <tr>
                      <th className="px-3 py-2 font-mono font-medium tracking-wide">GPU Type</th>
                      <th className="px-3 py-2 font-mono font-medium tracking-wide">Memory</th>
                      <th className="px-3 py-2 font-mono font-medium tracking-wide">¥/s (CNY)</th>
                      <th className="px-3 py-2 font-mono font-medium tracking-wide">Available</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[oklch(0.92_0.01_75)] bg-white">
                    {gpus.map((g) => {
                      const anyG = g as unknown as Record<string, unknown>
                      const id = gpuId(g)
                      return (
                        <tr key={String(anyG.id ?? anyG.type ?? id)} className="hover:bg-[oklch(0.98_0.012_75)]/60">
                          <td className="px-3 py-2 font-mono text-xs font-medium text-[oklch(0.21_0.015_55)] break-all">{id}</td>
                          <td className="px-3 py-2 font-mono text-xs text-[oklch(0.21_0.015_55)]">{gpuMemoryLabel(g)}</td>
                          <td className="px-3 py-2 font-mono text-xs text-[oklch(0.21_0.015_55)]">{gpuPriceLabel(g)}</td>
                          <td className="px-3 py-2 font-mono text-xs text-[oklch(0.50_0.02_55)]">{gpuAvailableLabel(g)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {catalog.data ? <Disclosure data={catalog.data} /> : null}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Capacity — Select gpuType + Button fetch GET /gpu/capacity/:type?orgId= + pre */}
      <Card>
        <CardHeader>
          <CardTitle>Capacity</CardTitle>
          <CardDescription className="break-all whitespace-pre-wrap break-words">
            <code className="break-all font-mono text-xs">GET /gpu/capacity/:type?orgId=</code> — availability for selected type.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[180px]">
              <Label className="text-xs font-medium tracking-[0.02em] text-[oklch(0.50_0.02_55)]">gpuType</Label>
              <Select
                value={gpuType}
                onChange={(e) => setGpuType(e.target.value)}
                className="mt-1 w-48 overflow-hidden font-mono text-xs"
                disabled={capacitySelectDisabled}
              >
                {/* options derived from catalog when available, plus fallback */}
                {gpus.length > 0 ? (
                  gpus.map((g) => {
                    const id = gpuId(g)
                    return (
                      <option key={id} value={id}>
                        {id}
                      </option>
                    )
                  })
                ) : (
                  <>
                    <option value="A100-80G">A100-80G</option>
                    <option value="A100-40G">A100-40G</option>
                    <option value="H100-80G">H100-80G</option>
                    <option value="4090">4090</option>
                    <option value="L20">L20</option>
                  </>
                )}
              </Select>
            </div>
            <Button variant="outline" onClick={() => void capacity.refetch()} className="break-all font-mono text-xs">
              GET /gpu/capacity/{gpuType}?orgId=
            </Button>
          </div>

          {capacity.isLoading ? (
            <div className="text-sm text-[oklch(0.50_0.02_55)]">Loading capacity…</div>
          ) : capacity.isError ? (
            <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)] break-all">
              {capacity.error instanceof Error ? capacity.error.message : 'Failed to load capacity'}
            </div>
          ) : capacity.data ? (
            <div>
              <Label className="font-mono text-xs tracking-wide text-[oklch(0.50_0.02_55)]">Capacity · /gpu/capacity/{gpuType}</Label>
              <Disclosure data={capacity.data} />
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
              Select a GPU type and query capacity.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dispatch — GET /dispatch/runtimes + /dispatch/config each Label + pre zinc-900 */}
      <Card>
        <CardHeader>
          <CardTitle>Dispatch</CardTitle>
          <CardDescription className="break-all whitespace-pre-wrap break-words">
            <code className="break-all font-mono text-xs">GET /dispatch/runtimes</code> ·{' '}
            <code className="break-all font-mono text-xs">GET /dispatch/config</code>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label className="font-mono text-xs tracking-wide text-[oklch(0.50_0.02_55)]">GET /dispatch/runtimes</Label>
            {dispatchRuntimes.isLoading ? (
              <div className="mt-1 text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
            ) : dispatchRuntimes.isError ? (
              <div className="mt-1 rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)] break-all">
                {dispatchRuntimes.error instanceof Error ? dispatchRuntimes.error.message : 'Failed to load runtimes'}
              </div>
            ) : dispatchRuntimes.data ? (
              <Disclosure data={dispatchRuntimes.data} />
            ) : (
              <div className="mt-1 rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
                No runtimes data.
              </div>
            )}
          </div>
          <div>
            <Label className="font-mono text-xs tracking-wide text-[oklch(0.50_0.02_55)]">GET /dispatch/config</Label>
            {dispatchConfig.isLoading ? (
              <div className="mt-1 text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
            ) : dispatchConfig.isError ? (
              <div className="mt-1 rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)] break-all">
                {dispatchConfig.error instanceof Error ? dispatchConfig.error.message : 'Failed to load dispatch config'}
              </div>
            ) : dispatchConfig.data ? (
              <Disclosure data={dispatchConfig.data} />
            ) : (
              <div className="mt-1 rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
                No dispatch config.
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Pool — GET /pool/state Card with Label + pre */}
      <Card>
        <CardHeader>
          <CardTitle>Pool</CardTitle>
          <CardDescription className="break-all whitespace-pre-wrap break-words">
            <code className="break-all font-mono text-xs">GET /pool/state?orgId=</code> — warm pool directives.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {pool.isLoading ? (
            <div className="text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
          ) : pool.isError ? (
            <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)] break-all">
              {pool.error instanceof Error ? pool.error.message : 'Failed to load pool state'}
            </div>
          ) : pool.data ? (
            <div>
              <Label className="font-mono text-xs tracking-wide text-[oklch(0.50_0.02_55)]">GET /pool/state</Label>
              <Disclosure data={pool.data} />
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
              No pool state.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Queue — GET /queue/state Card with Label + pre */}
      <Card>
        <CardHeader>
          <CardTitle>Queue</CardTitle>
          <CardDescription className="break-all whitespace-pre-wrap break-words">
            <code className="break-all font-mono text-xs">GET /queue/state?orgId=</code> — depth + FIFO order.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {queue.isLoading ? (
            <div className="text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
          ) : queue.isError ? (
            <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)] break-all">
              {queue.error instanceof Error ? queue.error.message : 'Failed to load queue state'}
            </div>
          ) : queue.data ? (
            <div>
              <Label className="font-mono text-xs tracking-wide text-[oklch(0.50_0.02_55)]">GET /queue/state</Label>
              <Disclosure data={queue.data} />
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
              No queue state.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

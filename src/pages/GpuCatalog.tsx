import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label, Select } from '@/components/ui/input'
import type { GpuType } from '@/types/api'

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

      {/* Catalog — grid md:grid-cols-3, each gpu card rounded border p-3 mono */}
      <Card>
        <CardHeader>
          <CardTitle>Catalog</CardTitle>
          <CardDescription>
            <code className="font-mono text-xs">GET /gpu/catalog?orgId=</code> — pricing per second (CNY).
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
              No GPUs registered.
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-3">
              {gpus.map((g) => (
                <div
                  key={g.id}
                  className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-white p-3 shadow-sm"
                >
                  <div className="font-mono text-xs font-semibold tracking-tight text-[oklch(0.21_0.015_55)]">{g.id}</div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-[oklch(0.50_0.02_55)]">
                    <span className="font-mono">{g.vramMb} MB</span>
                    <span className="text-[oklch(0.92_0.01_75)]">·</span>
                    <span className="font-mono">¥{g.pricePerSecondCny}/s</span>
                  </div>
                  <div className="mt-2 h-1 w-full rounded-full bg-[oklch(0.98_0.012_75)]">
                    <div className="h-1 rounded-full bg-[oklch(0.62_0.07_145)]" style={{ width: '42%' }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Capacity — Select gpuType + Button fetch GET /gpu/capacity/:type?orgId= + pre */}
      <Card>
        <CardHeader>
          <CardTitle>Capacity</CardTitle>
          <CardDescription>
            <code className="font-mono text-xs">GET /gpu/capacity/:type?orgId=</code> — availability for selected type.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[180px]">
              <Label className="text-xs font-medium tracking-[0.02em] text-[oklch(0.50_0.02_55)]">gpuType</Label>
              <Select value={gpuType} onChange={(e) => setGpuType(e.target.value)} className="mt-1 w-48 font-mono text-xs">
                {/* options derived from catalog when available, plus fallback */}
                {gpus.length > 0 ? (
                  gpus.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.id}
                    </option>
                  ))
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
            <Button variant="outline" onClick={() => void capacity.refetch()}>
              GET /gpu/capacity/{gpuType}?orgId=
            </Button>
          </div>

          {capacity.isLoading ? (
            <div className="text-sm text-[oklch(0.50_0.02_55)]">Loading capacity…</div>
          ) : capacity.isError ? (
            <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
              {capacity.error instanceof Error ? capacity.error.message : 'Failed to load capacity'}
            </div>
          ) : capacity.data ? (
            <div>
              <Label className="font-mono text-[11px] tracking-wide text-[oklch(0.50_0.02_55)]">Capacity · /gpu/capacity/{gpuType}</Label>
              <pre className="mt-1 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100 font-mono leading-5">
                {JSON.stringify(capacity.data, null, 2)}
              </pre>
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
          <CardDescription>
            <code className="font-mono text-xs">GET /dispatch/runtimes</code> ·{' '}
            <code className="font-mono text-xs">GET /dispatch/config</code>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label className="font-mono text-[11px] tracking-wide text-[oklch(0.50_0.02_55)]">GET /dispatch/runtimes</Label>
            {dispatchRuntimes.isLoading ? (
              <div className="mt-1 text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
            ) : dispatchRuntimes.isError ? (
              <div className="mt-1 rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
                {dispatchRuntimes.error instanceof Error ? dispatchRuntimes.error.message : 'Failed to load runtimes'}
              </div>
            ) : dispatchRuntimes.data ? (
              <pre className="mt-1 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100 font-mono leading-5">
                {JSON.stringify(dispatchRuntimes.data, null, 2)}
              </pre>
            ) : (
              <div className="mt-1 rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
                No runtimes data.
              </div>
            )}
          </div>
          <div>
            <Label className="font-mono text-[11px] tracking-wide text-[oklch(0.50_0.02_55)]">GET /dispatch/config</Label>
            {dispatchConfig.isLoading ? (
              <div className="mt-1 text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
            ) : dispatchConfig.isError ? (
              <div className="mt-1 rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
                {dispatchConfig.error instanceof Error ? dispatchConfig.error.message : 'Failed to load dispatch config'}
              </div>
            ) : dispatchConfig.data ? (
              <pre className="mt-1 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100 font-mono leading-5">
                {JSON.stringify(dispatchConfig.data, null, 2)}
              </pre>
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
          <CardDescription>
            <code className="font-mono text-xs">GET /pool/state?orgId=</code> — warm pool directives.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {pool.isLoading ? (
            <div className="text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
          ) : pool.isError ? (
            <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
              {pool.error instanceof Error ? pool.error.message : 'Failed to load pool state'}
            </div>
          ) : pool.data ? (
            <div>
              <Label className="font-mono text-[11px] tracking-wide text-[oklch(0.50_0.02_55)]">GET /pool/state</Label>
              <pre className="mt-1 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100 font-mono leading-5">
                {JSON.stringify(pool.data, null, 2)}
              </pre>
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
          <CardDescription>
            <code className="font-mono text-xs">GET /queue/state?orgId=</code> — depth + FIFO order.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {queue.isLoading ? (
            <div className="text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
          ) : queue.isError ? (
            <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
              {queue.error instanceof Error ? queue.error.message : 'Failed to load queue state'}
            </div>
          ) : queue.data ? (
            <div>
              <Label className="font-mono text-[11px] tracking-wide text-[oklch(0.50_0.02_55)]">GET /queue/state</Label>
              <pre className="mt-1 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100 font-mono leading-5">
                {JSON.stringify(queue.data, null, 2)}
              </pre>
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

import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label, Select } from '@/components/ui/input'
import type { GpuType } from '@/types/api'

// ── shape-tolerant helpers ──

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
  const memoryFallback = r.memoryGB ?? r.memory ?? r.vram ?? r.vramMb
  if (memGB != null && memGB !== '') {
    const n = Number(memGB)
    return Number.isFinite(n) ? `${n} GB` : `${String(memGB)}`
  }
  if (vramMb != null && vramMb !== '') {
    const n = Number(vramMb)
    return Number.isFinite(n) ? `${n} MB` : `${String(vramMb)}`
  }
  if (memoryFallback != null && memoryFallback !== '') {
    const n = Number(memoryFallback)
    if (Number.isFinite(n)) {
      return n < 256 ? `${n} GB` : `${n} MB`
    }
    return String(memoryFallback)
  }
  if (mem != null && mem !== '') return String(mem)
  if (vram != null && vram !== '') return String(vram)
  return '—'
}

function gpuPriceParts(g: unknown): { perSecText: string; perHourText: string; numericPerSec: number | null } {
  const r = g as Record<string, unknown>
  const perSec = r.pricePerSecondCny as unknown
  const perHour = r.priceCnyPerHour as unknown
  const price = r.price as unknown
  const hourly = r.priceHourly as unknown
  const perHourAlt = r.pricePerHour as unknown
  const raw: unknown = perSec ?? perHour ?? price ?? hourly ?? perHourAlt
  if (raw == null || raw === '') return { perSecText: '—', perHourText: '', numericPerSec: null }
  const n = Number(raw)
  if (!Number.isFinite(n)) return { perSecText: `¥${String(raw)}`, perHourText: '', numericPerSec: null }
  const isHourly = perHour != null || hourly != null || perHourAlt != null
  let perSecVal: number
  let perHourVal: number
  if (isHourly) {
    if (n >= 0.1) {
      perSecVal = n / 3600
      perHourVal = n
    } else {
      perSecVal = n
      perHourVal = n * 3600
    }
  } else {
    perSecVal = n
    perHourVal = n * 3600
  }
  const fmt = (v: number, dec: number) => {
    const s = v.toFixed(dec)
    // keep fixed decimals for currency stability; do not trim aggressively
    return s
  }
  return {
    perSecText: `¥${fmt(perSecVal, 4)}/s`,
    perHourText: `¥${fmt(perHourVal, 2)}/h`,
    numericPerSec: perSecVal,
  }
}

function gpuAvailableLabel(g: unknown): string {
  const r = g as Record<string, unknown>
  const a = (r.available ?? r.availableCount ?? r.count ?? r.capacity ?? r.stock ?? r.availableGpus) as unknown
  if (a == null || a === '') return '—'
  if (typeof a === 'boolean') return a ? 'Yes' : 'No'
  return String(a)
}

function formatAgo(ts: unknown): string | null {
  if (ts == null || ts === '') return null
  let d: Date | null = null
  if (typeof ts === 'number') {
    // if small number assume seconds ago, if large assume epoch ms
    if (ts < 1e12 && ts > 1e9) d = new Date(ts * 1000)
    else if (ts < 1e10) return `${Math.round(ts)}s ago`
    else d = new Date(ts)
  } else if (typeof ts === 'string') {
    const n = Date.parse(ts)
    if (!Number.isNaN(n)) d = new Date(n)
    else {
      const num = Number(ts)
      if (Number.isFinite(num)) return formatAgo(num)
      return null
    }
  }
  if (!d) return null
  const diffMs = Date.now() - d.getTime()
  if (diffMs < 0) return 'just now'
  const sec = Math.round(diffMs / 1000)
  if (sec < 60) return `${sec}s ago`
  const min = Math.round(sec / 60)
  if (min < 60) return `${min}m ago`
  const hr = Math.round(min / 60)
  return `${hr}h ago`
}

function unwrapDeep(value: unknown): unknown {
  let cur: unknown = value
  for (let i = 0; i < 4; i++) {
    if (!cur || typeof cur !== 'object') break
    const rec = cur as Record<string, unknown>
    if ('data' in rec && rec.data && typeof rec.data === 'object' && rec.data !== null) {
      // prefer data if it looks like envelope, but avoid unwrapping plain arrays that are actual data
      const d = rec.data as Record<string, unknown>
      // if rec has only data key, unwrap; if it has data + other keys, still unwrap to inner
      // but if data is array and rec has other metadata, keep rec
      if (Array.isArray(d)) {
        // if original has gpus/specs etc, don't unwrap array blindly
        cur = rec.data
        continue
      }
      // unwrap envelope
      cur = rec.data
      continue
    }
    break
  }
  return cur
}

function getRecord(data: unknown): Record<string, unknown> | null {
  const u = unwrapDeep(data)
  if (u && typeof u === 'object' && !Array.isArray(u)) return u as Record<string, unknown>
  return null
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return `${err.code}: ${err.message}`
  if (err instanceof Error) return err.message
  return 'Failed to load'
}

// ── RawJson (collapsed secondary) ──

function RawJson({ data }: { data: unknown }) {
  return (
    <details className="mt-3 rounded-xl border border-[oklch(0.92_0.01_75)] bg-white">
      <summary
        aria-label="Toggle raw JSON"
        className="cursor-pointer select-none rounded-xl px-3 py-2 text-xs font-medium text-[oklch(0.21_0.015_55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)]"
      >
        Raw response • debug
      </summary>
      <pre className="overflow-auto whitespace-pre border-t border-[oklch(0.92_0.01_75)] bg-zinc-900 p-3 font-mono text-xs leading-5 text-zinc-100">
        {JSON.stringify(data, null, 2)}
      </pre>
    </details>
  )
}

// ── PoolSummary ──

function PoolSummary({ data }: { data: unknown }) {
  const rec = getRecord(data)
  // also try to find nested pool/state
  let obj: Record<string, unknown> | null = rec
  if (obj) {
    if ('pool' in obj && obj.pool && typeof obj.pool === 'object' && !Array.isArray(obj.pool)) obj = obj.pool as Record<string, unknown>
    else if ('state' in obj && obj.state && typeof obj.state === 'object' && !Array.isArray(obj.state)) obj = obj.state as Record<string, unknown>
    else if ('warmPool' in obj && obj.warmPool && typeof obj.warmPool === 'object' && !Array.isArray(obj.warmPool)) obj = obj.warmPool as Record<string, unknown>
  }
  if (!obj || typeof obj !== 'object') {
    return <div className="text-sm text-[oklch(0.50_0.02_55)]">No pool data.</div>
  }

  const warmRaw = (obj.warm ?? obj.available ?? obj.poolSize ?? obj.warmCount ?? obj.active ?? obj.warmPools ?? null) as unknown
  const totalRaw = (obj.capacity ?? obj.total ?? obj.totalSize ?? obj.maxPoolSize ?? obj.size ?? null) as unknown
  const tsRaw = (obj.updatedAt ?? obj.timestamp ?? obj.updated ?? obj.lastUpdated ?? obj.time ?? null) as unknown

  let warm: number | null = warmRaw != null && warmRaw !== '' ? Number(warmRaw) : null
  if (warm != null && !Number.isFinite(warm)) warm = null
  let total: number | null = totalRaw != null && totalRaw !== '' ? Number(totalRaw) : null
  if (total != null && !Number.isFinite(total)) total = null

  // byType / counts / items
  const byTypeRaw = (obj.byType ?? obj.counts ?? obj.items ?? obj.pools ?? null) as unknown
  let badges: Array<{ name: string; count: number }> = []

  if (Array.isArray(byTypeRaw)) {
    badges = byTypeRaw
      .map((it) => {
        if (it && typeof it === 'object') {
          const r = it as Record<string, unknown>
          const name = String(r.type ?? r.gpuType ?? r.name ?? r.id ?? r.gpu ?? 'unknown')
          const c = r.count ?? r.warm ?? r.available ?? r.value ?? r.size ?? 0
          const n = Number(c)
          return { name, count: Number.isFinite(n) ? n : 0 }
        }
        if (typeof it === 'string') return { name: it, count: 1 }
        return null
      })
      .filter(Boolean) as Array<{ name: string; count: number }>
  } else if (byTypeRaw && typeof byTypeRaw === 'object' && !Array.isArray(byTypeRaw)) {
    const r = byTypeRaw as Record<string, unknown>
    badges = Object.entries(r).map(([k, v]) => ({ name: k, count: Number(v) || 0 }))
  }

  // if badges present but warm/total missing, derive totals
  if ((warm == null || total == null) && badges.length > 0) {
    const sum = badges.reduce((a, b) => a + b.count, 0)
    if (warm == null) warm = sum
    if (total == null) total = sum
  }

  const hasWarm = warm != null && warm > 0
  const ago = formatAgo(tsRaw)

  if (!hasWarm && badges.length === 0 && (warm == null || warm === 0)) {
    // check if any indication of warm pools
    const emptyWarm = warm === 0 || warm == null
    if (emptyWarm && badges.length === 0) {
      return (
        <div className="space-y-2">
          <div className="text-sm font-medium text-[oklch(0.21_0.015_55)]">Idle — No warm pools</div>
          {ago ? <div className="text-xs text-[oklch(0.50_0.02_55)]">Updated {ago}</div> : null}
        </div>
      )
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-mono text-lg font-medium tracking-tight text-[oklch(0.21_0.015_55)]">
          Warm {warm ?? '—'} / Total {total ?? '—'}
        </span>
        {ago ? <span className="text-xs text-[oklch(0.50_0.02_55)]">updated {ago}</span> : null}
      </div>
      {badges.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {badges.map((b) => (
            <Badge key={b.name} variant="outline" className="gap-1.5 bg-white font-mono text-xs font-normal">
              <span aria-hidden className="h-2 w-2 rounded-full bg-[oklch(0.62_0.07_145)]" />
              {b.name} <span aria-hidden="true">·</span> {b.count}
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  )
}

// ── QueueSummary ──

function QueueSummary({ data }: { data: unknown }) {
  let rec = getRecord(data)
  if (rec) {
    if ('queue' in rec && rec.queue && typeof rec.queue === 'object' && !Array.isArray(rec.queue)) rec = rec.queue as Record<string, unknown>
    else if ('state' in rec && rec.state && typeof rec.state === 'object' && !Array.isArray(rec.state)) rec = rec.state as Record<string, unknown>
  }
  if (!rec) return <div className="text-sm text-[oklch(0.50_0.02_55)]">No queue data.</div>

  const depthRaw = (rec.depth ?? rec.len ?? rec.queueDepth ?? rec.size ?? rec.length ?? rec.pending ?? rec.queueLength ?? null) as unknown
  // if queue is array
  let depth: number | null = null
  if (depthRaw != null && depthRaw !== '') {
    const n = Number(depthRaw)
    depth = Number.isFinite(n) ? n : null
  } else if (Array.isArray(rec.queue)) depth = rec.queue.length
  else if (Array.isArray(rec.jobs)) depth = rec.jobs.length
  else if (Array.isArray(rec.items)) depth = rec.items.length

  const p50Raw = (rec.p50 ?? rec.p50Ms ?? rec.p50Seconds ?? rec.latencyP50 ?? rec.waitP50 ?? null) as unknown
  const p95Raw = (rec.p95 ?? rec.p95Ms ?? rec.p95Seconds ?? rec.latencyP95 ?? rec.waitP95 ?? null) as unknown
  const etaRaw = (rec.eta ?? rec.etaSeconds ?? rec.etaMs ?? rec.estimatedWait ?? rec.waitTime ?? null) as unknown

  const fmtSec = (v: unknown): string | null => {
    if (v == null || v === '') return null
    const n = Number(v)
    if (!Number.isFinite(n)) return String(v)
    // assume seconds if < 10000, ms if large
    if (n > 10000) return `${Math.round(n / 1000)}s`
    if (n < 1 && n > 0) return `${(n * 1000).toFixed(0)}ms`
    return `${n}s`
  }

  if ((depth == null || depth === 0) && p50Raw == null && p95Raw == null && etaRaw == null) {
    // try to see if depth is 0 explicitly
    if (depth === 0) return <div className="text-sm text-[oklch(0.50_0.02_55)]">Idle — no queued jobs</div>
    // if no depth field at all, treat as idle if no metrics
    const hasAny = depth != null
    if (!hasAny) return <div className="text-sm text-[oklch(0.50_0.02_55)]">Idle — no queued jobs</div>
    if (depth === 0) return <div className="text-sm text-[oklch(0.50_0.02_55)]">Idle — no queued jobs</div>
  }

  if (depth === 0) {
    return <div className="text-sm text-[oklch(0.50_0.02_55)]">Idle — no queued jobs</div>
  }

  const p50 = fmtSec(p50Raw)
  const p95 = fmtSec(p95Raw)
  const eta = fmtSec(etaRaw)

  return (
    <div className="space-y-1.5">
      <div className="font-mono text-sm font-medium text-[oklch(0.21_0.015_55)]">
        Depth {depth ?? '—'}
        {p50 ? <span className="font-normal text-[oklch(0.21_0.015_55)]"> — p50 {p50}</span> : null}
        {p95 ? <span className="font-normal text-[oklch(0.50_0.02_55)]"> <span aria-hidden="true">·</span> p95 {p95}</span> : null}
      </div>
      {eta ? <div className="text-xs text-[oklch(0.50_0.02_55)]">ETA {eta}</div> : null}
      {depth == null && !p50 && !p95 ? <div className="text-sm text-[oklch(0.50_0.02_55)]">Idle — no queued jobs</div> : null}
    </div>
  )
}

// ── RuntimePills ──

function parseRuntimes(data: unknown): string[] {
  if (!data) return []
  if (Array.isArray(data)) {
    return data
      .map((v) => {
        if (typeof v === 'string') return v
        if (v && typeof v === 'object') {
          const r = v as Record<string, unknown>
          const s = r.runtime ?? r.name ?? r.id ?? r.type
          return s ? String(s) : null
        }
        return null
      })
      .filter(Boolean) as string[]
  }
  if (typeof data === 'object') {
    const rec = data as Record<string, unknown>
    const inner = (rec.runtimes ?? rec.data ?? rec.items ?? rec.list ?? null) as unknown
    if (Array.isArray(inner)) return parseRuntimes(inner)
    // wrapped envelope
    const unwrapped = unwrapDeep(data)
    if (Array.isArray(unwrapped)) return parseRuntimes(unwrapped)
    if (unwrapped && typeof unwrapped === 'object') {
      const r2 = unwrapped as Record<string, unknown>
      const inner2 = (r2.runtimes ?? r2.data ?? null) as unknown
      if (Array.isArray(inner2)) return parseRuntimes(inner2)
      // if object is map of runtime -> config, return keys
      const keys = Object.keys(r2)
      // heuristic: if keys look like runtime names and values are objects/booleans, treat keys as runtimes
      if (keys.length > 0 && keys.length < 20 && keys.every((k) => typeof k === 'string' && k.length < 30)) {
        // check if values are not primitive gpus etc? fallback to keys if no array found
        // but only if not containing typical envelope keys
        const envelopeKeys = new Set(['gpus', 'specs', 'catalog', 'data', 'runtimes', 'config', 'pool', 'queue'])
        const isEnvelope = keys.some((k) => envelopeKeys.has(k))
        if (!isEnvelope) return keys
      }
    }
  }
  return []
}

function RuntimePills({ data }: { data: unknown }) {
  const runtimes = parseRuntimes(data)
  if (runtimes.length === 0) return <div className="text-sm text-[oklch(0.50_0.02_55)]">No runtimes data.</div>
  return (
    <div className="flex flex-wrap gap-1.5">
      {runtimes.map((rt) => (
        <Badge key={rt} variant="outline" className="bg-white font-mono text-xs font-normal">
          {rt}
        </Badge>
      ))}
    </div>
  )
}

function ConfigSummary({ data }: { data: unknown }) {
  const rec = getRecord(data)
  let obj: Record<string, unknown> | null = rec
  if (obj) {
    if ('config' in obj && obj.config && typeof obj.config === 'object' && !Array.isArray(obj.config)) obj = obj.config as Record<string, unknown>
    else if ('dispatchConfig' in obj && obj.dispatchConfig && typeof obj.dispatchConfig === 'object') obj = obj.dispatchConfig as Record<string, unknown>
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    if (Array.isArray(data) && data.length > 0) {
      return <div className="text-xs text-[oklch(0.50_0.02_55)]">{data.length} entries</div>
    }
    return <div className="text-sm text-[oklch(0.50_0.02_55)]">No dispatch config.</div>
  }
  const keys = Object.keys(obj)
  if (keys.length === 0) return <div className="text-sm text-[oklch(0.50_0.02_55)]">No dispatch config.</div>
  // show pills for keys, with truncated values
  return (
    <div className="space-y-2">
      <div className="text-xs text-[oklch(0.50_0.02_55)]">{keys.length} keys</div>
      <div className="flex flex-wrap gap-1.5">
        {keys.slice(0, 12).map((k) => {
          const v = obj[k]
          const valStr = typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'boolean' ? String(v) : Array.isArray(v) ? `${v.length} items` : '…'
          const label = valStr.length > 20 ? `${k}: ${valStr.slice(0, 20)}…` : `${k}: ${valStr}`
          return (
            <Badge key={k} variant="outline" className="bg-white font-mono text-xs font-normal">
              {label}
            </Badge>
          )
        })}
      </div>
      {keys.length > 12 ? <div className="text-xs text-[oklch(0.50_0.02_55)]">+{keys.length - 12} more</div> : null}
    </div>
  )
}

function CapacitySummary({ data }: { data: unknown }) {
  let rec = getRecord(data)
  if (rec) {
    if ('capacity' in rec && rec.capacity && typeof rec.capacity === 'object' && !Array.isArray(rec.capacity)) rec = rec.capacity as Record<string, unknown>
    else if ('state' in rec && rec.state && typeof rec.state === 'object' && !Array.isArray(rec.state)) rec = rec.state as Record<string, unknown>
  }
  if (!rec) return <div className="text-sm text-[oklch(0.50_0.02_55)]">No capacity data.</div>

  const availRaw = (rec.available ?? rec.free ?? rec.availableCount ?? rec.freeCount ?? rec.stock ?? rec.count ?? null) as unknown
  const totalRaw = (rec.total ?? rec.capacity ?? rec.max ?? rec.size ?? rec.poolSize ?? null) as unknown
  const tsRaw = (rec.updatedAt ?? rec.timestamp ?? rec.updated ?? rec.lastUpdated ?? null) as unknown

  const avail = availRaw != null && availRaw !== '' ? Number(availRaw) : null
  const total = totalRaw != null && totalRaw !== '' ? Number(totalRaw) : null
  const ago = formatAgo(tsRaw)

  // per-second price if present on capacity (some APIs return price)
  const priceRaw = (rec.pricePerSecondCny ?? rec.price ?? rec.priceCnyPerHour ?? null) as unknown
  let priceBadge: string | null = null
  if (priceRaw != null && priceRaw !== '') {
    const n = Number(priceRaw)
    if (Number.isFinite(n)) {
      // reuse heuristic: if large assume per-hour
      const perSec = n >= 0.1 && rec.priceCnyPerHour != null ? n / 3600 : n >= 0.1 && rec.pricePerSecondCny == null && n > 1 ? n / 3600 : n
      priceBadge = `¥${perSec.toFixed(4)}/s`
    }
  }

  const hasNumbers = (avail != null && Number.isFinite(avail)) || (total != null && Number.isFinite(total))
  if (!hasNumbers) {
    // try to show something even if shape is different
    const keys = Object.keys(rec)
    if (keys.length === 0) return <div className="text-sm text-[oklch(0.50_0.02_55)]">No capacity data.</div>
    // fallback: show key count
    return (
      <div className="space-y-2">
        <div className="font-mono text-sm font-medium text-[oklch(0.21_0.015_55)]">Capacity data</div>
        <div className="text-xs text-[oklch(0.50_0.02_55)]">{keys.length} fields</div>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-medium text-[oklch(0.21_0.015_55)]">
          Available {avail ?? '—'} / Total {total ?? '—'}
        </span>
        {avail != null && Number.isFinite(avail) ? (
          <Badge variant="outline" className="gap-1.5 bg-white font-mono text-xs font-normal">
            <span aria-hidden className="h-2 w-2 rounded-full bg-[oklch(0.62_0.07_145)]" />
            {avail} free
          </Badge>
        ) : null}
        {priceBadge ? (
          <Badge variant="outline" className="bg-white font-mono text-xs font-normal">
            {priceBadge}
          </Badge>
        ) : null}
      </div>
      {ago ? <div className="text-xs text-[oklch(0.50_0.02_55)]">Updated {ago}</div> : null}
    </div>
  )
}

// ── Main ──

export function GpuCatalog() {
  const { activeOrgId } = useOrg()
  const [gpuType, setGpuType] = useState('')
  const [sortKey, setSortKey] = useState<'price' | 'memory' | 'type' | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  const catalog = useQuery({
    queryKey: ['gpu-catalog', activeOrgId],
    queryFn: () => apiFetch<{ gpus: GpuType[] }>('/gpu/catalog', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const capacity = useQuery({
    queryKey: ['gpu-capacity', gpuType, activeOrgId],
    queryFn: () => apiFetch<unknown>(`/gpu/capacity/${gpuType}`, { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId && gpuType !== '' && gpuType !== '—',
  })

  const dispatchRuntimes = useQuery({
    queryKey: ['dispatch-runtimes', activeOrgId],
    queryFn: () => apiFetch<unknown>('/dispatch/runtimes', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const dispatchConfig = useQuery({
    queryKey: ['dispatch-config', activeOrgId],
    queryFn: () => apiFetch<unknown>('/dispatch/config', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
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

  if (!activeOrgId) {
    return (
      <div className="space-y-6 pb-20">
        <Card className="border-dashed bg-[oklch(0.98_0.012_75)] shadow-none">
          <CardContent className="p-6">
            <div className="text-sm text-[oklch(0.50_0.02_55)]">Select an organization to view GPU catalog.</div>
          </CardContent>
        </Card>
      </div>
    )
  }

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

  useEffect(() => {
    if (gpuType !== '') return
    if (gpus.length === 0) return
    const first = gpus.map((g) => gpuId(g)).find((id) => id !== '—')
    if (first) setGpuType(first)
  }, [gpus, gpuType])

  const capacitySelectDisabled = catalog.isLoading || gpus.length === 0

  const sortedGpus = useMemo(() => {
    if (!sortKey) return gpus
    const copy = [...gpus]
    copy.sort((a, b) => {
      let av: number | string = ''
      let bv: number | string = ''
      if (sortKey === 'price') {
        const pa = gpuPriceParts(a).numericPerSec
        const pb = gpuPriceParts(b).numericPerSec
        av = pa ?? Number.POSITIVE_INFINITY
        bv = pb ?? Number.POSITIVE_INFINITY
      } else if (sortKey === 'type') {
        av = gpuId(a)
        bv = gpuId(b)
      } else if (sortKey === 'memory') {
        // parse memory to MB for sorting
        const ma = gpuMemoryLabel(a)
        const mb = gpuMemoryLabel(b)
        const parseMb = (s: string) => {
          if (s === '—') return Number.POSITIVE_INFINITY
          const m = s.match(/([\d.]+)\s*(GB|MB)/)
          if (!m) return Number.POSITIVE_INFINITY
          const n = Number(m[1])
          return m[2] === 'GB' ? n * 1024 : n
        }
        av = parseMb(ma)
        bv = parseMb(mb)
      }
      if (av < bv) return sortDir === 'asc' ? -1 : 1
      if (av > bv) return sortDir === 'asc' ? 1 : -1
      return 0
    })
    return copy
  }, [gpus, sortKey, sortDir])

  const handlePriceSort = () => {
    if (sortKey !== 'price') {
      setSortKey('price')
      setSortDir('asc')
    } else if (sortDir === 'asc') {
      setSortDir('desc')
    } else {
      setSortKey(null)
      setSortDir('asc')
    }
  }

  const priceSortIndicator = sortKey !== 'price' ? '↕' : sortDir === 'asc' ? '▲' : '▼'

  return (
    <div className="space-y-6 pb-20">
      {/* Header — hierarchical */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col">
          <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-[1.1] tracking-[-0.02em] text-[oklch(0.21_0.015_55)]">
            GPU Catalog
          </h1>
          <p className="mt-1 text-xs tracking-[0.02em] text-[oklch(0.50_0.02_55)]">算力市场 <span aria-hidden="true">·</span> 按秒计费</p>
        </div>
        <Badge variant="outline" className="shrink-0 border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] font-mono text-xs text-[oklch(0.21_0.015_55)]">
          {count} types
        </Badge>
      </div>

      {/* Band 1 — primary 2-col */}
      <div className="grid gap-6 lg:grid-cols-[1.65fr_1fr]">
        {/* Catalog */}
        <Card aria-labelledby="catalog-title">
          <CardHeader>
            <CardTitle id="catalog-title">Available GPUs</CardTitle>
            <CardDescription className="break-words">
              Available types in org — per-second billing <span aria-hidden="true">·</span> capacity live below. Select a row to check capacity.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {catalog.isLoading ? (
              <div className="text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
            ) : catalog.isError ? (
              <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm break-words text-[oklch(0.50_0.02_55)]">
                <div>{errorMessage(catalog.error)}</div>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => void catalog.refetch()}>
                  Retry
                </Button>
              </div>
            ) : gpus.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
                No GPUs available <span aria-hidden="true">·</span> 暂无算力
              </div>
            ) : (
              <div className="space-y-3">
                <div className="overflow-x-auto rounded-xl border border-[oklch(0.92_0.01_75)]">
                  <table className="w-full text-left text-xs">
                    <caption className="sr-only">GPU catalog — ids, memory, price per second, availability</caption>
                    <thead className="bg-[oklch(0.98_0.012_75)] text-[oklch(0.50_0.02_55)]">
                      <tr>
                        <th scope="col" className="px-3 py-2 font-mono text-xs font-medium tracking-wide">
                          GPU Type
                        </th>
                        <th scope="col" className="px-3 py-2 font-mono text-xs font-medium tracking-wide">
                          Memory
                        </th>
                        <th scope="col" className="px-3 py-2 font-mono text-xs font-medium tracking-wide">
                          <button
                            type="button"
                            onClick={handlePriceSort}
                            className="inline-flex items-center gap-1 rounded px-1 py-0.5 font-mono text-xs font-medium tracking-wide text-[oklch(0.50_0.02_55)] hover:text-[oklch(0.21_0.015_55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)]"
                            aria-label="Sort by price per second"
                          >
                            ¥/s (CNY) <span aria-hidden className="text-[10px]">{priceSortIndicator}</span>
                          </button>
                        </th>
                        <th scope="col" className="px-3 py-2 font-mono text-xs font-medium tracking-wide">
                          Available
                        </th>
                        <th scope="col" className="px-3 py-2 font-mono text-xs font-medium tracking-wide">
                          <span className="sr-only">Action</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[oklch(0.92_0.01_75)] bg-white">
                      {sortedGpus.map((g, idx) => {
                        const anyG = g as unknown as Record<string, unknown>
                        const id = gpuId(g)
                        const key = id !== '—' ? String(anyG.id ?? anyG.type ?? id) : `row-${idx}`
                        const selected = id === gpuType && id !== '—'
                        const price = gpuPriceParts(g)
                        return (
                          <tr
                            key={key}
                            title="Select"
                            onClick={() => {
                              if (id !== '—') setGpuType(id)
                            }}
                            className={
                              selected
                                ? 'cursor-pointer bg-[oklch(0.58_0.14_35/0.06)] ring-1 ring-inset ring-[oklch(0.58_0.14_35/0.12)]'
                                : 'cursor-pointer hover:bg-[oklch(0.98_0.012_75)]/60'
                            }
                          >
                            <td className="px-3 py-2 font-mono text-xs font-medium break-words text-[oklch(0.21_0.015_55)]">{id}</td>
                            <td className="px-3 py-2 font-mono text-xs break-words text-[oklch(0.21_0.015_55)]">{gpuMemoryLabel(g)}</td>
                            <td className="px-3 py-2 font-mono text-xs">
                              <span className="flex flex-col">
                                <span className="font-medium text-[oklch(0.21_0.015_55)]">{price.perSecText}</span>
                                {price.perHourText ? <span className="text-[10px] text-[oklch(0.50_0.02_55)]">{price.perHourText}</span> : null}
                              </span>
                            </td>
                            <td className="px-3 py-2 font-mono text-xs break-words text-[oklch(0.50_0.02_55)]">{gpuAvailableLabel(g)}</td>
                            <td className="px-3 py-2 text-right">
                              {selected ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 px-2 text-xs"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    void capacity.refetch()
                                  }}
                                >
                                  Check
                                </Button>
                              ) : (
                                <span className="text-xs text-[oklch(0.50_0.02_55)] opacity-0 group-hover:opacity-100">—</span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                {catalog.data ? <RawJson data={catalog.data} /> : null}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Live Capacity */}
        <Card aria-labelledby="capacity-title">
          <CardHeader>
            <CardTitle id="capacity-title">Live Capacity</CardTitle>
            <CardDescription className="break-words">Free/total for selected type in this org — updated live.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
              <div className="min-w-0 flex-1">
                <Label htmlFor="gpu-type-select" className="text-xs font-medium tracking-[0.02em] text-[oklch(0.50_0.02_55)]">
                  GPU Type
                </Label>
                <Select
                  id="gpu-type-select"
                  value={gpuType}
                  onChange={(e) => setGpuType(e.target.value)}
                  className="mt-1 w-full overflow-hidden font-mono text-xs lg:w-48"
                  disabled={capacitySelectDisabled}
                >
                  {gpus.length > 0 ? (
                    gpus
                      .filter((g) => gpuId(g) !== '—')
                      .map((g) => {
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
              <Button
                variant="default"
                size="sm"
                className="w-full lg:w-auto lg:shrink-0"
                onClick={() => void capacity.refetch()}
                disabled={!gpuType || gpuType === '—' || capacity.isFetching}
              >
                {capacity.isFetching ? 'Checking…' : 'Check capacity'}
              </Button>
            </div>

            {capacity.isLoading || capacity.isFetching ? (
              <div className="text-sm text-[oklch(0.50_0.02_55)]">Loading capacity…</div>
            ) : capacity.isError ? (
              <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm break-words text-[oklch(0.50_0.02_55)]">
                <div>{errorMessage(capacity.error)}</div>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => void capacity.refetch()}>
                  Retry
                </Button>
              </div>
            ) : capacity.data ? (
              <div>
                <CapacitySummary data={capacity.data} />
                <RawJson data={capacity.data} />
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
                Select a GPU type and query capacity.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Band 2 — diagnostics paper-warm */}
      <section
        aria-labelledby="diagnostics-heading"
        className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 lg:p-5"
      >
        <h2 id="diagnostics-heading" className="sr-only">
          Diagnostics
        </h2>
        <p className="mb-4 text-xs tracking-[0.02em] text-[oklch(0.50_0.02_55)]">
          Runtimes, warm pool, queue — typed summary above, raw JSON collapsed below.
        </p>
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Dispatch */}
          <div className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-white p-4">
            <div className="mb-3 font-mono text-xs font-medium tracking-wide text-[oklch(0.50_0.02_55)]">Dispatch</div>
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 text-xs font-medium tracking-[0.02em] text-[oklch(0.50_0.02_55)]">Runtimes</div>
                {dispatchRuntimes.isLoading ? (
                  <div className="text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
                ) : dispatchRuntimes.isError ? (
                  <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3 text-sm break-words text-[oklch(0.50_0.02_55)]">
                    <div>{errorMessage(dispatchRuntimes.error)}</div>
                    <Button variant="outline" size="sm" className="mt-2" onClick={() => void dispatchRuntimes.refetch()}>
                      Retry
                    </Button>
                  </div>
                ) : dispatchRuntimes.data ? (
                  <>
                    <RuntimePills data={dispatchRuntimes.data} />
                    <RawJson data={dispatchRuntimes.data} />
                  </>
                ) : (
                  <div className="text-sm text-[oklch(0.50_0.02_55)]">No runtimes data.</div>
                )}
              </div>
              <div className="border-t border-[oklch(0.92_0.01_75)] pt-4">
                <div className="mb-1.5 text-xs font-medium tracking-[0.02em] text-[oklch(0.50_0.02_55)]">Configuration</div>
                {dispatchConfig.isLoading ? (
                  <div className="text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
                ) : dispatchConfig.isError ? (
                  <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3 text-sm break-words text-[oklch(0.50_0.02_55)]">
                    <div>{errorMessage(dispatchConfig.error)}</div>
                    <Button variant="outline" size="sm" className="mt-2" onClick={() => void dispatchConfig.refetch()}>
                      Retry
                    </Button>
                  </div>
                ) : dispatchConfig.data ? (
                  <>
                    <ConfigSummary data={dispatchConfig.data} />
                    <RawJson data={dispatchConfig.data} />
                  </>
                ) : (
                  <div className="text-sm text-[oklch(0.50_0.02_55)]">No dispatch config.</div>
                )}
              </div>
            </div>
          </div>

          {/* Pool */}
          <div className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-white p-4">
            <div className="mb-3 font-mono text-xs font-medium tracking-wide text-[oklch(0.50_0.02_55)]">Pool</div>
            {pool.isLoading ? (
              <div className="text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
            ) : pool.isError ? (
              <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3 text-sm break-words text-[oklch(0.50_0.02_55)]">
                <div>{errorMessage(pool.error)}</div>
                <Button variant="outline" size="sm" className="mt-2" onClick={() => void pool.refetch()}>
                  Retry
                </Button>
              </div>
            ) : pool.data ? (
              <>
                <PoolSummary data={pool.data} />
                <RawJson data={pool.data} />
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3 text-sm text-[oklch(0.50_0.02_55)]">
                No pool state.
              </div>
            )}
          </div>

          {/* Queue */}
          <div className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-white p-4">
            <div className="mb-3 font-mono text-xs font-medium tracking-wide text-[oklch(0.50_0.02_55)]">Queue</div>
            {queue.isLoading ? (
              <div className="text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
            ) : queue.isError ? (
              <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3 text-sm break-words text-[oklch(0.50_0.02_55)]">
                <div>{errorMessage(queue.error)}</div>
                <Button variant="outline" size="sm" className="mt-2" onClick={() => void queue.refetch()}>
                  Retry
                </Button>
              </div>
            ) : queue.data ? (
              <>
                <QueueSummary data={queue.data} />
                <RawJson data={queue.data} />
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3 text-sm text-[oklch(0.50_0.02_55)]">
                No queue state.
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

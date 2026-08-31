import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label, Select } from '@/components/ui/input'
import { JsonViewer } from '@/components/JsonViewer'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { TerminalCard, TerminalCardDark } from '@/components/blueprint/TerminalCard'
import type { GpuType } from '@/types/api'

function gpuId(g: unknown): string {
  const r = g as Record<string, unknown>
  const v = (r.id ?? r.type ?? r.gpuType ?? r.name) as unknown
  return v != null ? String(v) : '—'
}

function gpuMemoryLabel(g: unknown): string {
  const r = g as Record<string, unknown>
  const memGB = r.memoryGB as unknown
  const vramMb = r.vramMb as unknown
  if (memGB != null && memGB !== '') {
    const n = Number(memGB)
    return Number.isFinite(n) ? `${n} GB` : String(memGB)
  }
  if (vramMb != null && vramMb !== '') {
    const n = Number(vramMb)
    return Number.isFinite(n) ? `${n} MB` : String(vramMb)
  }
  const fallback = r.memoryGB ?? r.memory ?? r.vram ?? r.vramMb
  if (fallback != null && fallback !== '') {
    const n = Number(fallback)
    if (Number.isFinite(n)) return n < 256 ? `${n} GB` : `${n} MB`
    return String(fallback)
  }
  const mem = r.memory as unknown
  const vram = r.vram as unknown
  if (mem != null && mem !== '') return String(mem)
  if (vram != null && vram !== '') return String(vram)
  return '—'
}

function gpuPriceUnified(g: unknown): { text: string; perHour: number | null } {
  const r = g as Record<string, unknown>
  const perSec = r.pricePerSecondCny as unknown
  const perHour = (r.priceCnyPerHour ?? r.pricePerHour ?? r.priceHourly) as unknown
  const price = r.price as unknown
  if (perSec != null && perSec !== '') {
    const n = Number(perSec)
    if (!Number.isFinite(n)) return { text: `¥${String(perSec)}`, perHour: null }
    return { text: `¥${(n * 3600).toFixed(2)}/h`, perHour: n * 3600 }
  }
  if (perHour != null && perHour !== '') {
    const n = Number(perHour)
    if (!Number.isFinite(n)) return { text: `¥${String(perHour)}`, perHour: null }
    return { text: `¥${n.toFixed(2)}/h`, perHour: n }
  }
  if (price != null && price !== '') {
    const n = Number(price)
    if (!Number.isFinite(n)) return { text: `¥${String(price)}`, perHour: null }
    if (n < 0.1) return { text: `¥${(n * 3600).toFixed(2)}/h`, perHour: n * 3600 }
    return { text: `¥${n.toFixed(2)}/h`, perHour: n }
  }
  return { text: '—', perHour: null }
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
  return `${Math.round(min / 60)}h ago`
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return `${err.code}: ${err.message}`
  if (err instanceof Error) return err.message
  return 'Failed to load'
}

function PoolSummary({ data }: { data: unknown }) {
  const env = (data as Record<string, unknown> | null) ?? null
  let obj: Record<string, unknown> | null = env
  if (obj) {
    const pool = obj.pool as Record<string, unknown> | undefined
    const state = obj.state as Record<string, unknown> | undefined
    const warmPool = obj.warmPool as Record<string, unknown> | undefined
    if (pool && typeof pool === 'object' && !Array.isArray(pool)) obj = pool
    else if (state && typeof state === 'object' && !Array.isArray(state)) obj = state
    else if (warmPool && typeof warmPool === 'object' && !Array.isArray(warmPool)) obj = warmPool
  }
  if (!obj || typeof obj !== 'object') return <div className="text-sm text-[#A1A1AA]">No pool data.</div>

  const warm = Number(obj.warm ?? obj.available ?? obj.poolSize ?? obj.warmCount ?? obj.active) || null
  const total = Number(obj.capacity ?? obj.total ?? obj.totalSize ?? obj.maxPoolSize ?? obj.size) || null
  const warmNum = warm != null && Number.isFinite(warm) ? warm : null
  const totalNum = total != null && Number.isFinite(total) ? total : null
  const ago = formatAgo(obj.updatedAt ?? obj.timestamp ?? obj.updated ?? obj.lastUpdated)
  const byTypeRaw = (obj.byType ?? obj.counts ?? obj.items ?? obj.pools) as unknown
  let badges: Array<{ name: string; count: number }> = []
  if (Array.isArray(byTypeRaw)) {
    badges = (byTypeRaw as unknown[])
      .map((it) => {
        if (it && typeof it === 'object') {
          const r = it as Record<string, unknown>
          const name = String(r.type ?? r.gpuType ?? r.name ?? r.id ?? 'unknown')
          const c = Number(r.count ?? r.warm ?? r.available ?? r.value ?? 0)
          return { name, count: Number.isFinite(c) ? c : 0 }
        }
        if (typeof it === 'string') return { name: it, count: 1 }
        return null
      })
      .filter(Boolean) as Array<{ name: string; count: number }>
  } else if (byTypeRaw && typeof byTypeRaw === 'object') {
    badges = Object.entries(byTypeRaw as Record<string, unknown>).map(([k, v]) => ({ name: k, count: Number(v) || 0 }))
  }
  let warmFinal = warmNum
  let totalFinal = totalNum
  if ((warmFinal == null || totalFinal == null) && badges.length) {
    const sum = badges.reduce((a, b) => a + b.count, 0)
    if (warmFinal == null) warmFinal = sum
    if (totalFinal == null) totalFinal = sum
  }
  const hasWarm = warmFinal != null && warmFinal > 0
  if (!hasWarm && badges.length === 0) {
    return (
      <div className="space-y-2">
        <div className="text-sm font-medium text-[#FAFAFA]">Idle — No warm pools</div>
        {ago ? <div className="text-xs text-[#A1A1AA]">Updated {ago}</div> : null}
      </div>
    )
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-mono text-lg font-medium tracking-tight text-[#FAFAFA]">
          Warm {warmFinal ?? '—'} / Total {totalFinal ?? '—'}
        </span>
        {ago ? <span className="text-xs text-[#A1A1AA]">updated {ago}</span> : null}
      </div>
      {badges.length ? (
        <div className="flex flex-wrap gap-1.5">
          {badges.map((b) => (
            <Badge key={b.name} variant="outline" className="gap-1.5 bg-[#111113] font-mono text-xs font-normal">
              <span aria-hidden className="h-2 w-2 rounded-full bg-[#6366F1]" />
              {b.name} <span aria-hidden="true">·</span> {b.count}
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function QueueSummary({ data }: { data: unknown }) {
  const env = (data as Record<string, unknown> | null) ?? null
  let rec: Record<string, unknown> | null = env
  if (rec) {
    const q = rec.queue as Record<string, unknown> | undefined
    const s = rec.state as Record<string, unknown> | undefined
    if (q && typeof q === 'object' && !Array.isArray(q)) rec = q
    else if (s && typeof s === 'object' && !Array.isArray(s)) rec = s
  }
  if (!rec) return <div className="text-sm text-[#A1A1AA]">No queue data.</div>
  const depthRaw = (rec.depth ?? rec.len ?? rec.queueDepth ?? rec.size ?? rec.length ?? rec.pending) as unknown
  let depth: number | null = null
  if (depthRaw != null && depthRaw !== '') depth = Number(depthRaw)
  if (depth != null && !Number.isFinite(depth)) depth = null
  if (depth == null && Array.isArray(rec.queue)) depth = (rec.queue as unknown[]).length
  else if (depth == null && Array.isArray(rec.jobs)) depth = (rec.jobs as unknown[]).length
  const fmtSec = (v: unknown): string | null => {
    if (v == null || v === '') return null
    const n = Number(v)
    if (!Number.isFinite(n)) return String(v)
    if (n > 10000) return `${Math.round(n / 1000)}s`
    if (n > 0 && n < 1) return `${(n * 1000).toFixed(0)}ms`
    return `${n}s`
  }
  const p50 = fmtSec(rec.p50 ?? rec.p50Ms ?? rec.latencyP50)
  const p95 = fmtSec(rec.p95 ?? rec.p95Ms ?? rec.latencyP95)
  const eta = fmtSec(rec.eta ?? rec.etaSeconds ?? rec.estimatedWait)
  if ((depth == null || depth === 0) && !p50 && !p95 && !eta) {
    return <div className="text-sm text-[#A1A1AA]">Idle — no queued jobs</div>
  }
  if (depth === 0) return <div className="text-sm text-[#A1A1AA]">Idle — no queued jobs</div>
  return (
    <div className="space-y-1.5">
      <div className="font-mono text-sm font-medium text-[#FAFAFA]">
        Depth {depth ?? '—'}
        {p50 ? <span className="font-normal text-[#FAFAFA]"> — p50 {p50}</span> : null}
        {p95 ? (
          <span className="font-normal text-[#A1A1AA]">
            {' '}
            <span aria-hidden="true">·</span> p95 {p95}
          </span>
        ) : null}
      </div>
      {eta ? <div className="text-xs text-[#A1A1AA]">ETA {eta}</div> : null}
      {depth == null && !p50 && !p95 ? <div className="text-sm text-[#A1A1AA]">Idle — no queued jobs</div> : null}
    </div>
  )
}

function parseRuntimes(data: unknown): string[] {
  if (!data) return []
  if (Array.isArray(data)) {
    return (data as unknown[])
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
    const env = data as Record<string, unknown>
    if (env && typeof env === 'object') {
      const inner = (env.runtimes ?? env.data ?? env.items) as unknown
      if (Array.isArray(inner)) return parseRuntimes(inner)
      if (env.runtimes && Array.isArray(env.runtimes)) return parseRuntimes(env.runtimes)
      const keys = Object.keys(env)
      if (keys.length && keys.length < 20 && keys.every((k) => k.length < 30)) {
        const envelopeKeys: Record<string, true> = { gpus: true, specs: true, catalog: true, data: true, runtimes: true, config: true, pool: true, queue: true }
        if (!keys.some((k) => envelopeKeys[k])) return keys
      }
    }
    const rec = data as Record<string, unknown>
    const inner = (rec.runtimes ?? rec.data ?? rec.items) as unknown
    if (Array.isArray(inner)) return parseRuntimes(inner)
  }
  return []
}

function RuntimePills({ data }: { data: unknown }) {
  const runtimes = parseRuntimes(data)
  if (!runtimes.length) return <div className="text-sm text-[#A1A1AA]">No runtimes data.</div>
  return (
    <div className="flex flex-wrap gap-1.5">
      {runtimes.map((rt) => (
        <Badge key={rt} variant="outline" className="bg-[#111113] font-mono text-xs font-normal">
          {rt}
        </Badge>
      ))}
    </div>
  )
}

function ConfigSummary({ data }: { data: unknown }) {
  const env = (data as Record<string, unknown> | null) ?? null
  let obj: Record<string, unknown> | null = env
  if (obj) {
    const cfg = obj.config as Record<string, unknown> | undefined
    const dc = obj.dispatchConfig as Record<string, unknown> | undefined
    if (cfg && typeof cfg === 'object' && !Array.isArray(cfg)) obj = cfg
    else if (dc && typeof dc === 'object') obj = dc
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    if (Array.isArray(data) && (data as unknown[]).length) return <div className="text-xs text-[#A1A1AA]">{(data as unknown[]).length} entries</div>
    return <div className="text-sm text-[#A1A1AA]">No dispatch config.</div>
  }
  const keys = Object.keys(obj)
  if (!keys.length) return <div className="text-sm text-[#A1A1AA]">No dispatch config.</div>
  return (
    <div className="space-y-2">
      <div className="text-xs text-[#A1A1AA]">{keys.length} keys</div>
      <div className="flex flex-wrap gap-1.5">
        {keys.slice(0, 12).map((k) => {
          const v = obj[k]
          const valStr =
            typeof v === 'string'
              ? v
              : typeof v === 'number' || typeof v === 'boolean'
                ? String(v)
                : Array.isArray(v)
                  ? `${v.length} items`
                  : '…'
          const label = valStr.length > 20 ? `${k}: ${valStr.slice(0, 20)}…` : `${k}: ${valStr}`
          return (
            <Badge key={k} variant="outline" className="bg-[#111113] font-mono text-xs font-normal">
              {label}
            </Badge>
          )
        })}
      </div>
      {keys.length > 12 ? <div className="text-xs text-[#A1A1AA]">+{keys.length - 12} more</div> : null}
    </div>
  )
}

function CapacitySummary({ data }: { data: unknown }) {
  const env = (data as Record<string, unknown> | null) ?? null
  let rec: Record<string, unknown> | null = env
  if (rec) {
    const cap = rec.capacity as Record<string, unknown> | undefined
    const st = rec.state as Record<string, unknown> | undefined
    if (cap && typeof cap === 'object' && !Array.isArray(cap)) rec = cap
    else if (st && typeof st === 'object' && !Array.isArray(st)) rec = st
  }
  if (!rec) return <div className="text-sm text-[#A1A1AA]">No capacity data.</div>
  const avail = Number(rec.available ?? rec.free ?? rec.availableCount ?? rec.stock ?? rec.count) ?? null
  const availNum = Number.isFinite(avail as number) ? (avail as number) : null
  const total = Number(rec.total ?? rec.capacity ?? rec.max ?? rec.size ?? rec.poolSize) ?? null
  const totalNum = Number.isFinite(total as number) ? (total as number) : null
  const ago = formatAgo(rec.updatedAt ?? rec.timestamp)
  const priceRaw = (rec.pricePerSecondCny ?? rec.price ?? rec.priceCnyPerHour) as unknown
  let priceText: string | null = null
  if (priceRaw != null && priceRaw !== '') {
    const n = Number(priceRaw)
    if (Number.isFinite(n)) {
      const perHour = rec.pricePerSecondCny != null ? n * 3600 : n >= 0.1 && rec.pricePerSecondCny == null && n > 1 && rec.priceCnyPerHour == null ? n : n < 0.1 ? n * 3600 : n
      priceText = `¥${perHour.toFixed(2)}/h`
    }
  }
  const hasNumbers = (availNum != null && Number.isFinite(availNum)) || (totalNum != null && Number.isFinite(totalNum))
  if (!hasNumbers) {
    const keys = Object.keys(rec)
    if (!keys.length) return <div className="text-sm text-[#A1A1AA]">No capacity data.</div>
    return (
      <div className="space-y-2">
        <div className="font-mono text-sm font-medium text-[#FAFAFA]">Capacity data</div>
        <div className="text-xs text-[#A1A1AA]">{keys.length} fields</div>
      </div>
    )
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-medium text-[#FAFAFA]">
          Available {availNum ?? '—'} / Total {totalNum ?? '—'}
        </span>
        {availNum != null ? (
          <Badge variant="outline" className="gap-1.5 bg-[#111113] font-mono text-xs font-normal">
            <span aria-hidden className="h-2 w-2 rounded-full bg-[#6366F1]" />
            {availNum} free
          </Badge>
        ) : null}
        {priceText ? <Badge variant="outline" className="bg-[#111113] font-mono text-xs font-normal">{priceText}</Badge> : null}
      </div>
      {ago ? <div className="text-xs text-[#A1A1AA]">Updated {ago}</div> : null}
    </div>
  )
}

export function GpuCatalog() {
  const { activeOrgId } = useOrg()
  const [gpuType, setGpuType] = useState('')
  const [sortKey, setSortKey] = useState<'price' | 'memory' | 'type' | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [gpuTab, setGpuTab] = useState<'pool' | 'queue' | 'config' | 'capacity'>('pool')

  const catalog = useQuery({
    queryKey: ['gpu-catalog', activeOrgId],
    queryFn: (): Promise<GpuType[]> => apiFetch<GpuType[]>('/gpu/catalog', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })
  const capacity = useQuery({
    queryKey: ['gpu-capacity', gpuType, activeOrgId],
    queryFn: async (): Promise<Record<string, unknown> | null> => {
      const r = await apiFetch<{ capacity: Record<string, unknown> } | Record<string, unknown>>(`/gpu/capacity/${gpuType}`, { orgId: activeOrgId ?? undefined })
      if (r && typeof r === 'object' && 'capacity' in r) {
        const rec = r as Record<string, unknown>
        const cap = rec.capacity
        if (cap && typeof cap === 'object') return cap as Record<string, unknown>
      }
      return r as Record<string, unknown>
    },
    enabled: !!activeOrgId && gpuType !== '' && gpuType !== '—',
  })
  const dispatchRuntimes = useQuery({
    queryKey: ['dispatch-runtimes', activeOrgId],
    queryFn: async (): Promise<unknown> => {
      const r = await apiFetch<{ runtimes: unknown } | unknown>('/dispatch/runtimes', { orgId: activeOrgId ?? undefined })
      if (r && typeof r === 'object' && 'runtimes' in r) {
        const rec = r as Record<string, unknown>
        if (Array.isArray(rec.runtimes)) return rec.runtimes
      }
      return r as unknown
    },
    enabled: !!activeOrgId,
  })
  const dispatchConfig = useQuery({
    queryKey: ['dispatch-config', activeOrgId],
    queryFn: async (): Promise<Record<string, unknown> | null> => {
      const r = await apiFetch<{ config: Record<string, unknown> } | Record<string, unknown>>('/dispatch/config', { orgId: activeOrgId ?? undefined })
      if (r && typeof r === 'object' && 'config' in r) {
        const rec = r as Record<string, unknown>
        const cfg = rec.config
        if (cfg && typeof cfg === 'object') return cfg as Record<string, unknown>
      }
      return r as Record<string, unknown>
    },
    enabled: !!activeOrgId,
  })
  const pool = useQuery({
    queryKey: ['pool-state', activeOrgId],
    queryFn: async (): Promise<Record<string, unknown> | null> => {
      const r = await apiFetch<{ pool: Record<string, unknown> } | Record<string, unknown>>('/pool/state', { orgId: activeOrgId ?? undefined })
      if (r && typeof r === 'object' && 'pool' in r) {
        const rec = r as Record<string, unknown>
        const p = rec.pool
        if (p && typeof p === 'object') return p as Record<string, unknown>
      }
      return r as Record<string, unknown>
    },
    enabled: !!activeOrgId,
  })
  const queue = useQuery({
    queryKey: ['queue-state', activeOrgId],
    queryFn: async (): Promise<Record<string, unknown> | null> => {
      const r = await apiFetch<{ queue: Record<string, unknown> } | Record<string, unknown>>('/queue/state', { orgId: activeOrgId ?? undefined })
      if (r && typeof r === 'object' && 'queue' in r) {
        const rec = r as Record<string, unknown>
        const q = rec.queue
        if (q && typeof q === 'object') return q as Record<string, unknown>
      }
      return r as Record<string, unknown>
    },
    enabled: !!activeOrgId,
  })

  if (!activeOrgId) {
    return (
      <div className="space-y-6 pb-20">
        <div className="overflow-hidden border border-dashed border-[#222225] bg-[#000] p-6 text-center">
          <div className="font-mono text-xs text-[#A1A1AA]">Select an organization to view GPU catalog.</div>
        </div>
      </div>
    )
  }

  const gpus: GpuType[] = catalog.data ?? []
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
        av = gpuPriceUnified(a).perHour ?? Number.POSITIVE_INFINITY
        bv = gpuPriceUnified(b).perHour ?? Number.POSITIVE_INFINITY
      } else if (sortKey === 'type') {
        av = gpuId(a)
        bv = gpuId(b)
      } else if (sortKey === 'memory') {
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

  const handleSort = (key: string) => {
    const k = key as 'price' | 'memory' | 'type'
    if (sortKey !== k) {
      setSortKey(k)
      setSortDir('asc')
    } else if (sortDir === 'asc') {
      setSortDir('desc')
    } else {
      setSortKey(null)
      setSortDir('asc')
    }
  }

  const SizingNote = (
    <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#A1A1AA]">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-[#6366F1]" aria-hidden="true" />
        POST /sizing/plan
      </span>
      <span aria-hidden="true">·</span>
      <span>catalog → plan.gpuType / gpuCount / tp / pp</span>
      <span aria-hidden="true">·</span>
      <span className="text-[#FAFAFA]">size before spend</span>
    </div>
  )

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col">
          <h1 className="font-serif text-h1 font-bold leading-[1.1] text-[#FAFAFA]">GPU Catalog</h1>
          <p className="mt-1 font-mono text-xs tabular-nums tracking-wide text-[#A1A1AA]">
            算力市场 <span aria-hidden="true">·</span> 按小时计费 <span aria-hidden="true">·</span> {count} types
          </p>
        </div>
        <Badge variant="outline" className="shrink-0 border-[#222225] bg-[#111113] font-mono text-xs tabular-nums text-[#FAFAFA]">
          {count} types
        </Badge>
      </div>

      {/* catalog + capacity inside light TerminalCard cell + BlueprintGrid */}
      <BlueprintGrid>
        <BlueprintGridCell className="p-0">
          <TerminalCard title="Available GPUs · sizing plan + catalog" subtitle="Available types in org — hourly billing, capacity live below. Select a row to check capacity." padded={false}>
            <div className="px-4 py-2.5 border-b border-[#222225] bg-[#111113]">{SizingNote}</div>
            {catalog.isLoading ? (
              <div className="p-4 font-mono text-xs text-[#A1A1AA]">Loading…</div>
            ) : catalog.isError ? (
              <div className="p-4">
                <div className="border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">{errorMessage(catalog.error)}</div>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => void catalog.refetch()}>
                  Retry
                </Button>
              </div>
            ) : gpus.length === 0 ? (
              <div className="border border-dashed border-[#222225] bg-[#000] p-4 font-mono text-xs text-[#A1A1AA]">No GPUs available <span aria-hidden="true">·</span> 暂无算力</div>
            ) : (
              <div>
                <div className="overflow-x-auto">
                  <table className="min-w-[720px] w-full text-left font-mono text-xs tabular-nums" aria-label="GPU catalog">
                    <caption className="sr-only">GPU catalog — types, VRAM, price per hour, availability</caption>
                    <thead className="bg-[#0a0a0a] text-[#FAFAFA] font-mono">
                      <tr className="border-b border-[#222225]">
                        {[
                          { id: 'type', label: 'GPU Type' },
                          { id: 'memory', label: 'VRAM' },
                          { id: 'price', label: 'Price' },
                          { id: 'available', label: 'Available' },
                        ].map((col) => {
                          const active = sortKey === col.id
                          return (
                            <th key={col.id} scope="col" className="whitespace-nowrap px-3 py-2.5 text-xs font-medium tracking-wide text-[#FAFAFA] font-mono">
                              <button
                                type="button"
                                onClick={() => handleSort(col.id)}
                                className="inline-flex items-center gap-1 rounded-sm px-1 py-0.5 font-mono text-xs tabular-nums tracking-wide text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
                              >
                                {col.label}
                                <span aria-hidden="true" className="text-[12px]">{active ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}</span>
                              </button>
                            </th>
                          )
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#222225] bg-[#111113]">
                      {sortedGpus.map((g, idx) => {
                        const id = gpuId(g)
                        const rowId = id !== '—' ? String((g as unknown as Record<string, unknown>).id ?? (g as unknown as Record<string, unknown>).type ?? id) : `row-${idx}`
                        const selected = rowId === gpuType
                        return (
                          <tr
                            key={rowId}
                            onClick={() => { if (id !== '—') setGpuType(id) }}
                            tabIndex={0}
                            role="button"
                            aria-selected={selected}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (id !== '—') setGpuType(id) } }}
                            className={
                              selected
                                ? 'bg-[#6366F1]/10 ring-1 ring-inset ring-[#6366F1]/15 cursor-pointer'
                                : 'bg-[#111113] hover:bg-[#0a0a0a] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-inset'
                            }
                          >
                            <td className="px-3 py-2.5 font-medium tabular-nums text-[#FAFAFA]">{gpuId(g)}</td>
                            <td className="px-3 py-2.5">
                              <span className="inline-flex flex-col">
                                <span className="font-mono text-sm font-semibold tabular-nums text-[#FAFAFA]">{gpuMemoryLabel(g)}</span>
                                <span className="font-mono text-xs tabular-nums text-[#A1A1AA]">显存</span>
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="inline-flex flex-col">
                                <span className="font-mono text-sm font-semibold tabular-nums text-[#FAFAFA]">{gpuPriceUnified(g).text}</span>
                                <span className="font-mono text-xs tabular-nums text-[#A1A1AA]">CNY</span>
                              </span>
                            </td>
                            <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-[#A1A1AA]">{gpuAvailableLabel(g)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                {/* raw payload preserves dark JsonViewer fallback via TerminalCardDark */}
                <div className="border-t border-[#222225] p-3 bg-[#111113]">
                  <TerminalCardDark className="p-0 overflow-hidden">
                    <div className="border-b border-white/10 px-3 py-2 font-mono text-xs tabular-nums text-white/70">Raw payload · dark fallback</div>
                    <div className="p-3">
                      <JsonViewer data={catalog.data} title="Raw response" defaultCollapsed collapsedLabel="debug" />
                    </div>
                  </TerminalCardDark>
                </div>
              </div>
            )}
          </TerminalCard>
        </BlueprintGridCell>
        <BlueprintGridCell className="p-0">
          <TerminalCard title="Live Capacity" subtitle="Free/total for selected type in this org — updated live." padded={true}>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
              <div className="min-w-0 flex-1">
                <Label htmlFor="gpu-type-select" className="font-mono text-xs tabular-nums tracking-wide text-[#A1A1AA]">
                  GPU Type
                </Label>
                <Select
                  id="gpu-type-select"
                  value={gpuType}
                  onChange={(e) => setGpuType(e.target.value)}
                  className="mt-1 w-full overflow-hidden font-mono text-xs tabular-nums lg:w-48"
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
              <Button variant="default" size="sm" className="w-full lg:w-auto lg:shrink-0" onClick={() => void capacity.refetch()} disabled={!gpuType || gpuType === '—' || capacity.isFetching}>
                {capacity.isFetching ? 'Checking…' : 'Check capacity'}
              </Button>
            </div>

            {capacity.isLoading || capacity.isFetching ? (
              <div className="mt-3 font-mono text-xs tabular-nums text-[#A1A1AA]">Loading capacity…</div>
            ) : capacity.isError ? (
              <div className="mt-3">
                <div className="border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">{errorMessage(capacity.error)}</div>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => void capacity.refetch()}>
                  Retry
                </Button>
              </div>
            ) : capacity.data ? (
              <div className="mt-3 space-y-3">
                <CapacitySummary data={capacity.data} />
                <TerminalCardDark className="p-3">
                  <JsonViewer data={capacity.data} title="Raw capacity" defaultCollapsed />
                </TerminalCardDark>
              </div>
            ) : (
              <div className="mt-3 border border-dashed border-[#222225] bg-[#000] p-3 font-mono text-xs tabular-nums text-[#A1A1AA]">Select a GPU type and query capacity.</div>
            )}
          </TerminalCard>
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* diagnostics as tabs — Pool/Queue/Config/Capacity */}
      <div className="border border-[#222225] bg-[#000]">
        <div role="tablist" aria-label="GPU diagnostics" className="flex items-center gap-1 border-b border-[#222225] bg-[#111113] px-2 py-1">
          {([
            { id: 'pool', label: 'Pool' },
            { id: 'queue', label: 'Queue' },
            { id: 'config', label: 'Config' },
            { id: 'capacity', label: 'Capacity' },
          ] as const).map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={gpuTab === t.id}
              aria-controls={`gpu-panel-${t.id}`}
              id={`gpu-tab-${t.id}`}
              onClick={() => setGpuTab(t.id)}
              className={`inline-flex h-7 items-center rounded-full border px-3 font-mono text-xs font-medium tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] ${gpuTab === t.id ? 'border-[#6366F1] bg-[#6366F1] text-white' : 'border-[#222225] bg-[#111113] text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA]'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="p-4">
          {gpuTab === 'pool' ? (
            <div id="gpu-panel-pool" role="tabpanel" aria-labelledby="gpu-tab-pool" tabIndex={0}>
              {pool.isLoading ? (
                <div className="font-mono text-xs tabular-nums text-[#A1A1AA]">Loading…</div>
              ) : pool.isError ? (
                <div className="border border-dashed border-[#222225] bg-[#0a0a0a] p-3 font-mono text-xs tabular-nums text-[#A1A1AA]">
                  <div>{errorMessage(pool.error)}</div>
                  <Button variant="outline" size="sm" className="mt-2" onClick={() => void pool.refetch()}>
                    Retry
                  </Button>
                </div>
              ) : pool.data ? (
                <div className="space-y-2">
                  <PoolSummary data={pool.data} />
                  <TerminalCardDark className="p-2">
                    <JsonViewer data={pool.data} title="Raw pool" defaultCollapsed />
                  </TerminalCardDark>
                </div>
              ) : (
                <div className="border border-dashed border-[#222225] bg-[#0a0a0a] p-3 font-mono text-xs tabular-nums text-[#A1A1AA]">No pool state.</div>
              )}
            </div>
          ) : null}
          {gpuTab === 'queue' ? (
            <div id="gpu-panel-queue" role="tabpanel" aria-labelledby="gpu-tab-queue" tabIndex={0}>
              {queue.isLoading ? (
                <div className="font-mono text-xs tabular-nums text-[#A1A1AA]">Loading…</div>
              ) : queue.isError ? (
                <div className="border border-dashed border-[#222225] bg-[#0a0a0a] p-3 font-mono text-xs tabular-nums text-[#A1A1AA]">
                  <div>{errorMessage(queue.error)}</div>
                  <Button variant="outline" size="sm" className="mt-2" onClick={() => void queue.refetch()}>
                    Retry
                  </Button>
                </div>
              ) : queue.data ? (
                <div className="space-y-2">
                  <QueueSummary data={queue.data} />
                  <TerminalCardDark className="p-2">
                    <JsonViewer data={queue.data} title="Raw queue" defaultCollapsed />
                  </TerminalCardDark>
                </div>
              ) : (
                <div className="border border-dashed border-[#222225] bg-[#0a0a0a] p-3 font-mono text-xs tabular-nums text-[#A1A1AA]">No queue state.</div>
              )}
            </div>
          ) : null}
          {gpuTab === 'config' ? (
            <div id="gpu-panel-config" role="tabpanel" aria-labelledby="gpu-tab-config" tabIndex={0} className="space-y-4">
              <div>
                <div className="mb-1.5 font-mono text-xs tabular-nums tracking-wide text-[#A1A1AA]">Runtimes</div>
                {dispatchRuntimes.isLoading ? (
                  <div className="font-mono text-xs tabular-nums text-[#A1A1AA]">Loading…</div>
                ) : dispatchRuntimes.isError ? (
                  <div className="border border-dashed border-[#222225] bg-[#0a0a0a] p-3 font-mono text-xs tabular-nums text-[#A1A1AA]">
                    <div>{errorMessage(dispatchRuntimes.error)}</div>
                    <Button variant="outline" size="sm" className="mt-2" onClick={() => void dispatchRuntimes.refetch()}>
                      Retry
                    </Button>
                  </div>
                ) : dispatchRuntimes.data ? (
                  <div className="space-y-2">
                    <RuntimePills data={dispatchRuntimes.data} />
                    <TerminalCardDark className="p-2">
                      <JsonViewer data={dispatchRuntimes.data} title="Raw runtimes" defaultCollapsed />
                    </TerminalCardDark>
                  </div>
                ) : (
                  <div className="font-mono text-xs tabular-nums text-[#A1A1AA]">No runtimes data.</div>
                )}
              </div>
              <div className="border-t border-[#222225] pt-4">
                <div className="mb-1.5 font-mono text-xs tabular-nums tracking-wide text-[#A1A1AA]">Configuration</div>
                {dispatchConfig.isLoading ? (
                  <div className="font-mono text-xs tabular-nums text-[#A1A1AA]">Loading…</div>
                ) : dispatchConfig.isError ? (
                  <div className="border border-dashed border-[#222225] bg-[#0a0a0a] p-3 font-mono text-xs tabular-nums text-[#A1A1AA]">
                    <div>{errorMessage(dispatchConfig.error)}</div>
                    <Button variant="outline" size="sm" className="mt-2" onClick={() => void dispatchConfig.refetch()}>
                      Retry
                    </Button>
                  </div>
                ) : dispatchConfig.data ? (
                  <div className="space-y-2">
                    <ConfigSummary data={dispatchConfig.data} />
                    <TerminalCardDark className="p-2">
                      <JsonViewer data={dispatchConfig.data} title="Raw config" defaultCollapsed />
                    </TerminalCardDark>
                  </div>
                ) : (
                  <div className="font-mono text-xs tabular-nums text-[#A1A1AA]">No dispatch config.</div>
                )}
              </div>
            </div>
          ) : null}
          {gpuTab === 'capacity' ? (
            <div id="gpu-panel-capacity" role="tabpanel" aria-labelledby="gpu-tab-capacity" tabIndex={0}>
              {capacity.isLoading || capacity.isFetching ? (
                <div className="font-mono text-xs tabular-nums text-[#A1A1AA]">Loading capacity…</div>
              ) : capacity.isError ? (
                <div>
                  <div className="border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">{errorMessage(capacity.error)}</div>
                  <Button variant="outline" size="sm" className="mt-3" onClick={() => void capacity.refetch()}>
                    Retry
                  </Button>
                </div>
              ) : capacity.data ? (
                <div className="space-y-3">
                  <CapacitySummary data={capacity.data} />
                  <TerminalCardDark className="p-3">
                    <JsonViewer data={capacity.data} title="Raw capacity" defaultCollapsed />
                  </TerminalCardDark>
                </div>
              ) : (
                <div className="border border-dashed border-[#222225] bg-[#000] p-3 font-mono text-xs tabular-nums text-[#A1A1AA]">Select a GPU type and query capacity.</div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}

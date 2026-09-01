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
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatPrice } from '@/lib/format'
import { PageHeader } from '@/components/PageHeader'
import type { GpuType } from '@/types/api'
import type { Locale } from '@/i18n/config'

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

function gpuPriceUnified(g: unknown, locale: Locale = 'zh'): { text: string; perHour: number | null } {
  const r = g as Record<string, unknown>
  const perSec = r.pricePerSecondCny as unknown
  const perHour = (r.priceCnyPerHour ?? r.pricePerHour ?? r.priceHourly) as unknown
  const price = r.price as unknown
  if (perSec != null && perSec !== '') {
    const n = Number(perSec)
    if (!Number.isFinite(n)) return { text: `¥${String(perSec)}`, perHour: null }
    return { text: formatPrice(n * 3600, { per: 'h', locale }), perHour: n * 3600 }
  }
  if (perHour != null && perHour !== '') {
    const n = Number(perHour)
    if (!Number.isFinite(n)) return { text: `¥${String(perHour)}`, perHour: null }
    return { text: formatPrice(n, { per: 'h', locale }), perHour: n }
  }
  if (price != null && price !== '') {
    const n = Number(price)
    if (!Number.isFinite(n)) return { text: `¥${String(price)}`, perHour: null }
    if (n < 0.1) return { text: formatPrice(n * 3600, { per: 'h', locale }), perHour: n * 3600 }
    return { text: formatPrice(n, { per: 'h', locale }), perHour: n }
  }
  return { text: '—', perHour: null }
}

function gpuAvailableLabel(g: unknown, t?: (k: string, o?: Record<string, unknown>) => string): string {
  const r = g as Record<string, unknown>
  const a = (r.available ?? r.availableCount ?? r.count ?? r.capacity ?? r.stock ?? r.availableGpus) as unknown
  if (a == null || a === '') return '—'
  if (typeof a === 'boolean') return a ? (t ? t('common.yes', { defaultValue: 'Yes' }) : 'Yes') : (t ? t('common.no', { defaultValue: 'No' }) : 'No')
  return String(a)
}

function formatAgo(ts: unknown, t: (k: string, o?: any) => string): string | null {
  if (ts == null || ts === '') return null
  let d: Date | null = null
  if (typeof ts === 'number') {
    if (ts < 1e12 && ts > 1e9) d = new Date(ts * 1000)
    else if (ts < 1e10) return t('gpu.secondsAgo', { count: Math.round(ts) })
    else d = new Date(ts)
  } else if (typeof ts === 'string') {
    const n = Date.parse(ts)
    if (!Number.isNaN(n)) d = new Date(n)
    else {
      const num = Number(ts)
      if (Number.isFinite(num)) return formatAgo(num, t)
      return null
    }
  }
  if (!d) return null
  const diffMs = Date.now() - d.getTime()
  if (diffMs < 0) return t('gpu.justNow')
  const sec = Math.round(diffMs / 1000)
  if (sec < 60) return t('gpu.secondsAgo', { count: sec })
  const min = Math.round(sec / 60)
  if (min < 60) return t('gpu.minutesAgo', { count: min })
  return t('gpu.hoursAgo', { count: Math.round(min / 60) })
}

function errorMessage(err: unknown, t?: (k: string, o?: any) => string): string {
  if (err instanceof ApiError) return `${err.code}: ${err.message}`
  if (err instanceof Error) return err.message
  return t ? t('gpu.loadFailed') : 'Failed to load'
}

function PoolSummary({ data }: { data: unknown }) {
  const { t } = useTranslation()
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
  if (!obj || typeof obj !== 'object') return <div className="text-sm text-[#A1A1AA]">{t('gpu.noPoolData')}</div>

  const warm = Number(obj.warm ?? obj.available ?? obj.poolSize ?? obj.warmCount ?? obj.active) || null
  const total = Number(obj.capacity ?? obj.total ?? obj.totalSize ?? obj.maxPoolSize ?? obj.size) || null
  const warmNum = warm != null && Number.isFinite(warm) ? warm : null
  const totalNum = total != null && Number.isFinite(total) ? total : null
  const ago = formatAgo(obj.updatedAt ?? obj.timestamp ?? obj.updated ?? obj.lastUpdated, t)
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
        <div className="text-sm font-medium text-[#FAFAFA]">{t('gpu.idleNoWarmPools')}</div>
        {ago ? <div className="text-xs text-[#A1A1AA]">{t('gpu.updatedAgo', { ago })}</div> : null}
      </div>
    )
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-mono text-lg font-medium tracking-tight text-[#FAFAFA]">
          {t('gpu.warmTotal', { warm: warmFinal ?? '—', total: totalFinal ?? '—' })}
        </span>
        {ago ? <span className="text-xs text-[#A1A1AA]">{t('gpu.updatedAgo', { ago })}</span> : null}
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
  const { t } = useTranslation()
  const env = (data as Record<string, unknown> | null) ?? null
  let rec: Record<string, unknown> | null = env
  if (rec) {
    const q = rec.queue as Record<string, unknown> | undefined
    const s = rec.state as Record<string, unknown> | undefined
    if (q && typeof q === 'object' && !Array.isArray(q)) rec = q
    else if (s && typeof s === 'object' && !Array.isArray(s)) rec = s
  }
  if (!rec) return <div className="text-sm text-[#A1A1AA]">{t('gpu.noQueueData')}</div>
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
    return <div className="text-sm text-[#A1A1AA]">{t('gpu.idleNoQueuedJobs')}</div>
  }
  if (depth === 0) return <div className="text-sm text-[#A1A1AA]">{t('gpu.idleNoQueuedJobs')}</div>
  return (
    <div className="space-y-1.5">
      <div className="font-mono text-sm font-medium text-[#FAFAFA]">
        {t('gpu.depth', { depth: depth ?? '—' })}
        {p50 ? <span className="font-normal text-[#FAFAFA]"> — p50 {p50}</span> : null}
        {p95 ? (
          <span className="font-normal text-[#A1A1AA]">
            {' '}
            <span aria-hidden="true">·</span> p95 {p95}
          </span>
        ) : null}
      </div>
      {eta ? <div className="text-xs text-[#A1A1AA]">{t('gpu.eta', { eta })}</div> : null}
      {depth == null && !p50 && !p95 ? <div className="text-sm text-[#A1A1AA]">{t('gpu.idleNoQueuedJobs')}</div> : null}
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
  const { t } = useTranslation()
  const runtimes = parseRuntimes(data)
  if (!runtimes.length) return <div className="text-sm text-[#A1A1AA]">{t('gpu.noRuntimes')}</div>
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
  const { t } = useTranslation()
  const env = (data as Record<string, unknown> | null) ?? null
  let obj: Record<string, unknown> | null = env
  if (obj) {
    const cfg = obj.config as Record<string, unknown> | undefined
    const dc = obj.dispatchConfig as Record<string, unknown> | undefined
    if (cfg && typeof cfg === 'object' && !Array.isArray(cfg)) obj = cfg
    else if (dc && typeof dc === 'object') obj = dc
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    if (Array.isArray(data) && (data as unknown[]).length) return <div className="text-xs text-[#A1A1AA]">{t('gpu.entries', { count: (data as unknown[]).length })}</div>
    return <div className="text-sm text-[#A1A1AA]">{t('gpu.noDispatchConfig')}</div>
  }
  const keys = Object.keys(obj)
  if (!keys.length) return <div className="text-sm text-[#A1A1AA]">{t('gpu.noDispatchConfig')}</div>
  return (
    <div className="space-y-2">
      <div className="text-xs text-[#A1A1AA]">{t('gpu.keys', { count: keys.length })}</div>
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
      {keys.length > 12 ? <div className="text-xs text-[#A1A1AA]">{t('gpu.more', { count: keys.length - 12 })}</div> : null}
    </div>
  )
}

function CapacitySummary({ data }: { data: unknown }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const env = (data as Record<string, unknown> | null) ?? null
  let rec: Record<string, unknown> | null = env
  if (rec) {
    const cap = rec.capacity as Record<string, unknown> | undefined
    const st = rec.state as Record<string, unknown> | undefined
    if (cap && typeof cap === 'object' && !Array.isArray(cap)) rec = cap
    else if (st && typeof st === 'object' && !Array.isArray(st)) rec = st
  }
  if (!rec) return <div className="text-sm text-[#A1A1AA]">{t('gpu.noCapacity')}</div>
  const avail = Number(rec.available ?? rec.free ?? rec.availableCount ?? rec.stock ?? rec.count) ?? null
  const availNum = Number.isFinite(avail as number) ? (avail as number) : null
  const total = Number(rec.total ?? rec.capacity ?? rec.max ?? rec.size ?? rec.poolSize) ?? null
  const totalNum = Number.isFinite(total as number) ? (total as number) : null
  const ago = formatAgo(rec.updatedAt ?? rec.timestamp, t)
  const priceRaw = (rec.pricePerSecondCny ?? rec.price ?? rec.priceCnyPerHour) as unknown
  let priceText: string | null = null
  if (priceRaw != null && priceRaw !== '') {
    const n = Number(priceRaw)
    if (Number.isFinite(n)) {
      const perHour = rec.pricePerSecondCny != null ? n * 3600 : n >= 0.1 && rec.pricePerSecondCny == null && n > 1 && rec.priceCnyPerHour == null ? n : n < 0.1 ? n * 3600 : n
      priceText = formatPrice(perHour, { per: 'h', locale })
    }
  }
  const hasNumbers = (availNum != null && Number.isFinite(availNum)) || (totalNum != null && Number.isFinite(totalNum))
  if (!hasNumbers) {
    const keys = Object.keys(rec)
    if (!keys.length) return <div className="text-sm text-[#A1A1AA]">{t('gpu.noCapacity')}</div>
    return (
      <div className="space-y-2">
        <div className="font-mono text-sm font-medium text-[#FAFAFA]">{t('gpu.capacityData')}</div>
        <div className="text-xs text-[#A1A1AA]">{t('gpu.fields', { count: keys.length })}</div>
      </div>
    )
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-medium text-[#FAFAFA]">
          {t('gpu.availableTotal', { available: availNum ?? '—', total: totalNum ?? '—' })}
        </span>
        {availNum != null ? (
          <Badge variant="outline" className="gap-1.5 bg-[#111113] font-mono text-xs font-normal">
            <span aria-hidden className="h-2 w-2 rounded-full bg-[#6366F1]" />
            {t('gpu.free', { count: availNum })}
          </Badge>
        ) : null}
        {priceText ? <Badge variant="outline" className="bg-[#111113] font-mono text-xs font-normal">{priceText}</Badge> : null}
      </div>
      {ago ? <div className="text-xs text-[#A1A1AA]">{t('gpu.updatedAgo', { ago })}</div> : null}
    </div>
  )
}

export function GpuCatalog() {
  const { t } = useTranslation()
  const { locale } = useLocale()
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
          <div className="font-mono text-xs text-[#A1A1AA]">{t('gpu.selectOrg')}</div>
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
        av = gpuPriceUnified(a, locale).perHour ?? Number.POSITIVE_INFINITY
        bv = gpuPriceUnified(b, locale).perHour ?? Number.POSITIVE_INFINITY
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
  }, [gpus, sortKey, sortDir, locale])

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
      <span>{t('gpu.sizingNote.catalog')}</span>
      <span aria-hidden="true">·</span>
      <span className="text-[#FAFAFA]">{t('gpu.sizingNote.sizeBeforeSpend')}</span>
    </div>
  )

  return (
    <div className="space-y-6 pb-20">
      <PageHeader
        titleKey="gpu.title"
        descriptionKey="gpu.billingPerHour"
        descriptionParams={{ count }}
        actions={
          <Badge variant="outline" className="shrink-0 border-[#222225] bg-[#111113] font-mono text-xs tabular-nums text-[#FAFAFA]">
            {t('gpu.typesCount', { count })}
          </Badge>
        }
      />

      {/* catalog + capacity inside light TerminalCard cell + BlueprintGrid */}
      <BlueprintGrid>
        <BlueprintGridCell className="p-0">
          <TerminalCard title={t('gpu.availableGpusTitle')} subtitle={t('gpu.availableGpusSubtitle')} padded={false}>
            <div className="px-4 py-2.5 border-b border-[#222225] bg-[#111113]">{SizingNote}</div>
            {catalog.isLoading ? (
              <div className="p-4 font-mono text-xs text-[#A1A1AA]">{t('gpu.loading')}</div>
            ) : catalog.isError ? (
              <div className="p-4">
                <div className="border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">{errorMessage(catalog.error, t)}</div>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => void catalog.refetch()}>{t('common.retry')}</Button>
              </div>
            ) : gpus.length === 0 ? (
              <div className="border border-dashed border-[#222225] bg-[#000] p-4 font-mono text-xs text-[#A1A1AA]">{t('gpu.noGpusFull')}</div>
            ) : (
              <div>
                <div className="overflow-x-auto">
                  <table className="min-w-[720px] w-full text-left font-mono text-xs tabular-nums" aria-label={t('gpu.gpuCatalogAria')}>
                    <caption className="sr-only">{t('gpu.table.caption')}</caption>
                    <thead className="bg-[#0a0a0a] text-[#FAFAFA] font-mono">
                      <tr className="border-b border-[#222225]">
                        {[
                          { id: 'type', label: t('gpu.table.gpuType') },
                          { id: 'memory', label: t('gpu.table.vram') },
                          { id: 'price', label: t('gpu.table.price') },
                          { id: 'available', label: t('gpu.table.available') },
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
                                <span className="font-mono text-xs tabular-nums text-[#A1A1AA]">{t('gpu.vram')}</span>
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="inline-flex flex-col">
                                <span className="font-mono text-sm font-semibold tabular-nums text-[#FAFAFA]">{gpuPriceUnified(g, locale).text}</span>
                                <span className="font-mono text-xs tabular-nums text-[#A1A1AA]">{t('gpu.cny')}</span>
                              </span>
                            </td>
                            <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-[#A1A1AA]">{gpuAvailableLabel(g, t)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                {/* raw payload preserves dark JsonViewer fallback via TerminalCardDark */}
                <div className="border-t border-[#222225] p-3 bg-[#111113]">
                  <TerminalCardDark className="p-0 overflow-hidden">
                    <div className="border-b border-white/10 px-3 py-2 font-mono text-xs tabular-nums text-white/70">{t('gpu.rawPayloadDark')}</div>
                    <div className="p-3">
                      <JsonViewer data={catalog.data} title={t('gpu.rawResponse')} defaultCollapsed collapsedLabel={t('gpu.debug')} />
                    </div>
                  </TerminalCardDark>
                </div>
              </div>
            )}
          </TerminalCard>
        </BlueprintGridCell>
        <BlueprintGridCell className="p-0">
          <TerminalCard title={t('gpu.liveCapacityTitle')} subtitle={t('gpu.liveCapacitySubtitle')} padded={true}>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
              <div className="min-w-0 flex-1">
                <Label htmlFor="gpu-type-select" className="font-mono text-xs tabular-nums tracking-wide text-[#A1A1AA]">
                  {t('gpu.gpuTypeLabel')}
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
                {capacity.isFetching ? t('gpu.checking') : t('gpu.checkCapacity')}
              </Button>
            </div>

            {capacity.isLoading || capacity.isFetching ? (
              <div className="mt-3 font-mono text-xs tabular-nums text-[#A1A1AA]">{t('gpu.loadingCapacity')}</div>
            ) : capacity.isError ? (
              <div className="mt-3">
                <div className="border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">{errorMessage(capacity.error, t)}</div>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => void capacity.refetch()}>{t('common.retry')}</Button>
              </div>
            ) : capacity.data ? (
              <div className="mt-3 space-y-3">
                <CapacitySummary data={capacity.data} />
                <TerminalCardDark className="p-3">
                  <JsonViewer data={capacity.data} title={t('gpu.rawCapacity')} defaultCollapsed />
                </TerminalCardDark>
              </div>
            ) : (
              <div className="mt-3 border border-dashed border-[#222225] bg-[#000] p-3 font-mono text-xs tabular-nums text-[#A1A1AA]">{t('gpu.selectGpuAndQuery')}</div>
            )}
          </TerminalCard>
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* diagnostics as tabs — Pool/Queue/Config/Capacity */}
      <div className="border border-[#222225] bg-[#000]">
        <div role="tablist" aria-label={t('gpu.diagnosticsAria')} className="flex items-center gap-1 border-b border-[#222225] bg-[#111113] px-2 py-1">
          {([
            { id: 'pool', label: t('gpu.tabs.pool') },
            { id: 'queue', label: t('gpu.tabs.queue') },
            { id: 'config', label: t('gpu.tabs.config') },
            { id: 'capacity', label: t('gpu.tabs.capacity') },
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
                <div className="font-mono text-xs tabular-nums text-[#A1A1AA]">{t('gpu.loading')}</div>
              ) : pool.isError ? (
                <div className="border border-dashed border-[#222225] bg-[#0a0a0a] p-3 font-mono text-xs tabular-nums text-[#A1A1AA]">
                  <div>{errorMessage(pool.error, t)}</div>
                  <Button variant="outline" size="sm" className="mt-2" onClick={() => void pool.refetch()}>{t('common.retry')}</Button>
                </div>
              ) : pool.data ? (
                <div className="space-y-2">
                  <PoolSummary data={pool.data} />
                  <TerminalCardDark className="p-2">
                    <JsonViewer data={pool.data} title={t('gpu.rawPool')} defaultCollapsed />
                  </TerminalCardDark>
                </div>
              ) : (
                <div className="border border-dashed border-[#222225] bg-[#0a0a0a] p-3 font-mono text-xs tabular-nums text-[#A1A1AA]">{t('gpu.noPoolState')}</div>
              )}
            </div>
          ) : null}
          {gpuTab === 'queue' ? (
            <div id="gpu-panel-queue" role="tabpanel" aria-labelledby="gpu-tab-queue" tabIndex={0}>
              {queue.isLoading ? (
                <div className="font-mono text-xs tabular-nums text-[#A1A1AA]">{t('gpu.loading')}</div>
              ) : queue.isError ? (
                <div className="border border-dashed border-[#222225] bg-[#0a0a0a] p-3 font-mono text-xs tabular-nums text-[#A1A1AA]">
                  <div>{errorMessage(queue.error, t)}</div>
                  <Button variant="outline" size="sm" className="mt-2" onClick={() => void queue.refetch()}>{t('common.retry')}</Button>
                </div>
              ) : queue.data ? (
                <div className="space-y-2">
                  <QueueSummary data={queue.data} />
                  <TerminalCardDark className="p-2">
                    <JsonViewer data={queue.data} title={t('gpu.rawQueue')} defaultCollapsed />
                  </TerminalCardDark>
                </div>
              ) : (
                <div className="border border-dashed border-[#222225] bg-[#0a0a0a] p-3 font-mono text-xs tabular-nums text-[#A1A1AA]">{t('gpu.noQueueState')}</div>
              )}
            </div>
          ) : null}
          {gpuTab === 'config' ? (
            <div id="gpu-panel-config" role="tabpanel" aria-labelledby="gpu-tab-config" tabIndex={0} className="space-y-4">
              <div>
                <div className="mb-1.5 font-mono text-xs tabular-nums tracking-wide text-[#A1A1AA]">{t('gpu.runtimes')}</div>
                {dispatchRuntimes.isLoading ? (
                  <div className="font-mono text-xs tabular-nums text-[#A1A1AA]">{t('gpu.loading')}</div>
                ) : dispatchRuntimes.isError ? (
                  <div className="border border-dashed border-[#222225] bg-[#0a0a0a] p-3 font-mono text-xs tabular-nums text-[#A1A1AA]">
                    <div>{errorMessage(dispatchRuntimes.error, t)}</div>
                    <Button variant="outline" size="sm" className="mt-2" onClick={() => void dispatchRuntimes.refetch()}>{t('common.retry')}</Button>
                  </div>
                ) : dispatchRuntimes.data ? (
                  <div className="space-y-2">
                    <RuntimePills data={dispatchRuntimes.data} />
                    <TerminalCardDark className="p-2">
                      <JsonViewer data={dispatchRuntimes.data} title={t('gpu.rawRuntimes')} defaultCollapsed />
                    </TerminalCardDark>
                  </div>
                ) : (
                  <div className="font-mono text-xs tabular-nums text-[#A1A1AA]">{t('gpu.noRuntimes')}</div>
                )}
              </div>
              <div className="border-t border-[#222225] pt-4">
                <div className="mb-1.5 font-mono text-xs tabular-nums tracking-wide text-[#A1A1AA]">{t('gpu.configuration')}</div>
                {dispatchConfig.isLoading ? (
                  <div className="font-mono text-xs tabular-nums text-[#A1A1AA]">{t('gpu.loading')}</div>
                ) : dispatchConfig.isError ? (
                  <div className="border border-dashed border-[#222225] bg-[#0a0a0a] p-3 font-mono text-xs tabular-nums text-[#A1A1AA]">
                    <div>{errorMessage(dispatchConfig.error, t)}</div>
                    <Button variant="outline" size="sm" className="mt-2" onClick={() => void dispatchConfig.refetch()}>{t('common.retry')}</Button>
                  </div>
                ) : dispatchConfig.data ? (
                  <div className="space-y-2">
                    <ConfigSummary data={dispatchConfig.data} />
                    <TerminalCardDark className="p-2">
                      <JsonViewer data={dispatchConfig.data} title={t('gpu.rawConfig')} defaultCollapsed />
                    </TerminalCardDark>
                  </div>
                ) : (
                  <div className="font-mono text-xs tabular-nums text-[#A1A1AA]">{t('gpu.noDispatchConfig')}</div>
                )}
              </div>
            </div>
          ) : null}
          {gpuTab === 'capacity' ? (
            <div id="gpu-panel-capacity" role="tabpanel" aria-labelledby="gpu-tab-capacity" tabIndex={0}>
              {capacity.isLoading || capacity.isFetching ? (
                <div className="font-mono text-xs tabular-nums text-[#A1A1AA]">{t('gpu.loadingCapacity')}</div>
              ) : capacity.isError ? (
                <div>
                  <div className="border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">{errorMessage(capacity.error, t)}</div>
                  <Button variant="outline" size="sm" className="mt-3" onClick={() => void capacity.refetch()}>{t('common.retry')}</Button>
                </div>
              ) : capacity.data ? (
                <div className="space-y-3">
                  <CapacitySummary data={capacity.data} />
                  <TerminalCardDark className="p-3">
                    <JsonViewer data={capacity.data} title={t('gpu.rawCapacity')} defaultCollapsed />
                  </TerminalCardDark>
                </div>
              ) : (
                <div className="border border-dashed border-[#222225] bg-[#000] p-3 font-mono text-xs tabular-nums text-[#A1A1AA]">{t('gpu.selectGpuAndQuery')}</div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}

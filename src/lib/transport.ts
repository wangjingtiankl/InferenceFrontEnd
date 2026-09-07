// Private transport adapter — peels every observed backend envelope to canonical shape.
// Not for page import; pages consume via apiFetch (which uses peelEnvelope internally).
// Exported helpers are for contract tests only; future tickets will migrate callers to peeled result.
// Shapes covered (6+ variants across Models/Deployments/Training/Datasets/Quantization/ApiKeys/Observability/GpuCatalog):
//   bare T / T[],
//   { data: T } / { data: T[] },
//   { success, data: T } / { success, data: T[] },
//   { data: { data: T } } / { data: { data: T[] } },
//   { data: { data: { data: T } } } (defensive),
//   { key: T[] } / { data: { key: T[] } } / { success, data: { key: T[] } } / { data: { data: { key: T[] } } },
//   pagination wrappers { key: T[], total/pagination } / { data: T[], total } (array extracted, meta ignored)

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

// Generic envelope: peels outer { data } / { success, data } layers up to 4 deep.
// Returns innermost payload or original value if no envelope detected.
// Deterministic: only peels when `data` property exists and is not self-reference.
export function peelEnvelope<T>(raw: unknown): T {
  let cur: unknown = raw
  for (let i = 0; i < 4; i++) {
    if (!isRecord(cur)) break
    if (!('data' in cur)) break
    const d = (cur as Record<string, unknown>).data
    if (d === undefined || d === cur) break
    // Do not peel if data is null — treat as missing envelope
    if (d === null) break
    cur = d
  }
  return cur as T
}

// Array canonical: T[] from any observed wrapper.
// `key` is the domain collection key (e.g. 'models', 'deployments', 'datasets', 'keys', 'versions', 'items', 'gpus').
export function peelArray<T>(raw: unknown, key: string): T[] {
  if (raw == null) return []
  if (Array.isArray(raw)) return raw as T[]
  if (!isRecord(raw)) return []

  // direct key at top level (covers { key: T[] } and { key: T[], pagination/total } )
  const topVal = (raw as Record<string, unknown>)[key]
  if (Array.isArray(topVal)) return topVal as T[]

  // generic pagination where array is under `data` directly but top also has total
  // e.g. { data: T[], total: N } needs generic peeling outside; handle here via deep search below.

  let cur: unknown = raw
  for (let depth = 0; depth < 4; depth++) {
    if (!isRecord(cur) || !('data' in cur)) break
    const d = (cur as Record<string, unknown>).data
    if (d == null) break
    if (Array.isArray(d)) return d as T[]
    if (isRecord(d)) {
      const byKey = (d as Record<string, unknown>)[key]
      if (Array.isArray(byKey)) return byKey as T[]
      const nestedData = (d as Record<string, unknown>).data
      if (Array.isArray(nestedData)) return nestedData as T[]
      if (isRecord(nestedData)) {
        const innerByKey = (nestedData as Record<string, unknown>)[key]
        if (Array.isArray(innerByKey)) return innerByKey as T[]
        const innerData = (nestedData as Record<string, unknown>).data
        if (Array.isArray(innerData)) return innerData as T[]
        // one more level: { data: { data: { data: { key: T[] } } } }
        if (isRecord(innerData)) {
          const deepByKey = (innerData as Record<string, unknown>)[key]
          if (Array.isArray(deepByKey)) return deepByKey as T[]
        }
      }
    }
    cur = d
  }

  // fallback: if envelope unwraps to array directly (covers { success, data: T[] } where data already peeled)
  const unwrapped = peelEnvelope<unknown>(raw)
  if (Array.isArray(unwrapped)) return unwrapped as T[]
  if (isRecord(unwrapped) && Array.isArray((unwrapped as Record<string, unknown>)[key])) {
    return (unwrapped as Record<string, unknown>)[key] as T[]
  }

  return []
}

// Tries multiple keys in order (mirrors unwrapArray)
export function peelArrayMany<T>(raw: unknown, keys: string[]): T[] {
  if (raw == null) return []
  if (Array.isArray(raw)) return raw as T[]
  for (const k of keys) {
    const arr = peelArray<T>(raw, k)
    if (arr.length) return arr
  }
  const unwrapped = peelEnvelope<unknown>(raw)
  if (Array.isArray(unwrapped)) return unwrapped as T[]
  return []
}

// Singleton canonical: T | null from any observed wrapper.
// Handles bare { id, ... }, { key: T }, { data: T }, { data: { key: T } }, { data: { data: T } }, success wrappers.
export function peelOne<T extends object>(raw: unknown, key?: string): T | null {
  if (raw == null || typeof raw !== 'object') return null
  if (Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>

  // direct keyed at top
  if (key && r[key] != null && typeof r[key] === 'object' && !Array.isArray(r[key])) {
    return r[key] as T
  }

  // data-keyed or bare inside data (including success wrapper)
  if (r.data != null && typeof r.data === 'object' && !Array.isArray(r.data)) {
    const d = r.data as Record<string, unknown>
    if (key && d[key] != null && typeof d[key] === 'object' && !Array.isArray(d[key])) {
      return d[key] as T
    }
    if ('id' in d) return d as unknown as T
    // double-nested { data: { data: T } } where T has id
    if (d.data != null && typeof d.data === 'object' && !Array.isArray(d.data)) {
      const dd = d.data as Record<string, unknown>
      if ('id' in dd) return dd as unknown as T
      if (key && dd[key] != null && typeof dd[key] === 'object' && !Array.isArray(dd[key])) {
        return dd[key] as T
      }
      // triple: { data: { data: { data: T } } }
      if (dd.data != null && typeof dd.data === 'object' && !Array.isArray(dd.data) && 'id' in (dd.data as Record<string, unknown>)) {
        return dd.data as unknown as T
      }
      if (key && dd.data != null && typeof dd.data === 'object' && !Array.isArray(dd.data) && key in (dd.data as Record<string, unknown>)) {
        const deep = (dd.data as Record<string, unknown>)[key]
        if (deep != null && typeof deep === 'object') return deep as T
      }
    }
  }

  // bare singleton at top level (has id or lifecycleState hint)
  if ('id' in r) return r as unknown as T

  // fallback via generic envelope peel: if peelEnvelope yields object with id or keyed object
  const peeled = peelEnvelope<unknown>(raw)
  if (peeled != null && typeof peeled === 'object' && !Array.isArray(peeled)) {
    const pr = peeled as Record<string, unknown>
    if (key && pr[key] != null && typeof pr[key] === 'object' && !Array.isArray(pr[key])) return pr[key] as T
    if ('id' in pr) return pr as unknown as T
  }

  return null
}

// Pagination helper: returns items + optional total (meta ignored for canonical items)
export function peelPaginated<T>(raw: unknown, key: string): { items: T[]; total?: number } {
  const items = peelArray<T>(raw, key)
  let total: number | undefined
  if (isRecord(raw)) {
    const r = raw as Record<string, unknown>
    if (typeof r.total === 'number') total = r.total
    else if (typeof r.count === 'number') total = r.count
    else if (isRecord(r.data)) {
      const d = r.data as Record<string, unknown>
      if (typeof d.total === 'number') total = d.total
      else if (typeof d.count === 'number') total = d.count
    }
    if (total == null && isRecord(r.pagination) && typeof (r.pagination as Record<string, unknown>).total === 'number') {
      total = (r.pagination as Record<string, unknown>).total as number
    }
  }
  return { items, total }
}

// GPU catalog canonical: GET /gpu/catalog returns { catalog: { specs, offerings }, pricing }
// (spec list + per-type offering lists). Canonical entry merges the spec with the
// first (canonical) offering's per-GPU-hour price expressed per second.
export type GpuCatalogEntry = {
  id: string
  name: string
  vramMb: number
  pricePerSecondCny: number
}

export function peelGpuCatalog(raw: unknown): GpuCatalogEntry[] {
  // candidate positions for the {specs, offerings} object: raw itself, or raw.catalog
  const candidates: unknown[] = [raw]
  if (isRecord(raw)) {
    candidates.push((raw as Record<string, unknown>).catalog)
    const d = (raw as Record<string, unknown>).data
    if (isRecord(d)) {
      candidates.push(d)
      candidates.push((d as Record<string, unknown>).catalog)
    }
  }
  for (const cand of candidates) {
    if (!isRecord(cand)) continue
    const specs = (cand as Record<string, unknown>).specs
    if (!Array.isArray(specs)) continue
    const offerings = isRecord((cand as Record<string, unknown>).offerings)
      ? ((cand as Record<string, unknown>).offerings as Record<string, unknown>)
      : {}
    const out: GpuCatalogEntry[] = []
    for (const s of specs) {
      if (!isRecord(s)) continue
      const id = String((s as Record<string, unknown>).id ?? '')
      if (!id) continue
      const vramGb = (s as Record<string, unknown>).vramGb
      const vramMb = typeof vramGb === 'number' ? Math.round(vramGb * 1024) : 0
      // offerings[gpuType] = GpuOffering[] — first entry is the canonical price
      const offers = offerings[id]
      let pricePerSecondCny = 0
      if (Array.isArray(offers) && isRecord(offers[0])) {
        const perHour = (offers[0] as Record<string, unknown>).pricePerGpuHour
        if (typeof perHour === 'number' && Number.isFinite(perHour)) {
          pricePerSecondCny = perHour / 3600
        }
      }
      out.push({ id, name: String((s as Record<string, unknown>).name ?? id), vramMb, pricePerSecondCny })
    }
    if (out.length > 0) return out
  }
  return []
}

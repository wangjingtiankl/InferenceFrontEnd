// Resource module — GPU sourcing catalog (/gpu/catalog). React-free.
// Sole owner of GPU catalog shape knowledge: the wire is
// { catalog: { specs, offerings, lastRefreshedAt }, pricing } (real backend; the peeler's
// 'catalog' singleton exception returns the inner object) — the generic peeler returns the
// inner {specs, offerings} object and every consumer here works from that.
import { apiFetch } from '@/lib/api'

export const gpuKeys = {
  catalog: ['gpu-catalog'] as unknown[],
}

export type GpuCatalogEntry = {
  id: string
  name: string
  vramMb: number
  pricePerSecondCny: number
}

/** Inner catalog object needed verbatim by POST /sizing/plan / validate-override bodies
 *  (specs + offerings + lastRefreshedAt are part of the backend's gpuTypeCatalogSchema). */
export type GpuCatalogWire = { specs: Array<Record<string, unknown>>; offerings: Record<string, unknown> }

// GPU catalog canonical: candidate positions for the {specs, offerings} object are raw
// itself or raw.catalog (covers pre-peel raw shapes in tests + wrapped backends).
// Canonical entry merges the spec with the first (canonical) offering's per-GPU-hour
// price expressed per second.
export function peelGpuCatalog(raw: unknown): GpuCatalogEntry[] {
  const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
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

/** Flat entries for pickers/cards (Deployments select, GpuSelectCards, Training, Billing). */
export async function fetchGpuCatalogEntries(orgId: string): Promise<GpuCatalogEntry[]> {
  const raw = await apiFetch<unknown>('/gpu/catalog', { orgId })
  return peelGpuCatalog(raw)
}

/** Inner {specs, offerings, lastRefreshedAt} object, passed verbatim into sizing
 *  request bodies — stripping any key 400s the sizing call. */
export function fetchGpuCatalogObject(orgId: string): Promise<GpuCatalogWire> {
  return apiFetch<GpuCatalogWire>('/gpu/catalog', { orgId })
}

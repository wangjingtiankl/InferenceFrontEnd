// Resource module — GPU sourcing catalog (/gpu/catalog). React-free.
// Sole owner of GPU catalog shape knowledge: the post-envelope wire is
// { catalog: { specs, offerings, lastRefreshedAt }, pricing? } — fetchers dig
// .catalog explicitly and every consumer here works from that inner object.
// Tenant-wire offerings carry {spec, preemptible} only (issue 11 — upstream
// confidentiality): no providerId, no pricePerGpuHour. Tenant-facing cost figures
// come from plan units — costPreview.hourlyCostCny and POST /sizing/quote.
import { apiFetch } from '@/lib/api'

// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
export const gpuKeys = {
  all: (orgId: string | null) => ['gpu', orgId] as const,
  catalog: (orgId: string | null) => ['gpu', orgId, 'catalog'] as const,
}

export type GpuCatalogEntry = {
  id: string
  name: string
  vramMb: number
}

/** Inner catalog object needed verbatim by POST /sizing/plan / validate-override bodies
 *  (specs + offerings + lastRefreshedAt are part of the backend's gpuTypeCatalogSchema). */
export type GpuCatalogWire = { specs: Array<Record<string, unknown>>; offerings: Record<string, unknown> }

// GPU catalog canonical: candidate positions for the {specs, offerings} object are raw
// itself or raw.catalog (covers pre-peel raw shapes in tests + wrapped backends).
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
    const out: GpuCatalogEntry[] = []
    for (const s of specs) {
      if (!isRecord(s)) continue
      const id = String((s as Record<string, unknown>).id ?? '')
      if (!id) continue
      const vramGb = (s as Record<string, unknown>).vramGb
      const vramMb = typeof vramGb === 'number' ? Math.round(vramGb * 1024) : 0
      out.push({ id, name: String((s as Record<string, unknown>).name ?? id), vramMb })
    }
    if (out.length > 0) return out
  }
  return []
}

/** Flat entries for pickers/cards (Deployments select, GpuSelectCards, Training, Billing). */
export async function fetchGpuCatalogEntries(orgId: string): Promise<GpuCatalogEntry[]> {
  const w = await apiFetch<{ catalog: GpuCatalogWire }>('/gpu/catalog', { orgId })
  return peelGpuCatalog(w.catalog)
}

/** Inner {specs, offerings, lastRefreshedAt} object, passed verbatim into sizing
 *  request bodies — stripping any key 400s the sizing call. */
export async function fetchGpuCatalogObject(orgId: string): Promise<GpuCatalogWire> {
  return (await apiFetch<{ catalog: GpuCatalogWire }>('/gpu/catalog', { orgId })).catalog
}

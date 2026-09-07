import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { apiFetch } from '@/lib/api'
import { formatPrice } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { Badge } from '@/components/ui/badge'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'

type Props = {
  activeOrgId: string
  selectedGpuType?: string
  onSelect: (gpuType: string) => void
}

type GpuLike = {
  id?: string
  name?: string
  vramMb?: number
  vramGb?: number
  memoryGB?: number
  memory?: number
  vram?: number
  pricePerSecondCny?: number
  priceCnyPerHour?: number
  pricePerHour?: number
  priceHourly?: number
  price?: number
}

function toGpuList(raw: unknown): GpuLike[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw as GpuLike[]
  if (typeof raw === 'object' && raw !== null) {
    const o = raw as Record<string, unknown>
    // Real backend GET /gpu/catalog → { catalog: { specs, offerings }, pricing }
    const catalog = o.catalog
    if (catalog && typeof catalog === 'object' && !Array.isArray(catalog)) {
      const specs = (catalog as Record<string, unknown>).specs
      if (Array.isArray(specs)) return specs as GpuLike[]
    }
    if (Array.isArray(o.gpus)) return o.gpus as GpuLike[]
    if (Array.isArray(o.specs)) return o.specs as GpuLike[]
    if (Array.isArray(o.items)) return o.items as GpuLike[]
    if (Array.isArray(o.data)) return o.data as GpuLike[]
    // peel fallback: single array property
    const arrKey = Object.keys(o).find((k) => Array.isArray(o[k]))
    if (arrKey) return o[arrKey] as GpuLike[]
  }
  return []
}

function vramOf(g: GpuLike): number {
  if (typeof g.vramMb === 'number') return g.vramMb
  if (typeof g.vramGb === 'number') return g.vramGb * 1024
  const memGB = (g as Record<string, unknown>).memoryGB
  if (typeof memGB === 'number') return memGB * 1024
  if (typeof memGB === 'string' && memGB !== '') {
    const n = Number(memGB)
    if (Number.isFinite(n)) return n * 1024
  }
  const fallback = (g as Record<string, unknown>).memory ?? (g as Record<string, unknown>).vram
  if (fallback != null && (fallback as unknown) !== '') {
    const n = Number(fallback as number | string)
    if (Number.isFinite(n)) return n < 256 ? n * 1024 : n
  }
  return 0
}
function priceOf(g: GpuLike): number | null {
  if (typeof g.pricePerSecondCny === 'number') return g.pricePerSecondCny
  if (typeof g.priceCnyPerHour === 'number') return g.priceCnyPerHour / 3600
  if (typeof g.pricePerHour === 'number') return g.pricePerHour / 3600
  if (typeof g.priceHourly === 'number') return g.priceHourly / 3600
  if (typeof g.price === 'number') {
    // heuristic: price < 0.1 is per-second, else per-hour (matches original gpuPriceUnified)
    if (g.price < 0.1) return g.price
    return g.price / 3600
  }
  // string fallbacks
  const r = g as Record<string, unknown>
  const perSecStr = r.pricePerSecondCny
  if (typeof perSecStr === 'string' && perSecStr !== '') {
    const n = Number(perSecStr)
    if (Number.isFinite(n)) return n
  }
  const perHourKeys: Array<keyof GpuLike> = ['priceCnyPerHour', 'pricePerHour', 'priceHourly']
  for (const k of perHourKeys) {
    const v = r[k as string]
    if (typeof v === 'string' && v !== '') {
      const n = Number(v)
      if (Number.isFinite(n)) return n / 3600
    }
    if (typeof v === 'number') return v / 3600
  }
  const priceStr = r.price
  if (typeof priceStr === 'string' && priceStr !== '') {
    const n = Number(priceStr)
    if (Number.isFinite(n)) return n < 0.1 ? n : n / 3600
  }
  return null
}
function nameOf(g: GpuLike): string {
  return String(g.id ?? g.name ?? '—')
}

export function GpuSelectCards({ activeOrgId, selectedGpuType, onSelect }: Props) {
  const { t } = useTranslation()
  const { locale } = useLocale()

  const catalogQ = useQuery({
    queryKey: ['gpu-catalog', activeOrgId],
    queryFn: () => apiFetch<unknown>('/gpu/catalog', { orgId: activeOrgId }),
    enabled: !!activeOrgId,
    retry: 1,
  })

  const raw = catalogQ.data
  const gpus = toGpuList(raw)

  if (catalogQ.isLoading) {
    return (
      <BlueprintGrid cols={3} className="gap-px bg-enterprise-border">
        {[0, 1, 2].map((i) => (
          <BlueprintGridCell key={i} className="bg-enterprise-surface p-4 motion-safe:animate-pulse">
            <div className="h-16 rounded-none bg-enterprise-border" aria-hidden="true" />
          </BlueprintGridCell>
        ))}
      </BlueprintGrid>
    )
  }

  if (catalogQ.isError) {
    const msg = catalogQ.error instanceof Error ? catalogQ.error.message : String(catalogQ.error)
    const isCapacity = /NO_CAPACITY|503|PROVIDER_UNAVAILABLE/i.test(msg)
    return (
      <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-4">
        <p className="font-mono text-sm font-medium text-enterprise-text">{t('deployments.gpuSelect.tight')}</p>
        <p className="mt-1 font-mono text-sm leading-5 text-enterprise-muted">
          {isCapacity ? t('deployments.gpuSelect.tightCapacity') : t('deployments.gpuSelect.unavailable')}
        </p>
        {selectedGpuType ? (
          <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-enterprise-indigo bg-[#6366F1]/15 px-3 py-1 font-mono text-sm text-enterprise-indigo">
            <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo" aria-hidden="true" />
            {t('deployments.gpuSelect.recommendedIn', { name: selectedGpuType })}
          </div>
        ) : null}
      </div>
    )
  }

  if (!gpus.length) {
    return (
      <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-4">
        <p className="font-mono text-sm text-enterprise-muted">{t('deployments.gpuSelect.unavailable')}</p>
      </div>
    )
  }

  // pick recommended: selected or first
  const recommended = gpus.find((g) => nameOf(g) === selectedGpuType) ?? gpus[0]!
  const recName = nameOf(recommended)
  const recVram = vramOf(recommended)
  const recPrice = priceOf(recommended)
  const recPriceText = recPrice != null ? formatPrice(recPrice * 3600, { locale }) + t('deployments.gpuSelect.perHour') : '—'

  // human cards: cheap (cheapest), balanced (middle), fast (highest vram)
  const sortedByPrice = [...gpus].sort((a, b) => (priceOf(a) ?? Infinity) - (priceOf(b) ?? Infinity))
  const sortedByVram = [...gpus].sort((a, b) => vramOf(b) - vramOf(a))
  const cheap = sortedByPrice[0]
  const fast = sortedByVram[0]
  // balanced: median price
  const balanced = sortedByPrice[Math.floor(sortedByPrice.length / 2)] ?? sortedByPrice[0]

  const cards: Array<{ key: string; label: string; gpu: GpuLike }> = []
  if (cheap) cards.push({ key: 'cheap', label: t('deployments.gpuSelect.cardCheap'), gpu: cheap })
  if (balanced && cheap && fast && nameOf(balanced) !== nameOf(cheap) && nameOf(balanced) !== nameOf(fast)) cards.push({ key: 'balanced', label: t('deployments.gpuSelect.cardBalanced'), gpu: balanced })
  if (fast && cheap && balanced && nameOf(fast) !== nameOf(cheap) && nameOf(fast) !== nameOf(balanced)) cards.push({ key: 'fast', label: t('deployments.gpuSelect.cardFast'), gpu: fast })
  // dedup to 3
  const uniq: typeof cards = []
  const seen = new Set<string>()
  for (const c of cards) {
    const n = nameOf(c.gpu)
    if (!seen.has(n)) {
      seen.add(n)
      uniq.push(c)
    }
  }
  // ensure at most 3, if less than 3 fill with remaining gpus
  if (uniq.length < 3) {
    for (const g of gpus) {
      const n = nameOf(g)
      if (uniq.length >= 3) break
      if (!seen.has(n)) {
        seen.add(n)
        uniq.push({ key: `extra-${n}`, label: t('deployments.gpuSelect.cardExtra'), gpu: g })
      }
    }
  }

  const handleSelect = async (gpuType: string) => {
    onSelect(gpuType)
    // silent validate-override per plan
    try {
      await apiFetch('/sizing/validate-override', {
        orgId: activeOrgId,
        method: 'POST',
        body: JSON.stringify({ gpuType }),
      } as unknown as RequestInit & { orgId?: string })
    } catch {
      // silent
    }
  }

  return (
    <div className="space-y-3">
      <div className="rounded-none border border-enterprise-indigo bg-[#6366F1]/10 p-3">
        <div className="flex flex-wrap items-center gap-2 font-mono text-sm">
          <Badge variant="success" className="font-mono text-sm">{t('deployments.gpuSelect.recommended')}</Badge>
          <span className="font-medium text-enterprise-text">
            {t('deployments.gpuSelect.recommendedDetail', { name: recName, price: recPriceText })}
          </span>
          {recVram ? <span className="text-enterprise-muted">{recVram}MB</span> : null}
        </div>
        <p className="mt-1 font-mono text-sm leading-5 text-enterprise-muted">{t('deployments.gpuSelect.kept')}</p>
      </div>

      <BlueprintGrid cols={3} className="gap-px bg-enterprise-border">
        {uniq.slice(0, 3).map((c) => {
          const g = c.gpu
          const name = nameOf(g)
          const vram = vramOf(g)
          const price = priceOf(g)
          const priceHour = price != null ? formatPrice(price * 3600, { locale }) + t('deployments.gpuSelect.perHour') : '—'
          const isSelected = name === selectedGpuType
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => handleSelect(name)}
              className={`text-left p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${isSelected ? 'bg-[#6366F1]/15 border border-enterprise-indigo ring-1 ring-[#6366F1]/20' : 'bg-enterprise-surface border border-enterprise-border hover:border-enterprise-dim hover:bg-enterprise-raised'}`}
            >
              <div className="flex items-center gap-2">
                <span className={`inline-flex h-2 w-2 rounded-full ${isSelected ? 'bg-enterprise-indigo' : 'bg-[#71717a]'}`} aria-hidden="true" />
                <span className="font-mono text-sm font-semibold text-enterprise-text">{c.label}</span>
                {isSelected ? <Badge variant="default" className="ml-1 px-1.5 py-0 text-xs">{t('deployments.gpuSelect.selected')}</Badge> : null}
              </div>
              <div className="mt-2 font-mono text-sm font-medium text-enterprise-text">{name}</div>
              <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-sm text-enterprise-muted">
                {vram ? <span>{vram}MB</span> : null}
                <span>{priceHour}</span>
              </div>
              <div className="mt-2 font-mono text-sm leading-5 text-enterprise-subtle">
                {c.key === 'cheap' ? t('deployments.gpuSelect.cardCheapDesc') : c.key === 'balanced' ? t('deployments.gpuSelect.cardBalancedDesc') : c.key === 'fast' ? t('deployments.gpuSelect.cardFastDesc') : t('deployments.gpuSelect.cardExtra')}
              </div>
            </button>
          )
        })}
      </BlueprintGrid>

      <p className="font-mono text-sm leading-5 text-enterprise-subtle">{t('deployments.gpuSelect.hint')}</p>
    </div>
  )
}

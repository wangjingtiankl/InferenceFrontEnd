import { useTranslation } from 'react-i18next'
import { useOrgQuery } from '@/lib/queries'
import { gpuKeys, fetchGpuCatalogEntries, type GpuCatalogEntry } from '@/lib/resources/gpu'
import { validateOverride } from '@/lib/resources/sizing'
import { formatPrice } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { Badge } from '@/components/ui/badge'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'

type Props = {
  activeOrgId: string
  selectedGpuType?: string
  onSelect: (gpuType: string) => void
}

export function GpuSelectCards({ activeOrgId, selectedGpuType, onSelect }: Props) {
  const { t } = useTranslation()
  const { locale } = useLocale()

  const catalogQ = useOrgQuery(
    gpuKeys.catalog,
    (orgId) => fetchGpuCatalogEntries(orgId),
    { retry: 1 },
  )

  // Canonical catalog entries (id/vramMb/pricePerSecondCny) — shape knowledge
  // lives in @/lib/resources/gpu; the peeler's price comes from the offering's
  // per-GPU-hour ÷ 3600 (0 when the type has no offering → rendered as '—').
  const gpus: GpuCatalogEntry[] = catalogQ.data ?? []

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
  const recommended = gpus.find((g) => g.id === selectedGpuType) ?? gpus[0]!
  const recName = recommended.id
  const recVram = recommended.vramMb
  const recPrice = recommended.pricePerSecondCny > 0 ? recommended.pricePerSecondCny : null
  const recPriceText = recPrice != null ? formatPrice(recPrice * 3600, { locale }) + t('deployments.gpuSelect.perHour') : '—'

  // human cards: cheap (cheapest), balanced (middle), fast (highest vram)
  const sortedByPrice = [...gpus].sort((a, b) => a.pricePerSecondCny - b.pricePerSecondCny)
  const sortedByVram = [...gpus].sort((a, b) => b.vramMb - a.vramMb)
  const cheap = sortedByPrice[0]
  const fast = sortedByVram[0]
  // balanced: median price
  const balanced = sortedByPrice[Math.floor(sortedByPrice.length / 2)] ?? sortedByPrice[0]

  const cards: Array<{ key: string; label: string; gpu: GpuCatalogEntry }> = []
  if (cheap) cards.push({ key: 'cheap', label: t('deployments.gpuSelect.cardCheap'), gpu: cheap })
  if (balanced && cheap && fast && balanced.id !== cheap.id && balanced.id !== fast.id) cards.push({ key: 'balanced', label: t('deployments.gpuSelect.cardBalanced'), gpu: balanced })
  if (fast && cheap && balanced && fast.id !== cheap.id && fast.id !== balanced.id) cards.push({ key: 'fast', label: t('deployments.gpuSelect.cardFast'), gpu: fast })
  // dedup to 3
  const uniq: typeof cards = []
  const seen = new Set<string>()
  for (const c of cards) {
    if (!seen.has(c.gpu.id)) {
      seen.add(c.gpu.id)
      uniq.push(c)
    }
  }
  // ensure at most 3, if less than 3 fill with remaining gpus
  if (uniq.length < 3) {
    for (const g of gpus) {
      if (uniq.length >= 3) break
      if (!seen.has(g.id)) {
        seen.add(g.id)
        uniq.push({ key: `extra-${g.id}`, label: t('deployments.gpuSelect.cardExtra'), gpu: g })
      }
    }
  }

  const handleSelect = async (gpuType: string) => {
    onSelect(gpuType)
    // silent validate-override per plan
    try {
      await validateOverride(activeOrgId, { gpuType })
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
          const name = g.id
          const vram = g.vramMb
          const price = g.pricePerSecondCny > 0 ? g.pricePerSecondCny : null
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

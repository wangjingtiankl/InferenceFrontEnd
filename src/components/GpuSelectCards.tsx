import { useTranslation } from 'react-i18next'
import { useOrgQuery } from '@/lib/queries'
import { gpuKeys, fetchGpuCatalogEntries, type GpuCatalogEntry } from '@/lib/resources/gpu'
import { deploymentsKeys, fetchMeteredEligibility } from '@/lib/resources/deployments'
import { resolveGpuBand } from '@/lib/gpuBands'
import { formatPrice } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { Badge } from '@/components/ui/badge'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'

type Props = {
  selectedGpuType?: string
  onSelect: (gpuType: string) => void
}

export function GpuSelectCards({ selectedGpuType, onSelect }: Props) {
  const { t } = useTranslation()
  const { locale } = useLocale()

  const catalogQ = useOrgQuery(
    gpuKeys.catalog,
    (orgId) => fetchGpuCatalogEntries(orgId),
    { retry: 1 },
  )

  // ADR-0041: the card-hour window rule governs the metered path only, which is
  // operator-roster-gated — non-operators never see it. Fail closed while
  // loading/errored (same affordance the deploy wizard gates billingChoice on).
  const meteredAllowedQ = useOrgQuery(deploymentsKeys.meteredEligibility, (orgId) => fetchMeteredEligibility(orgId))
  const meteredAllowed = meteredAllowedQ.data ?? false

  // Canonical catalog entries (id/vramMb) — shape knowledge lives in
  // @/lib/resources/gpu. The tenant catalog carries no price fields (issue 11);
  // every offered card is priced at its capability band's published card-hour
  // rate, resolved from @/lib/gpuBands — never per card.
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
        <p className="text-sm font-medium text-enterprise-text">{t('deployments.gpuSelect.tight')}</p>
        <p className="mt-1 text-sm leading-5 text-enterprise-muted">
          {isCapacity ? t('deployments.gpuSelect.tightCapacity') : t('deployments.gpuSelect.unavailable')}
        </p>
        {selectedGpuType ? (
          <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-enterprise-indigo bg-enterprise-indigo/15 px-3 py-1 text-sm text-enterprise-indigo">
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
        <p className="text-sm text-enterprise-muted">{t('deployments.gpuSelect.unavailable')}</p>
      </div>
    )
  }

  // pick recommended: selected or first
  const recommended = gpus.find((g) => g.id === selectedGpuType) ?? gpus[0]!
  const recName = recommended.id
  const recVram = recommended.vramMb
  const recBand = resolveGpuBand(recName, recVram)

  // human cards: cheap (smallest VRAM), balanced (median), fast (largest VRAM).
  // The tenant catalog has no per-card price, so VRAM is the size proxy — the
  // card's band rate is what it actually bills (resolved per card below).
  const sortedByVram = [...gpus].sort((a, b) => a.vramMb - b.vramMb)
  const cheap = sortedByVram[0]
  const fast = sortedByVram[sortedByVram.length - 1]
  // balanced: median vram
  const balanced = sortedByVram[Math.floor(sortedByVram.length / 2)] ?? sortedByVram[0]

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

  const handleSelect = (gpuType: string) => {
    onSelect(gpuType)
  }

  return (
    <div className="space-y-3">
      <div className="rounded-none border border-enterprise-indigo bg-enterprise-indigo/10 p-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge variant="success" className="text-sm">{t('deployments.gpuSelect.recommended')}</Badge>
          <span className="font-medium text-enterprise-text">
            {t('deployments.gpuSelect.recommendedDetail', { name: recName })}
          </span>
          {recVram ? <span className="font-mono text-enterprise-muted">{recVram}MB</span> : null}
          {meteredAllowed && recBand ? (
            <span className="font-mono text-enterprise-muted">
              {t('pricing.band', { band: recBand.key })} {formatPrice(recBand.rateCnyPerCardHour, { locale })}{t('pricing.rateUnit')}
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-sm leading-5 text-enterprise-muted">{t('deployments.gpuSelect.kept')}</p>
      </div>

      {/* Card-hour window rule (ADR-0036) — metered-only, operator-gated (ADR-0041). */}
      {meteredAllowed ? (
        <p className="text-sm leading-5 text-enterprise-muted">{t('pricing.billingRule')}</p>
      ) : null}

      <BlueprintGrid cols={3} className="gap-px bg-enterprise-border">
        {uniq.slice(0, 3).map((c) => {
          const g = c.gpu
          const name = g.id
          const vram = g.vramMb
          const band = resolveGpuBand(name, vram)
          const isSelected = name === selectedGpuType
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => handleSelect(name)}
              className={`text-left p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${isSelected ? 'bg-enterprise-indigo/15 border border-enterprise-indigo shadow-[inset_0_0_0_1px_rgb(var(--enterprise-indigo-solid)/0.2)]' : 'bg-enterprise-surface border border-enterprise-border hover:border-enterprise-dim hover:bg-enterprise-raised'}`}
            >
              <div className="flex items-center gap-2">
                <span className={`inline-flex h-2 w-2 rounded-full ${isSelected ? 'bg-enterprise-indigo' : 'bg-enterprise-dim'}`} aria-hidden="true" />
                <span className="text-sm font-semibold text-enterprise-text">{c.label}</span>
                {isSelected ? <Badge variant="default" className="ml-1 px-1.5 py-0 text-xs">{t('deployments.gpuSelect.selected')}</Badge> : null}
              </div>
              <div className="mt-2 font-mono text-sm font-medium text-enterprise-text">{name}</div>
              <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-sm text-enterprise-muted">
                {vram ? <span>{vram}MB</span> : null}
                {meteredAllowed && band ? <Badge variant="outline" className="px-1.5 py-0 text-xs">{t('pricing.band', { band: band.key })}</Badge> : null}
              </div>
              {meteredAllowed && band ? (
                <div className="mt-1 font-mono text-sm font-medium text-enterprise-text">
                  {formatPrice(band.rateCnyPerCardHour, { locale })}{t('pricing.rateUnit')}
                </div>
              ) : null}
              <div className="mt-2 text-sm leading-5 text-enterprise-subtle">
                {c.key === 'cheap' ? t('deployments.gpuSelect.cardCheapDesc') : c.key === 'balanced' ? t('deployments.gpuSelect.cardBalancedDesc') : c.key === 'fast' ? t('deployments.gpuSelect.cardFastDesc') : t('deployments.gpuSelect.cardExtra')}
              </div>
            </button>
          )
        })}
      </BlueprintGrid>

      {meteredAllowed ? (
        <p className="text-sm leading-5 text-enterprise-subtle">{t('pricing.bandNote')}</p>
      ) : null}
      <p className="text-sm leading-5 text-enterprise-subtle">{t('deployments.gpuSelect.hint')}</p>
    </div>
  )
}

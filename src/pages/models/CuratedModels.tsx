import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { formatCount } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import type { DedicatedCatalogEntry } from '@/lib/resources/dedicatedCatalog'

type CuratedFilter = 'all' | 'dedicated' | 'hot-shelf'

const FILTERS: Array<{ value: CuratedFilter; labelKey: string }> = [
  { value: 'all', labelKey: 'models.curated.filterAll' },
  { value: 'dedicated', labelKey: 'models.curated.filterDedicated' },
  { value: 'hot-shelf', labelKey: 'models.curated.filterHotShelf' },
]

function matchesFilter(entry: DedicatedCatalogEntry, filter: CuratedFilter): boolean {
  if (filter === 'all') return true
  return entry.sources.includes(filter)
}

export function CuratedModels({
  models,
  onPrefill,
}: {
  models: DedicatedCatalogEntry[]
  onPrefill: (entry: DedicatedCatalogEntry) => void
}) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const [filter, setFilter] = useState<CuratedFilter>('all')

  const visible = useMemo(() => models.filter((m) => matchesFilter(m, filter)), [models, filter])

  const verifiedSummary = (entry: DedicatedCatalogEntry): string | null => {
    const pieces: string[] = []
    if (entry.verifiedSingleStreamTps != null) {
      pieces.push(t('models.curated.verifiedTps', { value: formatCount(entry.verifiedSingleStreamTps, locale) }))
    }
    if (entry.verifiedTtftMs != null) {
      pieces.push(t('models.curated.verifiedTtft', { value: formatCount(entry.verifiedTtftMs, locale) }))
    }
    if (entry.verifiedContextTokens != null) {
      pieces.push(t('models.curated.verifiedContext', { value: formatCount(entry.verifiedContextTokens, locale) }))
    }
    if (entry.verifiedConcurrency != null) {
      pieces.push(t('models.curated.verifiedConcurrency', { value: formatCount(entry.verifiedConcurrency, locale) }))
    }
    return pieces.length ? pieces.join(' · ') : null
  }

  return (
    <BlueprintGrid cols={1} className="gap-px border-b border-enterprise-border bg-enterprise-border">
      <BlueprintGridCell className="bg-enterprise-surface p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-section text-enterprise-text">{t('models.curated.title')}</h2>
            <p className="max-w-2xl text-xs tabular-nums text-enterprise-muted">{t('models.curated.desc')}</p>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('models.curated.title')}>
            {FILTERS.map((f) => {
              const selected = filter === f.value
              return (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setFilter(f.value)}
                  className={`inline-flex h-7 items-center rounded-full border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${selected ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-bg text-enterprise-muted hover:border-enterprise-indigo hover:text-enterprise-text'}`}
                >
                  {t(f.labelKey)}
                </button>
              )
            })}
          </div>
        </div>
        {visible.length === 0 ? (
          <p className="mt-3 text-xs tabular-nums text-enterprise-muted">{t('models.curated.emptyFilter')}</p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((entry) => {
              const meta = [
                entry.engine,
                entry.quantization,
                entry.maxModelLen != null ? formatCount(entry.maxModelLen, locale) : undefined,
              ].filter((v): v is string => !!v)
              const verified = verifiedSummary(entry)
              return (
                <div
                  key={entry.modelKey}
                  className="flex flex-col gap-2 border border-enterprise-border bg-enterprise-bg p-3"
                >
                  <span className="break-all font-mono text-sm font-medium text-enterprise-text">{entry.modelKey}</span>
                  {meta.length ? (
                    <span className="text-xs tabular-nums text-enterprise-muted">{meta.join(' · ')}</span>
                  ) : null}
                  <div className="flex flex-wrap gap-1.5">
                    {entry.sources.includes('dedicated') ? (
                      <Badge variant="info">{t('models.curated.sourceDedicated')}</Badge>
                    ) : null}
                    {entry.sources.includes('hot-shelf') ? (
                      <Badge variant="secondary">{t('models.curated.sourceHotShelf')}</Badge>
                    ) : null}
                    {entry.onShelf ? (
                      <>
                        <Badge variant="success">{t('models.curated.onShelf')}</Badge>
                        {entry.shelfDcCount > 1 ? <Badge variant="outline">{t('models.curated.multiDc')}</Badge> : null}
                      </>
                    ) : (
                      <Badge variant="outline">{t('models.curated.onDemand')}</Badge>
                    )}
                  </div>
                  {verified ? <span className="text-xs tabular-nums text-enterprise-muted">{verified}</span> : null}
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="mt-auto h-8 w-fit rounded-full px-3"
                    onClick={() => onPrefill(entry)}
                  >
                    {t('models.curated.prefill')}
                  </Button>
                </div>
              )
            })}
          </div>
        )}
      </BlueprintGridCell>
    </BlueprintGrid>
  )
}

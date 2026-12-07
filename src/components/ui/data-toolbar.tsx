import type { ReactNode } from 'react'
import { Search, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export type FilterOption<T extends string = string> = {
  value: T
  label: string
  count?: number
}

export type DataToolbarProps<T extends string = string> = {
  search: string
  onSearchChange: (value: string) => void
  searchPlaceholder: string
  searchAriaLabel?: string
  filterAriaLabel?: string
  filters?: ReadonlyArray<FilterOption<T>>
  activeFilter?: T
  onFilterChange?: (value: T) => void
  countLabel?: ReactNode
  extra?: ReactNode
  className?: string
}

export function DataToolbar<T extends string = string>({
  search,
  onSearchChange,
  searchPlaceholder,
  searchAriaLabel,
  filterAriaLabel,
  filters,
  activeFilter,
  onFilterChange,
  countLabel,
  extra,
  className,
}: DataToolbarProps<T>) {
  const { t } = useTranslation()

  return (
    <div className={cn('border-b border-enterprise-border bg-enterprise-surface px-4 py-3', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-enterprise-subtle" aria-hidden="true" />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchAriaLabel ?? searchPlaceholder}
            className="h-8 pl-8 pr-7 text-xs focus-visible:ring-enterprise-indigo"
          />
          {search ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label={t('common.close')}
              className="absolute right-1.5 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-enterprise-subtle hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {filters && filters.length > 0 && onFilterChange ? (
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label={filterAriaLabel ?? t('common.filter')}>
            {filters.map((opt) => {
              const active = activeFilter === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onFilterChange(opt.value)}
                  className={cn(
                    'inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs tabular-nums transition-colors duration-fast motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo',
                    active
                      ? 'border-enterprise-indigo bg-enterprise-indigo text-white hover:bg-enterprise-strong'
                      : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text',
                  )}
                >
                  <span>{opt.label}</span>
                  {opt.count !== undefined ? (
                    <span className={cn('font-mono text-eyebrow', active ? 'text-white/80' : 'text-enterprise-subtle')}>
                      {opt.count}
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        ) : null}

        {extra}

        {countLabel ? (
          <span className="ml-auto font-mono text-xs tabular-nums text-enterprise-muted">{countLabel}</span>
        ) : null}
      </div>
    </div>
  )
}

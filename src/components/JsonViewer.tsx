import { useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import { copyText } from '@/lib/unwrap'
import { IconButton } from '@/components/ui/icon-button'
import { X, ChevronRight } from 'lucide-react'

type JsonViewerProps = {
  data: unknown
  title?: string
  defaultCollapsed?: boolean
  maxHeight?: string
  className?: string
  collapsedLabel?: string
  variant?: 'result' | 'reference'
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function JsonViewer({
  data,
  title = 'Raw JSON',
  defaultCollapsed = true,
  maxHeight = '320px',
  className,
  collapsedLabel,
  variant = 'result',
}: JsonViewerProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed)
  const [copied, setCopied] = useState(false)
  const [query, setQuery] = useState('')

  const json = useMemo(() => {
    try {
      return JSON.stringify(data, null, 2)
    } catch {
      return String(data)
    }
  }, [data])

  const handleCopy = async () => {
    const ok = await copyText(json)
    if (ok) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    }
  }

  const highlighted = useMemo(() => {
    if (!query.trim()) return null
    const q = query.trim()
    const escaped = escapeHtml(json)
    const re = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi')
    return escaped.replace(re, '<mark class="rounded-sm bg-amber-200 px-0.5 text-amber-900">$1</mark>')
  }, [json, query])

  const countLabel = useMemo(() => {
    if (Array.isArray(data)) return `${data.length} items`
    if (data && typeof data === 'object') {
      const keys = Object.keys(data as object)
      if (keys.length) return `${keys.length} keys`
    }
    return null
  }, [data])

  const variantClasses = variant === 'reference' ? 'border-dashed border-line-strong shadow-none' : 'border-line shadow-paper'
  return (
    <div
      className={cn(
        'overflow-hidden rounded-card border bg-surface',
        variantClasses,
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-sunken px-3 py-2">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1 text-xs font-medium text-ink hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
          aria-expanded={!collapsed}
        >
          <span
            className={cn('inline-flex transition-transform', !collapsed && 'rotate-90')}
            aria-hidden="true"
          >
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
          </span>
          {title}
          {countLabel ? (
            <span className="font-mono text-[10px] text-ink-muted">
              <span aria-hidden="true">· </span>
              {countLabel}
            </span>
          ) : null}
          {collapsedLabel && collapsed ? (
            <span className="hidden text-[10px] text-ink-muted sm:inline">
              <span aria-hidden="true">· </span>
              {collapsedLabel}
            </span>
          ) : null}
        </button>

        <div className="ml-auto flex items-center gap-2">
          {!collapsed && (
            <div className="relative hidden sm:block">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search…"
                aria-label="Search JSON"
                className="h-7 w-28 rounded-xl border border-line bg-surface px-2 pr-6 font-mono text-xs text-ink placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay sm:w-32"
              />
              {query ? (
                <IconButton
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-1 top-1/2 h-5 w-5 -translate-y-1/2 rounded p-0.5 text-ink-muted hover:text-ink"
                  aria-label="Clear search"
                  size="sm"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </IconButton>
              ) : null}
            </div>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-7 items-center rounded-xl border border-line bg-surface px-2.5 font-mono text-xs font-medium text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="relative">
          <div className="border-b border-line px-3 py-2 sm:hidden">
            <div className="relative">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search JSON…"
                aria-label="Search JSON"
                className="h-7 w-full rounded-xl border border-line bg-surface-sunken px-2 pr-6 font-mono text-xs placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
              />
              {query ? (
                <IconButton
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-1 top-1/2 h-5 w-5 -translate-y-1/2 rounded p-0.5 text-ink-muted"
                  aria-label="Clear search"
                  size="sm"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </IconButton>
              ) : null}
            </div>
          </div>

          <pre
            className="overflow-auto bg-surface-sunken p-3 pr-4 font-mono text-xs leading-5 text-ink"
            style={{ maxHeight }}
          >
            {highlighted ? (
              <code dangerouslySetInnerHTML={{ __html: highlighted }} />
            ) : (
              <code>{json}</code>
            )}
          </pre>
        </div>
      )}
    </div>
  )
}

export default JsonViewer

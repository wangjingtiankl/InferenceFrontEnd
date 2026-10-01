import { useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import { copyText } from '@/lib/unwrap'
import { IconButton } from '@/components/ui/icon-button'
import { X, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'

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
  title,
  defaultCollapsed = true,
  maxHeight = '320px',
  className,
  collapsedLabel,
  variant = 'result',
}: JsonViewerProps) {
  const { t } = useTranslation()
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
    // SECURITY (the repo's ONLY dangerouslySetInnerHTML sink — REACT-XSS-001):
    // three invariants keep search from becoming an XSS sink — `json` is
    // HTML-escaped BEFORE the regex replace, the user query is
    // metacharacter-escaped, and the replacement stays this constant <mark>
    // string. escapeHtml's &<>-only set suffices because the output lands in
    // element content, never an attribute. Do not reorder.
    if (!query.trim()) return null
    const q = query.trim()
    const escaped = escapeHtml(json)
    const re = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi')
    return escaped.replace(re, '<mark class="rounded-none bg-enterprise-indigo/20 px-0.5 text-enterprise-indigo">$1</mark>')
  }, [json, query])

  const resolvedTitle = title ?? t('common.rawJson')

  const countLabel = useMemo(() => {
    if (Array.isArray(data)) {
      const c = data.length
      return c === 1 ? t('common.itemCount', { count: c }) : t('common.itemsCount', { count: c })
    }
    if (data && typeof data === 'object') {
      const keys = Object.keys(data as object)
      const c = keys.length
      if (c) return c === 1 ? t('common.keyCount', { count: c }) : t('common.keysCount', { count: c })
    }
    return null
  }, [data, t])

  const variantClasses = variant === 'reference' ? 'border-dashed border-enterprise-border-strong shadow-none' : 'border-enterprise-border shadow-none'
  return (
    <div
      className={cn(
        'overflow-hidden rounded-none border bg-enterprise-surface',
        variantClasses,
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-enterprise-border bg-enterprise-raised px-3 py-2">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 font-mono text-xs font-medium text-enterprise-text hover:bg-enterprise-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          aria-expanded={!collapsed}
        >
          <span
            className={cn('inline-flex transition-transform', !collapsed && 'rotate-90')}
            aria-hidden="true"
          >
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
          </span>
          {resolvedTitle}
          {countLabel ? (
            <span className="font-mono text-[12px] text-enterprise-muted">
              <span aria-hidden="true">· </span>
              {countLabel}
            </span>
          ) : null}
          {collapsedLabel && collapsed ? (
            <span className="hidden text-[12px] text-enterprise-muted sm:inline">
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
                placeholder={t('common.searchPlaceholder')}
                aria-label={t('common.searchJsonAria')}
                className="h-7 w-28 rounded-none border border-enterprise-border bg-enterprise-surface px-2 pr-6 font-mono text-xs text-enterprise-text placeholder:text-enterprise-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:w-32"
              />
              {query ? (
                <IconButton
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-1 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full p-0.5 text-enterprise-muted hover:text-enterprise-text"
                  aria-label={t('common.clearSearch')}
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
            className="inline-flex h-7 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 font-mono text-xs font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            {copied ? t('common.copied') : t('common.copy')}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="relative">
          <div className="border-b border-enterprise-border px-3 py-2 sm:hidden">
            <div className="relative">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('common.searchJsonPlaceholder')}
                aria-label={t('common.searchJsonAria')}
                className="h-7 w-full rounded-none border border-enterprise-border bg-enterprise-raised px-2 pr-6 font-mono text-xs text-enterprise-text placeholder:text-enterprise-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              />
              {query ? (
                <IconButton
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-1 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full p-0.5 text-enterprise-muted"
                  aria-label={t('common.clearSearch')}
                  size="sm"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </IconButton>
              ) : null}
            </div>
          </div>

          <pre
            className="overflow-auto bg-enterprise-raised p-3 pr-4 font-mono text-xs leading-5 text-enterprise-text"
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



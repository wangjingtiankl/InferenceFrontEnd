import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { HIDDEN_NAV_ITEMS, NAV_ITEMS } from '@/lib/nav'
import { shortIdMiddle } from '@/lib/unwrap'

function isProbablyHumanSlug(seg: string): boolean {
  // Heuristic: human slugs like "imagenet-2012-subset-v2" have hyphen-separated tokens where ≥2 contain vowels
  const parts = seg.split(/[-_]/).filter(Boolean)
  if (parts.length < 2) return false
  let vowelParts = 0
  for (const p of parts) {
    if (p.length >= 2 && /[aeiou]/i.test(p)) vowelParts++
  }
  return vowelParts >= 2
}

export function Breadcrumb() {
  const { t } = useTranslation()
  const tr = t as unknown as (k: string) => string
  const location = useLocation()
  const pathname = location.pathname

  const labelMap: Record<string, string> = Object.fromEntries(
    [...NAV_ITEMS, ...HIDDEN_NAV_ITEMS].map((n) => [n.to.slice(1), tr(n.labelKey)]),
  )

  // Hidden top-level redirects: show friendly fallback label/target
  const hiddenFallback: Record<string, { to: string; labelKey: string }> = {
    gpu: { to: '/deployments?selectGpu=1', labelKey: 'nav.deploy' },
    quantization: { to: '/training?tab=quantize', labelKey: 'nav.tuning' },
    keys: { to: '/playground?tab=keys', labelKey: 'nav.integration' },
    billing: { to: '/playground?tab=cost', labelKey: 'nav.integration' },
    observability: { to: '/playground?tab=observe', labelKey: 'nav.integration' },
    models: { to: '/datasets?selectModel=1', labelKey: 'nav.dataPrep' },
  }

  function humanizeSegment(seg: string): string {
    if (!seg) return ''
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(seg)
    const isUlidLike = /^01J[A-Z0-9]{10,}$/.test(seg)
    const isLongHex = seg.length >= 16 && /^[a-f0-9-]+$/i.test(seg)
    const isLongAlphanumeric =
      !isProbablyHumanSlug(seg) && seg.length >= 16 && /^[A-Za-z0-9_-]+$/.test(seg) && /[0-9]/.test(seg)
    if (isUuid || isUlidLike || isLongHex || isLongAlphanumeric) return shortIdMiddle(seg)
    return labelMap[seg] ?? seg.replaceAll('-', ' ')
  }

  // Only render for secondary routes: more than one segment after leading /
  // e.g. /models/abc, /deployments/xyz, /training/123
  // Note: Layout is parent route so useParams() would not include child :id params — derive from pathname only.
  const segments = pathname.split('/').filter(Boolean)
  if (segments.length < 2) return null
  // Ignore public paths
  if (['login', 'register'].includes(segments[0]!)) return null
  // Only for known secondary patterns
  const first = segments[0]!
  const secondaryRoots = new Set(['models', 'deployments', 'training', 'datasets'])
  if (!secondaryRoots.has(first)) {
    // Non-secondary sections only show breadcrumb for exact 2-segment detail; deeper paths are not real routes (prevents /keys/foo/bar leaking)
    if (segments.length !== 2) return null
  }

  const crumbs: Array<{ label: string; to?: string; title?: string }> = []
  // Root — hidden redirects use friendly fallback (e.g. /gpu → Deploy, /quantization → Tuning)
  const fallback = hiddenFallback[first]
  const rootLabel = fallback ? tr(fallback.labelKey) : (labelMap[first] ?? first)
  const rootTo = fallback ? fallback.to : `/${first}`
  crumbs.push({ label: rootLabel, to: rootTo })

  // Remaining segments: derive label from URL pathname segments
  for (let i = 1; i < segments.length; i++) {
    const rawSeg = segments[i]!
    const isLast = i === segments.length - 1
    // Decode for display but keep raw for routing
    let labelSource: string
    try {
      labelSource = decodeURIComponent(rawSeg)
    } catch {
      labelSource = rawSeg
    }
    const label = humanizeSegment(labelSource)
    // Preserve full ID as title when truncated (shortIdMiddle uses …)
    const isTruncated = label !== labelSource && label.includes('…')
    const fullTitle = isTruncated ? labelSource : undefined
    const to = isLast ? undefined : `/${segments.slice(0, i + 1).join('/')}`
    crumbs.push({ label, to, title: fullTitle })
  }

  return (
    <nav aria-label={t('common.breadcrumb')} className="mb-4 flex items-center gap-1.5 font-mono text-xs tabular-nums text-enterprise-muted">
      <ol className="flex items-center gap-1.5">
        {crumbs.map((c, idx) => {
          const isCurrent = idx === crumbs.length - 1
          // Use stable key (route path) instead of index
          const key = c.to ?? `${c.label}-${idx}`
          return (
            <li key={key} className="inline-flex items-center gap-1.5">
              {idx > 0 ? <span aria-hidden="true" className="text-enterprise-dim">/</span> : null}
              {c.to ? (
                <Link
                  to={c.to}
                  title={c.title}
                  className="rounded-none hover:text-enterprise-text hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
                >
                  {c.label}
                </Link>
              ) : (
                <span className="text-enterprise-text" aria-current={isCurrent ? 'page' : undefined} title={c.title}>
                  {c.label}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

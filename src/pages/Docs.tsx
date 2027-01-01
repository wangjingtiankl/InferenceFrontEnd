import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { MobileSignalTerminal } from './landing/mobile/MobileSignalTerminal'
import { DemoVideoModal } from '@/components/DemoVideoModal'
import { readTrial } from './landing/trial'
import { applyLandingMeta } from './landing/meta'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { PublicHeader, PublicIntro } from '@/components/PublicHeader'
import { useIsMobileViewport } from './landing/mobile/useIsMobileViewport'
import { useActiveSection } from './landing/chrome'
import { PublicLink } from '@/components/PublicLink'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'
import { AUTH_CLOSED, REGISTRATION_CLOSED } from '@/lib/constants'

import { SPEC_KEY, fetchSpec, deref, schemaTypeLabel, fieldRows, collectOperations, groupByTag, GROUP_LABEL_KEYS, METHOD_VARIANT } from './docs/spec'
import type { OpenApiDoc, OpenApiParameter, OpenApiResponse, OperationEntry, FieldRow } from './docs/spec'
import { CodeBlock, CodeExamples, FOCUS_RING } from './docs/examples'

const SSE_SNIPPET = `event: message
data: {"choices":[{"delta":{"content":"你好"}}]}

data: {"error":{"type":"overloaded_error","message":"upstream busy"}}

data: [DONE]`

const ERROR_SNIPPET = `HTTP/1.1 429
x-request-id: 01J…
Retry-After: 5

{"error":{"type":"rate_limit_error","message":"quota exhausted","code":"api-gateway.QUOTA_EXCEEDED","retry_after":5,"request_id":"01J…"}}`

const ASYNC_SNIPPET = `POST /api/v1/video/generations                    → 202 {"id":"job_…","status":"queued"}
GET  /api/v1/video/generations/job_…?model=…    → {"status":"completed","result_url":"https://…"}`

function FieldTable({ title, rows }: { title: string; rows: FieldRow[] }) {
  const { t } = useTranslation()
  return (
    <div>
      <h4 className="font-mono text-xs uppercase tracking-wide text-enterprise-subtle">{title}</h4>
      <div className="mt-2 overflow-x-auto rounded-none border border-enterprise-border">
        <table className="w-full text-left text-xs">
          <thead className="bg-enterprise-raised text-enterprise-muted">
            <tr>
              <th className="px-3 py-2 font-medium">{t('docs.reference.colName')}</th>
              <th className="px-3 py-2 font-medium">{t('docs.reference.colType')}</th>
              <th className="px-3 py-2 font-medium">{t('docs.reference.colRequired')}</th>
              <th className="px-3 py-2 font-medium">{t('docs.reference.colDescription')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-enterprise-border">
            {rows.map((r) => (
              <tr key={`${r.depth}:${r.name}`}>
                <td className="px-3 py-2 font-mono text-enterprise-text" style={r.depth ? { paddingLeft: `${0.75 + r.depth * 1}rem` } : undefined}>
                  {r.name}
                </td>
                <td className="px-3 py-2 font-mono text-enterprise-muted">{r.type}</td>
                <td className="px-3 py-2 text-enterprise-muted">
                  {r.required ? t('docs.reference.requiredYes') : t('docs.reference.requiredNo')}
                </td>
                <td className="px-3 py-2 leading-5 text-enterprise-muted">{r.description ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function ParamTable({ params }: { params: OpenApiParameter[] }) {
  const { t } = useTranslation()
  return (
    <div>
      <h4 className="font-mono text-xs uppercase tracking-wide text-enterprise-subtle">{t('docs.reference.parameters')}</h4>
      <div className="mt-2 overflow-x-auto rounded-none border border-enterprise-border">
        <table className="w-full text-left text-xs">
          <thead className="bg-enterprise-raised text-enterprise-muted">
            <tr>
              <th className="px-3 py-2 font-medium">{t('docs.reference.colName')}</th>
              <th className="px-3 py-2 font-medium">{t('docs.reference.colIn')}</th>
              <th className="px-3 py-2 font-medium">{t('docs.reference.colRequired')}</th>
              <th className="px-3 py-2 font-medium">{t('docs.reference.colType')}</th>
              <th className="px-3 py-2 font-medium">{t('docs.reference.colDescription')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-enterprise-border">
            {params.map((p, i) => (
              <tr key={`${p.name ?? 'param'}-${i}`}>
                <td className="px-3 py-2 font-mono text-enterprise-text">{p.name ?? ''}</td>
                <td className="px-3 py-2 font-mono text-enterprise-muted">{p.in ?? ''}</td>
                <td className="px-3 py-2 text-enterprise-muted">
                  {p.required ? t('docs.reference.requiredYes') : t('docs.reference.requiredNo')}
                </td>
                <td className="px-3 py-2 font-mono text-enterprise-muted">{schemaTypeLabel(p.schema)}</td>
                <td className="px-3 py-2 leading-5 text-enterprise-muted">{p.description ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function OperationCard({ doc, entry }: { doc: OpenApiDoc; entry: OperationEntry }) {
  const { t } = useTranslation()
  const { method, path, op } = entry

  const params = (op.parameters ?? [])
    .map((p) => deref<OpenApiParameter>(doc, p))
    .filter((p): p is OpenApiParameter => Boolean(p))

  const body = deref(doc, op.requestBody)
  const content = body?.content ?? {}
  const media = content['application/json'] ?? Object.values(content)[0]
  const bodyRows = media?.schema ? fieldRows(doc, media.schema) : []

  const responses = Object.entries(op.responses ?? {})

  return (
    <div className="docs-operation border border-enterprise-border bg-enterprise-surface">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-enterprise-border px-4 py-3">
        <Badge variant={METHOD_VARIANT[method] ?? 'secondary'}>{method.toUpperCase()}</Badge>
        <code className="font-mono text-sm font-medium text-enterprise-text">{path}</code>
      </div>
      <div className="flex flex-col gap-4 px-4 py-4">
        {op.summary ? <p className="text-sm leading-6 text-enterprise-muted">{op.summary}</p> : null}
        {params.length ? <ParamTable params={params} /> : null}
        {bodyRows.length ? <FieldTable title={t('docs.reference.requestBody')} rows={bodyRows} /> : null}
        {responses.length ? (
          <div>
            <h4 className="font-mono text-xs uppercase tracking-wide text-enterprise-subtle">{t('docs.reference.responses')}</h4>
            <ul className="mt-2 flex flex-col gap-1.5">
              {responses.map(([status, raw]) => {
                const res = deref<OpenApiResponse>(doc, raw)
                return (
                  <li key={status} className="flex items-baseline gap-2 text-sm">
                    <Badge variant="outline" className="shrink-0">{status}</Badge>
                    {res?.description ? <span className="leading-6 text-enterprise-muted">{res.description}</span> : null}
                  </li>
                )
              })}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  )
}

function EndpointReference() {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const spec = useQuery<OpenApiDoc>({ queryKey: SPEC_KEY, queryFn: fetchSpec, staleTime: Infinity })
  const allGroups = useMemo(() => groupByTag(collectOperations(spec.data)), [spec.data])
  const keyword = query.trim().toLowerCase()
  const groups = useMemo(
    () =>
      allGroups
        .map((g) => ({
          ...g,
          ops: g.ops.filter(
            (e) =>
              !keyword ||
              `${e.method} ${e.path} ${e.op.summary ?? ''} ${g.tag}`.toLowerCase().includes(keyword),
          ),
        }))
        .filter((g) => g.ops.length > 0),
    [allGroups, keyword],
  )

  const searchField = (
    <div className="mt-5 max-w-md">
      <div className="mb-4 flex flex-wrap gap-2">
        {['chat', 'training', 'eval', 'deployments', 'datasets'].map((keyword, i) => <button type="button" key={keyword} aria-pressed={query === keyword} onClick={() => setQuery(query === keyword ? '' : keyword)} className="rounded-control border border-enterprise-border px-3 py-2 text-sm aria-pressed:text-enterprise-indigo">
          {t(`nav.${['integration', 'tuning', 'eval', 'deploy', 'dataPrep'][i]}`)}
        </button>)}
      </div>
      <label htmlFor="docs-endpoint-filter" className="font-mono text-xs uppercase tracking-wide text-enterprise-subtle">
        {t('docs.reference.filterLabel')}
      </label>
      <div className="relative mt-2">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-enterprise-subtle" aria-hidden="true" />
        <input
          id="docs-endpoint-filter"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={String(t('docs.reference.filterPlaceholder'))}
          className={cn(
            'h-10 w-full rounded-none border border-enterprise-border bg-enterprise-surface py-2 pl-9 pr-3 text-sm text-enterprise-text placeholder:text-enterprise-subtle hover:border-enterprise-border-strong',
            FOCUS_RING,
          )}
        />
      </div>
    </div>
  )

  if (spec.isPending) {
    return (
      <div className="mt-2">
        {searchField}
        <p className="mt-6 text-sm text-enterprise-muted">{t('docs.reference.loading')}</p>
      </div>
    )
  }
  if (spec.isError) {
    return (
      <div className="mt-2">
        {searchField}
        <p className="mt-6 text-sm text-enterprise-muted">
          {t('docs.reference.loadFailed')}{' '}
          <a href="/openapi.yaml" className={cn('text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text', FOCUS_RING)}>
            openapi.yaml
          </a>
        </p>
      </div>
    )
  }
  if (!allGroups.length) {
    return (
      <div className="mt-2">
        {searchField}
        <p className="mt-6 text-sm text-enterprise-muted">{t('docs.reference.empty')}</p>
      </div>
    )
  }
  return (
    <div>
      {searchField}
      {groups.length ? (
        <div className="mt-6 flex flex-col gap-8">
          {groups.map((g) => {
            const labelKey = GROUP_LABEL_KEYS[g.tag.toLowerCase()]
            return (
              <section key={g.tag || 'other'} aria-label={labelKey ? String(t(labelKey)) : g.tag}>
                <h3 className="text-sm font-semibold text-enterprise-text">
                  {labelKey ? t(labelKey) : g.tag || t('docs.reference.other')}
                </h3>
                <div className="mt-3 flex flex-col gap-4">
                  {g.ops.map((e) => (
                    <OperationCard key={`${e.method} ${e.path}`} doc={spec.data!} entry={e} />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <p className="mt-6 text-sm text-enterprise-muted">{t('docs.reference.filterEmpty')}</p>
      )}
    </div>
  )
}

const SECTIONS = {
  'docs-quickstart': 'docs.quickstart.title',
  'docs-examples': 'docs.examples.title',
  'docs-concepts': 'docs.concepts.title',
  'docs-reference': 'docs.reference.title',
} as const
const SECTION_IDS = Object.keys(SECTIONS) as (keyof typeof SECTIONS)[]

export function Docs() {
  const { t, i18n } = useTranslation()
  const { search, hash } = useLocation()
  const { industry } = readTrial(search)
  const [demo, setDemo] = useState(false)
  const locale = i18n?.language?.startsWith('en') ? 'en' : 'zh'
  useEffect(() => {
    applyLandingMeta({ title: t('docs.title'), description: t('docs.intro'), locale })
  }, [locale, t])
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.({ behavior: 'instant' })
    else if (window.scrollY) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [hash])
  const { user } = useAuth()

  const mobile = useIsMobileViewport()
  const active = useActiveSection(SECTION_IDS) ?? SECTION_IDS[0]
  return (
    <div className="landing-shell public-tools">
      <PublicHeader page="docs">
        {!mobile && (user ? (
          <PublicLink to="/dashboard" className="public-primary">{t('docs.nav.console')}</PublicLink>
        ) : !AUTH_CLOSED && <PublicLink to="/login">{t('docs.nav.login')}</PublicLink>)}
      </PublicHeader>
      <main aria-labelledby="docs-title">
        <PublicIntro id="docs-title" title={t('docs.title')} description={t('docs.intro')}>
          <div className="docs-actions">
            <a href="#docs-examples">{t('docs.examples.title')} ↓</a>
            {!mobile && (user || !(AUTH_CLOSED || REGISTRATION_CLOSED)) && <PublicLink to="/api-keys" className="public-primary">{t('docs.actions.createKey')}</PublicLink>}
            <a href="/openapi.yaml" download>{t('docs.actions.downloadYaml')}</a>
            <a href="/openapi.json" download>{t('docs.actions.downloadJson')}</a>
          </div>
        </PublicIntro>
        <div className="public-width docs-grid">
          <aside>
            <nav aria-label={String(t('docs.toc.title'))} className="sticky top-24">
              <p className="font-mono text-xs uppercase tracking-wide text-enterprise-subtle">{t('docs.toc.title')}</p>
              <ul>
                {SECTION_IDS.map(id => (
                  <li key={id}>
                    <a href={`#${id}`} aria-current={active === id ? 'location' : undefined}>
                      {t(SECTIONS[id])}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>
          <div className="min-w-0">

        <section className="scroll-mt-24" aria-labelledby="docs-quickstart">
          <h2 id="docs-quickstart" className="text-base font-semibold text-enterprise-text">{t('docs.quickstart.title')}</h2>
          <ol className="mt-5 flex flex-col gap-5">
            {([1, 2, 3] as const).map((n) => (
              <li key={n} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-none border border-enterprise-border bg-enterprise-surface font-mono text-xs text-enterprise-muted"
                >
                  {n}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium leading-6 text-enterprise-text">{t(`docs.quickstart.step${n}Title`)}</p>
                  <p className="mt-1 text-sm leading-7 text-enterprise-muted">{t(`docs.quickstart.step${n}Body`)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-14 scroll-mt-24" aria-labelledby="docs-examples">
          <h2 id="docs-examples" className="text-base font-semibold text-enterprise-text">{t('docs.examples.title')}</h2>
          <div id="api" className="mt-5 scroll-mt-24">
            <h3 className="font-semibold">{t('landing.closing.apiTitle')}</h3>
            <p className="my-3 text-sm text-enterprise-muted">{t('landing.closing.apiNote')}</p>
            <CodeExamples input={new URLSearchParams(search).has('case') || hash === '#api'
              ? `${t(`landing.trial.${industry}.policy`)}\n${t(`landing.trial.${industry}.sample`)}` : undefined} />
            {mobile && <MobileSignalTerminal industry={industry} onWatchDemo={() => setDemo(true)} />}
          </div>
        </section>

        <section className="mt-14 scroll-mt-24" aria-labelledby="docs-concepts">
          <h2 id="docs-concepts" className="text-base font-semibold text-enterprise-text">{t('docs.concepts.title')}</h2>
          <div className="mt-5 flex flex-col gap-8">
            <div>
              <h3 className="text-sm font-semibold text-enterprise-text">{t('docs.concepts.authTitle')}</h3>
              <p className="mt-2 text-sm leading-7 text-enterprise-muted">{t('docs.concepts.authP1')}</p>
              <p className="mt-2 text-sm leading-7 text-enterprise-muted">{t('docs.concepts.authP2')}</p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-enterprise-text">{t('docs.concepts.streamTitle')}</h3>
              <p className="mt-2 text-sm leading-7 text-enterprise-muted">{t('docs.concepts.streamP1')}</p>
              <p className="mt-2 text-sm leading-7 text-enterprise-muted">{t('docs.concepts.streamP2')}</p>
              <div className="mt-3">
                <CodeBlock title="text/event-stream" code={SSE_SNIPPET} />
              </div>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-enterprise-text">{t('docs.concepts.errorsTitle')}</h3>
              <p className="mt-2 text-sm leading-7 text-enterprise-muted">{t('docs.concepts.errorsP1')}</p>
              <p className="mt-2 text-sm leading-7 text-enterprise-muted">{t('docs.concepts.errorsP2')}</p>
              <div className="mt-3">
                <CodeBlock title="HTTP" code={ERROR_SNIPPET} />
              </div>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-enterprise-text">{t('docs.concepts.asyncTitle')}</h3>
              <p className="mt-2 text-sm leading-7 text-enterprise-muted">{t('docs.concepts.asyncP1')}</p>
              <div className="mt-3">
                <CodeBlock title="video" code={ASYNC_SNIPPET} />
              </div>
            </div>
          </div>
        </section>

        <section className="mt-14 scroll-mt-24" aria-labelledby="docs-reference">
          <details className="mb-6 rounded-control border border-enterprise-border p-4 text-sm"><summary className="cursor-pointer font-medium">{t('studio.errors')}</summary>
            <p className="mt-3 leading-7">{t('studio.fix')}</p>
          </details>
          <h2 id="docs-reference" className="text-base font-semibold text-enterprise-text">{t('docs.reference.title')}</h2>
          <p className="mt-2 text-sm leading-7 text-enterprise-muted">{t('docs.reference.intro')}</p>
          <EndpointReference />
        </section>
          </div>
        </div>
      </main>
      {demo && <DemoVideoModal open onClose={() => setDemo(false)} lang={locale} />}

      <footer className="border-t border-enterprise-dim bg-enterprise-raised">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-4 font-mono text-xs text-enterprise-subtle sm:px-6">
          <span>{t('docs.footer.rawSpec')}</span>
          <a href="/openapi.yaml" className={cn('text-enterprise-muted hover:text-enterprise-text', FOCUS_RING)}>openapi.yaml</a>
          <a href="/openapi.json" className={cn('text-enterprise-muted hover:text-enterprise-text', FOCUS_RING)}>openapi.json</a>
        </div>
      </footer>
    </div>
  )
}

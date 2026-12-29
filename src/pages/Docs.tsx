import '../styles/public-redesign.css'
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Logo } from '@/components/Logo'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { PublicLink } from '@/components/PublicLink'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'
import { AUTH_CLOSED } from '@/lib/constants'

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
    <div className="rounded-none border border-enterprise-border bg-enterprise-surface">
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

export function Docs() {
  const { t } = useTranslation()
  const { user } = useAuth()

  const tocLinks = [
    { href: '#docs-quickstart', label: String(t('docs.quickstart.title')) },
    { href: '#docs-examples', label: String(t('docs.examples.title')) },
    { href: '#docs-concepts', label: String(t('docs.concepts.title')) },
    { href: '#docs-reference', label: String(t('docs.reference.title')) },
  ]

  return (
    <div className="landing-shell min-h-screen bg-enterprise-bg text-enterprise-text antialiased">
      <header className="border-b border-enterprise-dim bg-enterprise-raised">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <PublicLink
            to="/"
            aria-label="Togence"
            className={cn('flex items-center text-enterprise-text hover:text-enterprise-indigo', FOCUS_RING)}
          >
            <Logo className="h-8 w-auto" />
          </PublicLink>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <PublicLink
              to="/"
              className={cn(
                'hidden h-9 items-center px-2 text-sm text-enterprise-muted hover:text-enterprise-text lg:inline-flex',
                FOCUS_RING,
              )}
            >
              {t('docs.nav.home')}
            </PublicLink>
            {user ? (
              <PublicLink
                to="/dashboard"
                className={cn(
                  'hidden h-9 items-center rounded-none bg-enterprise-indigo px-3.5 text-sm font-medium text-white hover:bg-enterprise-strong lg:inline-flex sm:px-4',
                  FOCUS_RING,
                )}
              >
                {t('docs.nav.console')}
              </PublicLink>
            ) : AUTH_CLOSED ? null : (
              <PublicLink
                to="/login"
                className={cn(
                  'hidden h-9 items-center rounded-none px-2 text-sm text-enterprise-muted hover:text-enterprise-text lg:inline-flex',
                  FOCUS_RING,
                )}
              >
                {t('docs.nav.login')}
              </PublicLink>
            )}
            <LanguageSwitch compact />
            <ThemeToggle compact />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight">{t('docs.title')}</h1>
        <p className="mt-3 max-w-[70ch] text-sm leading-7 text-enterprise-muted">{t('docs.intro')}</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <PublicLink
            to="/api-keys"
            className={cn(
              'hidden h-10 items-center rounded-none bg-enterprise-indigo px-5 text-sm font-medium text-white hover:bg-enterprise-strong lg:inline-flex',
              FOCUS_RING,
            )}
          >
            {t('docs.actions.createKey')}
          </PublicLink>
          <a
            href="/openapi.yaml"
            className={cn(
              'inline-flex h-10 items-center rounded-none border border-enterprise-border bg-enterprise-surface px-4 font-mono text-xs text-enterprise-text hover:border-enterprise-border-strong hover:bg-enterprise-raised',
              FOCUS_RING,
            )}
          >
            {t('docs.actions.downloadYaml')}
          </a>
          <a
            href="/openapi.json"
            className={cn(
              'inline-flex h-10 items-center rounded-none border border-enterprise-border bg-enterprise-surface px-4 font-mono text-xs text-enterprise-text hover:border-enterprise-border-strong hover:bg-enterprise-raised',
              FOCUS_RING,
            )}
          >
            {t('docs.actions.downloadJson')}
          </a>
        </div>

        <div className="mt-12 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
          <aside className="hidden lg:block">
            <nav aria-label={String(t('docs.toc.title'))} className="sticky top-24">
              <p className="font-mono text-xs uppercase tracking-wide text-enterprise-subtle">{t('docs.toc.title')}</p>
              <ul className="mt-3 flex flex-col border-l border-enterprise-border">
                {tocLinks.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      className={cn(
                        '-ml-px block border-l-2 border-l-transparent px-3 py-2 text-sm text-enterprise-muted transition-colors hover:border-l-enterprise-indigo hover:text-enterprise-text',
                        FOCUS_RING,
                      )}
                    >
                      {link.label}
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
          <div className="mt-5">
            <CodeExamples />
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
          <h2 id="docs-reference" className="text-base font-semibold text-enterprise-text">{t('docs.reference.title')}</h2>
          <p className="mt-2 text-sm leading-7 text-enterprise-muted">{t('docs.reference.intro')}</p>
          <EndpointReference />
        </section>
          </div>
        </div>
      </main>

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

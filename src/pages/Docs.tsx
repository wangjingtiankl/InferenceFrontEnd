/**
 * /docs — 公开开发者文档页（zh + /en/docs 变体）：教外部开发者端到端调用
 * 平台 API —— quickstart（建密钥 → 选模型 → 首发请求）、curl/Python/Node
 * 示例、核心概念（认证与模型寻址 / 流式响应 / 错误与重试 / 异步任务）、
 * 端点参考。端点参考运行时取 /openapi.json（同源静态资产，CSP
 * connect-src 'self' 覆盖），字段瘦弱 —— 全部防御式渲染，缺席字段不渲染；
 * 文件缺席时显示失败态并回退到原始规范下载。公开路由（PUBLIC_PATHS），
 * 不进 ROUTE_MANIFEST，不带控制台 Layout。
 */
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Check, Copy } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { BadgeVariant } from '@/components/ui/badge'
import { Logo } from '@/components/Logo'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { PublicLink } from '@/components/PublicLink'
import { copyText } from '@/lib/unwrap'
import { cn } from '@/lib/utils'

// ─── OpenAPI 3.1 薄类型（公共规范字段瘦弱，全部可选）──────────────────────────
type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete' | 'head' | 'options'
const HTTP_METHODS: readonly HttpMethod[] = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options']

interface OpenApiSchema {
  $ref?: string
  type?: string | string[]
  description?: string
  required?: string[]
  properties?: Record<string, OpenApiSchema>
  items?: OpenApiSchema
  enum?: unknown[]
  nullable?: boolean
  format?: string
  default?: unknown
}

interface OpenApiParameter {
  $ref?: string
  name?: string
  in?: string
  required?: boolean
  description?: string
  schema?: OpenApiSchema
}

interface OpenApiResponse {
  $ref?: string
  description?: string
}

interface OpenApiOperation {
  tags?: string[]
  summary?: string
  description?: string
  parameters?: OpenApiParameter[]
  requestBody?: {
    $ref?: string
    required?: boolean
    content?: Record<string, { schema?: OpenApiSchema }>
  }
  responses?: Record<string, OpenApiResponse>
}

interface OpenApiDoc {
  openapi?: string
  info?: { title?: string; version?: string }
  paths?: Record<string, Partial<Record<HttpMethod, OpenApiOperation>>>
  components?: {
    schemas?: Record<string, OpenApiSchema>
    parameters?: Record<string, OpenApiParameter>
    responses?: Record<string, OpenApiResponse>
  }
}

interface OperationEntry {
  method: HttpMethod
  path: string
  op: OpenApiOperation
}

interface FieldRow {
  name: string
  type: string
  required: boolean
  description?: string
  depth: number
}

/** 请求体字段表递归上限 —— ≤2 层（根属性 + 一层嵌套）。 */
const FIELD_MAX_DEPTH = 2

// 平台级非 org 键 —— systemKeys 惯例的 plain as const 元组（见 resources/system.ts）。
const SPEC_KEY = ['docs', 'openapi-spec'] as const

async function fetchSpec(): Promise<OpenApiDoc> {
  const res = await fetch('/openapi.json', { headers: { accept: 'application/json' } })
  if (!res.ok) throw new Error(`openapi.json ${res.status}`)
  return (await res.json()) as OpenApiDoc
}

/**
 * 解析 `#/components/(schemas|parameters|responses)/X` 本地引用；解不动
 * （外部 ref / 缺失目标）时返回节点本身 —— 字段照常渲染，$ref 名就是类型名。
 */
function deref<T extends { $ref?: string }>(
  doc: OpenApiDoc | undefined,
  node: T | undefined | null,
  seen: ReadonlySet<string> = new Set(),
): T | undefined {
  if (!doc || !node) return undefined
  const ref = node.$ref
  if (!ref || seen.has(ref)) return node
  const m = /^#\/components\/(schemas|parameters|responses)\/([^/]+)$/.exec(ref)
  if (!m) return node
  const section = doc.components?.[m[1] as 'schemas' | 'parameters' | 'responses'] as
    | Record<string, T>
    | undefined
  const target = section?.[m[2]!]
  if (!target) return node
  return deref(doc, target, new Set(seen).add(ref))
}

function schemaTypeLabel(s: OpenApiSchema | undefined): string {
  if (!s) return '—'
  if (s.$ref) return s.$ref.split('/').pop() ?? 'object'
  if (s.enum?.length) return s.enum.map((v) => String(v)).join(' | ')
  if (s.type === 'array') return `array<${s.items ? schemaTypeLabel(s.items) : 'any'}>`
  if (Array.isArray(s.type)) return s.type.join(' | ')
  return s.type ?? 'any'
}

/** 请求体字段行：object.properties 展开一层（数组项为对象时以 `name[].x` 展开）。 */
function fieldRows(doc: OpenApiDoc | undefined, schema: OpenApiSchema | undefined, prefix = '', depth = 0): FieldRow[] {
  const resolved = deref<OpenApiSchema>(doc, schema)
  if (!resolved?.properties) return []
  const required = new Set(resolved.required ?? [])
  const rows: FieldRow[] = []
  for (const [name, rawProp] of Object.entries(resolved.properties)) {
    const prop = deref<OpenApiSchema>(doc, rawProp)
    const label = prefix ? `${prefix}.${name}` : name
    rows.push({
      name: label,
      type: schemaTypeLabel(rawProp),
      required: required.has(name),
      description: prop?.description ?? rawProp.description,
      depth,
    })
    if (depth + 1 < FIELD_MAX_DEPTH) {
      const arrItems = prop?.type === 'array' ? deref<OpenApiSchema>(doc, prop.items) : undefined
      if (prop?.type === 'object' && prop.properties) {
        rows.push(...fieldRows(doc, prop, label, depth + 1))
      } else if (arrItems?.properties) {
        rows.push(...fieldRows(doc, arrItems, `${label}[]`, depth + 1))
      }
    }
  }
  return rows
}

function collectOperations(doc: OpenApiDoc | undefined): OperationEntry[] {
  const out: OperationEntry[] = []
  for (const [path, item] of Object.entries(doc?.paths ?? {})) {
    if (!item) continue
    for (const method of HTTP_METHODS) {
      const op = item[method]
      if (op) out.push({ method, path, op })
    }
  }
  return out
}

/** 按 op.tags[0] 分组（保持首见顺序）；无 tag 归 'other'。 */
function groupByTag(ops: OperationEntry[]): Array<{ tag: string; ops: OperationEntry[] }> {
  const groups = new Map<string, OperationEntry[]>()
  for (const e of ops) {
    const tag = e.op.tags?.[0] ?? ''
    const list = groups.get(tag) ?? []
    list.push(e)
    groups.set(tag, list)
  }
  return [...groups.entries()].map(([tag, g]) => ({ tag, ops: g }))
}

/** 已知 tag 的组名键；未知 tag 原样显示（规范数据）。公共规范里 /api/catalog
 *  挂在后端的 Deployments tag 下 —— 在这张开发者视角的表上它就是模型目录组。 */
const GROUP_LABEL_KEYS: Record<string, string> = {
  gateway: 'docs.reference.groups.gateway',
  catalog: 'docs.reference.groups.catalog',
  deployments: 'docs.reference.groups.catalog',
  system: 'docs.reference.groups.system',
}

const METHOD_VARIANT: Record<string, BadgeVariant> = {
  get: 'info',
  post: 'default',
  put: 'warning',
  patch: 'warning',
  delete: 'danger',
}

// ─── 代码片段（字面量，不走 i18n）────────────────────────────────────────────
const CURL_SNIPPET = `curl https://togence.com/api/v1/chat/completions \\
  -H "Authorization: Bearer sk-..." \\
  -H "Content-Type: application/json" \\
  -d '{"model":"my-deployment","messages":[{"role":"user","content":"hi"}]}'`

const PYTHON_SNIPPET = `from openai import OpenAI

client = OpenAI(
    base_url="https://togence.com/api/v1",
    api_key="sk-...",
)

resp = client.chat.completions.create(
    model="my-deployment",  # deployment name or catalog modelKey
    messages=[{"role": "user", "content": "hi"}],
)
print(resp.choices[0].message.content)`

const NODE_SNIPPET = `const res = await fetch("https://togence.com/api/v1/chat/completions", {
  method: "POST",
  headers: {
    Authorization: "Bearer sk-...",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model: "my-deployment",
    messages: [{ role: "user", content: "hi" }],
    stream: true,
  }),
});

// SSE frames: {event, data, id?}; terminal frame is data: [DONE].
// Mid-stream failures arrive as data:{"error":...} on the 200 stream — branch on content.
const reader = res.body.getReader();
const decoder = new TextDecoder();
let buf = "";
while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  buf += decoder.decode(value, { stream: true });
  const parts = buf.split("\\n\\n");
  buf = parts.pop() ?? "";
  for (const part of parts) {
    const line = part.replace(/^data: ?/gm, "").trim();
    if (!line || line === "[DONE]") continue;
    const payload = JSON.parse(line);
    if (payload.error) throw new Error(payload.error.message ?? "stream error");
    const delta = payload.choices?.[0]?.delta?.content;
    if (delta) process.stdout.write(delta);
  }
}`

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

// ─── 小组件 ─────────────────────────────────────────────────────────────────
const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'

function CodeBlock({ title, code }: { title: string; code: string }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const onCopy = async () => {
    if (await copyText(code)) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    }
  }
  return (
    <div className="overflow-hidden rounded-card border border-enterprise-border bg-enterprise-surface">
      <div className="flex items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-raised px-3 py-2">
        <span className="font-mono text-xs text-enterprise-muted">{title}</span>
        <button
          type="button"
          onClick={onCopy}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-pill border border-enterprise-border bg-enterprise-surface px-2.5 py-1 font-mono text-xs text-enterprise-text hover:border-enterprise-border-strong',
            FOCUS_RING,
          )}
        >
          {copied ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
          {copied ? t('common.copied') : t('common.copy')}
        </button>
      </div>
      <pre className="scroll-hint-x overflow-x-auto px-4 py-3 font-mono text-xs leading-6 text-enterprise-text"><code>{code}</code></pre>
    </div>
  )
}

function FieldTable({ title, rows }: { title: string; rows: FieldRow[] }) {
  const { t } = useTranslation()
  return (
    <div>
      <h4 className="font-mono text-xs uppercase tracking-wide text-enterprise-subtle">{title}</h4>
      <div className="mt-2 overflow-x-auto rounded-card border border-enterprise-border">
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
      <div className="mt-2 overflow-x-auto rounded-card border border-enterprise-border">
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
    <div className="rounded-card border border-enterprise-border bg-enterprise-surface">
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
  const spec = useQuery<OpenApiDoc>({ queryKey: SPEC_KEY, queryFn: fetchSpec, staleTime: Infinity })
  const groups = useMemo(() => groupByTag(collectOperations(spec.data)), [spec.data])

  if (spec.isPending) {
    return <p className="mt-6 text-sm text-enterprise-muted">{t('docs.reference.loading')}</p>
  }
  if (spec.isError) {
    return (
      <p className="mt-6 text-sm text-enterprise-muted">
        {t('docs.reference.loadFailed')}{' '}
        <a href="/openapi.yaml" className={cn('text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text', FOCUS_RING)}>
          openapi.yaml
        </a>
      </p>
    )
  }
  if (!groups.length) {
    return <p className="mt-6 text-sm text-enterprise-muted">{t('docs.reference.empty')}</p>
  }
  return (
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
  )
}

// ─── 页 ────────────────────────────────────────────────────────────────────
export function Docs() {
  const { t } = useTranslation()

  return (
    <div className="min-h-screen bg-enterprise-bg text-enterprise-text antialiased">
      <header className="border-b border-enterprise-dim bg-enterprise-raised">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
          <PublicLink
            to="/"
            aria-label="Togence"
            className={cn('flex items-center text-enterprise-text hover:text-enterprise-indigo', FOCUS_RING)}
          >
            <Logo className="h-8 w-auto" />
          </PublicLink>
          <div className="flex items-center gap-2">
            <LanguageSwitch compact />
            <ThemeToggle compact />
            <PublicLink
              to="/dashboard"
              className={cn(
                'hidden h-9 items-center rounded-full bg-enterprise-indigo px-4 text-xs font-medium text-white hover:bg-enterprise-strong sm:inline-flex',
                FOCUS_RING,
              )}
            >
              {t('docs.nav.console')}
            </PublicLink>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12">
        {/* 1. 头块 — 标题 + 简介 + 动作（建密钥 / 原始规范下载） */}
        <h1 className="text-2xl font-bold tracking-tight">{t('docs.title')}</h1>
        <p className="mt-3 max-w-[70ch] text-sm leading-7 text-enterprise-muted">{t('docs.intro')}</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <PublicLink
            to="/api-keys"
            className={cn(
              'inline-flex h-10 items-center rounded-full bg-enterprise-indigo px-5 text-sm font-medium text-white hover:bg-enterprise-strong',
              FOCUS_RING,
            )}
          >
            {t('docs.actions.createKey')}
          </PublicLink>
          <a
            href="/openapi.yaml"
            className={cn(
              'inline-flex h-10 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 font-mono text-xs text-enterprise-text hover:border-enterprise-border-strong hover:bg-enterprise-raised',
              FOCUS_RING,
            )}
          >
            {t('docs.actions.downloadYaml')}
          </a>
          <a
            href="/openapi.json"
            className={cn(
              'inline-flex h-10 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 font-mono text-xs text-enterprise-text hover:border-enterprise-border-strong hover:bg-enterprise-raised',
              FOCUS_RING,
            )}
          >
            {t('docs.actions.downloadJson')}
          </a>
        </div>

        {/* 2. Quickstart — 建密钥 → 选模型 → 首发请求 */}
        <section className="mt-14" aria-labelledby="docs-quickstart">
          <h2 id="docs-quickstart" className="text-base font-semibold text-enterprise-text">{t('docs.quickstart.title')}</h2>
          <ol className="mt-5 flex flex-col gap-5">
            {([1, 2, 3] as const).map((n) => (
              <li key={n} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface font-mono text-xs text-enterprise-muted"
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
          <div className="mt-5">
            <CodeBlock title={t('docs.quickstart.requestLabel')} code={CURL_SNIPPET} />
          </div>
        </section>

        {/* 3. 代码示例 — curl / Python(openai SDK) / Node(fetch+SSE) */}
        <section className="mt-14" aria-labelledby="docs-examples">
          <h2 id="docs-examples" className="text-base font-semibold text-enterprise-text">{t('docs.examples.title')}</h2>
          <div className="mt-5 flex flex-col gap-4">
            <CodeBlock title={t('docs.examples.curl')} code={CURL_SNIPPET} />
            <CodeBlock title={t('docs.examples.python')} code={PYTHON_SNIPPET} />
            <CodeBlock title={t('docs.examples.node')} code={NODE_SNIPPET} />
          </div>
        </section>

        {/* 4. 概念 — 认证与模型寻址 / 流式响应 / 错误与重试 / 异步任务 */}
        <section className="mt-14" aria-labelledby="docs-concepts">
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

        {/* 5. 端点参考 — 运行时渲染 /openapi.json，按 tag 分组 */}
        <section className="mt-14" aria-labelledby="docs-reference">
          <h2 id="docs-reference" className="text-base font-semibold text-enterprise-text">{t('docs.reference.title')}</h2>
          <p className="mt-2 text-sm leading-7 text-enterprise-muted">{t('docs.reference.intro')}</p>
          <EndpointReference />
        </section>
      </main>

      {/* 6. 页脚 — 原始规范下载 + 回控制台 */}
      <footer className="border-t border-enterprise-dim bg-enterprise-raised">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-1 px-6 py-4 font-mono text-xs text-enterprise-subtle">
          <span>{t('docs.footer.rawSpec')}</span>
          <a href="/openapi.yaml" className={cn('text-enterprise-muted hover:text-enterprise-text', FOCUS_RING)}>openapi.yaml</a>
          <a href="/openapi.json" className={cn('text-enterprise-muted hover:text-enterprise-text', FOCUS_RING)}>openapi.json</a>
          <PublicLink to="/dashboard" className={cn('ml-auto text-enterprise-muted hover:text-enterprise-text', FOCUS_RING)}>
            {t('docs.footer.backConsole')}
          </PublicLink>
        </div>
      </footer>
    </div>
  )
}


import type { BadgeVariant } from '@/components/ui/badge'

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete' | 'head' | 'options'
export const HTTP_METHODS: readonly HttpMethod[] = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options']

export interface OpenApiSchema {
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

export interface OpenApiParameter {
  $ref?: string
  name?: string
  in?: string
  required?: boolean
  description?: string
  schema?: OpenApiSchema
}

export interface OpenApiResponse {
  $ref?: string
  description?: string
}

export interface OpenApiOperation {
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

export interface OpenApiDoc {
  openapi?: string
  info?: { title?: string; version?: string }
  paths?: Record<string, Partial<Record<HttpMethod, OpenApiOperation>>>
  components?: {
    schemas?: Record<string, OpenApiSchema>
    parameters?: Record<string, OpenApiParameter>
    responses?: Record<string, OpenApiResponse>
  }
}

export interface OperationEntry {
  method: HttpMethod
  path: string
  op: OpenApiOperation
}

export interface FieldRow {
  name: string
  type: string
  required: boolean
  description?: string
  depth: number
}

export const FIELD_MAX_DEPTH = 2

export const SPEC_KEY = ['docs', 'openapi-spec'] as const

export async function fetchSpec(): Promise<OpenApiDoc> {
  const res = await fetch('/openapi.json', { headers: { accept: 'application/json' } })
  if (!res.ok) throw new Error(`openapi.json ${res.status}`)
  return (await res.json()) as OpenApiDoc
}

export function deref<T extends { $ref?: string }>(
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

export function schemaTypeLabel(s: OpenApiSchema | undefined): string {
  if (!s) return '—'
  if (s.$ref) return s.$ref.split('/').pop() ?? 'object'
  if (s.enum?.length) return s.enum.map((v) => String(v)).join(' | ')
  if (s.type === 'array') return `array<${s.items ? schemaTypeLabel(s.items) : 'any'}>`
  if (Array.isArray(s.type)) return s.type.join(' | ')
  return s.type ?? 'any'
}

export function fieldRows(doc: OpenApiDoc | undefined, schema: OpenApiSchema | undefined, prefix = '', depth = 0): FieldRow[] {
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

export function collectOperations(doc: OpenApiDoc | undefined): OperationEntry[] {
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

export function groupByTag(ops: OperationEntry[]): Array<{ tag: string; ops: OperationEntry[] }> {
  const groups = new Map<string, OperationEntry[]>()
  for (const e of ops) {
    const tag = e.op.tags?.[0] ?? ''
    const list = groups.get(tag) ?? []
    list.push(e)
    groups.set(tag, list)
  }
  return [...groups.entries()].map(([tag, g]) => ({ tag, ops: g }))
}

export const GROUP_LABEL_KEYS: Record<string, string> = {
  gateway: 'docs.reference.groups.gateway',
  system: 'docs.reference.groups.system',
}

export const METHOD_VARIANT: Record<string, BadgeVariant> = {
  get: 'info',
  post: 'default',
  put: 'warning',
  patch: 'warning',
  delete: 'danger',
}

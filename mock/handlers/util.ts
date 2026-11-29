
import { fail, type Ctx } from '../router'
import { GPU_CATALOG, newId, isoNow } from '../db'
import type { ContractBalanceRow, DeploymentRow, DetectionResultRow, ModelRow, ModelVersionRow, ProjectRow } from '../rows'

const COLD_START_WARMING_STATES: readonly DeploymentRow['state'][] = ['creating', 'provisioning', 'loading', 'cold_starting']

export function ensurePooledBalance(ctx: Ctx, orgId: string): ContractBalanceRow {
  const existing = ctx.db.contractBalances.find((x) => x.orgId === orgId)
  if (existing) return existing
  const now = isoNow(ctx.db.now)
  const balance: ContractBalanceRow = { id: newId('bal'), orgId, balanceCents: 0, remainderMillicents: 0, expiresAt: null, state: 'active', createdAt: now, updatedAt: now }
  ctx.db.contractBalances.push(balance)
  return balance
}

export function bodyObject(ctx: Ctx): Record<string, unknown> {
  return ctx.body && typeof ctx.body === 'object' && !Array.isArray(ctx.body) ? (ctx.body as Record<string, unknown>) : {}
}

const ORG_ID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function admitOrgIdShape(ctx: Ctx, orgId: string | undefined): boolean {
  if (orgId !== undefined && ORG_ID_SHAPE.test(orgId)) return true
  fail(ctx, 400, 'core.INVALID_ARGUMENT', 'orgId must be a uuid', { param: 'orgId' })
  return false
}

export function resolveOrg(ctx: Ctx): { ok: true; orgId: string } | { ok: false } {
  if (!ctx.user) {
    fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
    return { ok: false }
  }
  const fromQuery = ctx.query.get('orgId') ?? undefined
  const fromBody = bodyObject(ctx).orgId
  const orgId = typeof fromQuery === 'string' && fromQuery ? fromQuery : typeof fromBody === 'string' ? fromBody : undefined
  if (!orgId) {
    fail(ctx, 400, 'core.INVALID_ARGUMENT', 'Missing ?orgId= — every org-scoped route requires it', { param: 'orgId' })
    return { ok: false }
  }
  if (!admitOrgIdShape(ctx, orgId)) return { ok: false }
  const userId = ctx.user.id
  const member = ctx.db.memberships.some((m) => m.orgId === orgId && m.userId === userId)
  if (!member) {
    fail(ctx, 403, 'org.NOT_A_MEMBER', `User is not a member of org ${orgId}`)
    return { ok: false }
  }
  return { ok: true, orgId }
}

export function requirePathOrgMembership(ctx: Ctx, orgId: string | undefined): boolean {
  if (!ctx.user) return true
  if (orgId !== undefined && !admitOrgIdShape(ctx, orgId)) return false
  const member = ctx.db.memberships.some((m) => m.orgId === orgId && m.userId === ctx.user!.id)
  if (!member) {
    fail(ctx, 403, 'org.NOT_A_MEMBER', `User is not a member of org ${orgId}`)
    return false
  }
  return true
}

export function requireOrgAdmin(ctx: Ctx, orgId: string | undefined): boolean {
  const user = ctx.user
  if (!user) {
    fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
    return false
  }
  const membership = ctx.db.memberships.find((m) => m.orgId === orgId && m.userId === user.id)
  if (!membership || (membership.role !== 'owner' && membership.role !== 'admin')) {
    fail(ctx, 403, 'org.INSUFFICIENT_ROLE', 'Requires one of: owner, admin')
    return false
  }
  return true
}

const FAMILY_HINTS: [RegExp, string][] = [
  [/qwen/i, 'qwen'],
  [/llama/i, 'llama'],
  [/mistral|ministral/i, 'mistral'],
  [/mixtral/i, 'mixtral'],
  [/gemma/i, 'gemma'],
  [/phi/i, 'phi'],
  [/chatglm|glm/i, 'chatglm'],
  [/baichuan/i, 'baichuan'],
  [/\byi\b|yi-/i, 'yi'],
  [/deepseek/i, 'deepseek'],
  [/stablelm|stable-/i, 'stablelm'],
  [/falcon/i, 'falcon'],
  [/internlm/i, 'internlm'],
]

export function detectFromName(name: string): DetectionResultRow {
  const family = FAMILY_HINTS.find(([re]) => re.test(name))?.[1] ?? 'other'
  const base = 7
  return {
    family,
    architecture: family === 'other' ? null : `${family.charAt(0).toUpperCase()}${family.slice(1)}ForCausalLM`,
    parameterCount: base,
    confidence: family === 'other' ? 'low' : 'high',
    warnings: family === 'other' ? ['architecture not recognized — fell back to generic config'] : [],
    compatibleRuntimes: [
      { runtime: 'vllm', priority: 1 },
      { runtime: 'sglang', priority: 2 },
      { runtime: 'tgi', priority: 3 },
    ],
    minVramMb: base * 2240,
    detectedVia: 3,
  }
}

export function planFromDetection(detection: DetectionResultRow): { gpuType: string; gpuCount: number } {
  const minVram = detection.minVramMb ?? 16384
  const withHeadroom = minVram * 1.35
  const candidates = GPU_CATALOG.filter((g) => g.vramMb >= withHeadroom).sort((a, b) => a.pricePerSecondCny - b.pricePerSecondCny)
  const gpu = candidates[0] ?? GPU_CATALOG.reduce((best, g) => (g.vramMb > best.vramMb ? g : best), GPU_CATALOG[0]!)
  const gpuCount = gpu.vramMb >= withHeadroom ? 1 : Math.ceil(withHeadroom / gpu.vramMb)
  return { gpuType: gpu.id, gpuCount }
}

export function hashInt(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h)
}

export function requireFields(ctx: Ctx, obj: Record<string, unknown>, fields: string[]): boolean {
  const missing = fields.filter((f) => obj[f] === undefined || obj[f] === null || obj[f] === '')
  if (missing.length > 0) {
    fail(ctx, 400, 'core.INVALID_ARGUMENT', `Missing required field(s): ${missing.join(', ')}`, { params: missing })
    return false
  }
  return true
}

export function notFoundInOrg(ctx: Ctx, code: string, what: string): void {
  fail(ctx, 404, code, `${what} not found`)
}

export function requireActiveProject(ctx: Ctx, orgId: string, projectId: unknown): ProjectRow | null {
  const project = ctx.db.projects.find((p) => p.id === projectId && p.orgId === orgId)
  if (!project) {
    fail(ctx, 404, 'projects.PROJECT_NOT_FOUND', 'Project not found in this org')
    return null
  }
  if (project.status === 'archived') {
    fail(ctx, 409, 'projects.PROJECT_ARCHIVED', `Project '${project.name}' is archived`)
    return null
  }
  return project
}

export function orgModel(ctx: Ctx, orgId: string, modelId: string): ModelRow | null {
  const m = ctx.db.models.find((x) => x.id === modelId && x.orgId === orgId && x.lifecycleState !== 'deleted')
  if (!m) notFoundInOrg(ctx, 'model-registry.MODEL_NOT_FOUND', 'Model')
  return m ?? null
}

export function orgVersion(ctx: Ctx, orgId: string, modelId: string | undefined, versionId: string): ModelVersionRow | null {
  const v = ctx.db.versions.find((x) => x.id === versionId && x.orgId === orgId && (modelId ? x.modelId === modelId : true) && x.lifecycleState !== 'deleted')
  if (!v) notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
  return v ?? null
}

export function fakeManifest(version: ModelVersionRow): Record<string, unknown> {
  return {
    orgId: version.orgId,
    modelId: version.modelId,
    versionId: version.id,
    blobs: [{ sha256: 'a'.repeat(64), size: 988_000_000, originalPath: `${version.tag ?? 'weights'}.safetensors` }],
    manifestUri: version.manifestUri,
    createdAt: version.createdAt,
  }
}

export function serverlessEstimate(
  detection: { parameterCount?: number } | undefined,
  slo: { ttftSensitive?: boolean } | undefined,
): { estimatedTps: number; ttftTier: 'standard' | 'low-latency'; tokenPriceCnyPerMTokens: number; status: 'ready' | 'queuing' | 'needs_attention' | 'undeployable'; warnings: string[] } {
  const paramsB = Math.max(0.5, detection?.parameterCount ?? 7)
  return {
    estimatedTps: Math.max(5, Math.round(800 / paramsB)),
    ttftTier: slo?.ttftSensitive ? 'low-latency' : 'standard',
    tokenPriceCnyPerMTokens: Number((1.5 * 1.3).toFixed(2)),
    status: 'ready',
    warnings: [],
  }
}

export function clampLimit(raw: string | null): number {
  const n = Number(raw ?? 20)
  if (!Number.isFinite(n) || n <= 0) return 20
  return Math.min(100, Math.floor(n))
}

export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'org'
  )
}

export function toWireDeployment(row: DeploymentRow) {
  return {
    id: row.id,
    orgId: row.orgId,
    modelId: row.modelId,
    versionId: row.versionId,
    name: row.name,
    state: row.state,
    coldStartEstimate: publishColdStartEstimate(row),
    declaredSpec: row.declaredSpec,
    reservedDuration: row.reservedDuration,
    endpointUrl: row.endpointUrl,
    billingMode: row.billingMode,
    keepWarm: row.keepWarm,
    reservedUntil: row.reservedUntil,
    projectId: row.projectId ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function publishColdStartEstimate(row: DeploymentRow) {
  if (!COLD_START_WARMING_STATES.includes(row.state)) return null
  const e = row.coldStartEstimate
  if (!e) return null
  const readyAt =
    e.p90Ms != null ? new Date(new Date(row.updatedAt).getTime() + e.p90Ms).toISOString() : null
  return { ...e, estimatedReadyAt: readyAt }
}

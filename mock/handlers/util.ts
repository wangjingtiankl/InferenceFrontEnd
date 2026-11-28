// Shared helpers for mock handlers: org scoping, deterministic detection, sizing.

import { fail, type Ctx } from '../router'
import { GPU_CATALOG, newId, isoNow } from '../db'
import type { ContractBalanceRow, DeploymentRow, DetectionResultRow, ModelRow, ModelVersionRow, ProjectRow } from '../rows'

/** gh #278 — the states whose read carries a non-null `coldStartEstimate`. A
 *  mock-side mirror of the backend's server-side gate (the console keeps its
 *  own `COLD_START_ESTIMATE_STATES` in states.ts; the mock stays runtime
 *  decoupled from src/, so the list is duplicated deliberately here). */
const COLD_START_WARMING_STATES: readonly DeploymentRow['state'][] = ['creating', 'provisioning', 'loading', 'cold_starting']

/** The org's pooled prepaid balance — created on first credit (ADR-0036). */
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

// Org scope: `?orgId=` query wins (resolveOrg semantics), body.orgId accepted.
// Missing → 400 core.INVALID_ARGUMENT.
//
// MEMBERSHIP IS THE GATE — this mirrors the backend's org-guard, which is
// mounted at route position on EVERY declared route
// (F:/InferenceAndTrain/src/modules/org-guard/service.ts:49-51,105-108): the
// orgId resolves, the guard looks up one org_members row, and no row means
// `403 org.NOT_A_MEMBER` — fail closed, so an UNKNOWN orgId 403s too (it has
// no membership row either). No session user → the BACKEND's guard passes
// through (its step ① — the same middleware fronts webhooks and the API-key
// gateway) and the route's own `requireUser` answers 401; `resolveOrg` runs
// that 401 itself, so the order survives a handler dispatched outside the
// mock's server-level gate (see the function).
//
// The other half of isolation is unchanged and lives at the resource filter: a
// row that belongs to ANOTHER org, read inside an org you DO belong to, is
// still 404 (same as missing — no existence leak).
// SHAPE COMES FIRST — the guard's own step ③½
// (F:/InferenceAndTrain/src/modules/org-guard/service.ts:131-138): an org id is
// a uuid column, so a value that is not a uuid names no org BY CONSTRUCTION,
// and the boundary refuses it with `400 core.INVALID_ARGUMENT` BEFORE the
// membership lookup — a malformed orgId 400s even for an org the caller does
// belong to. The backend parses with `z.string().uuid()`; only the 8-4-4-4-12
// hex shape is checked here (the version/variant bits are not what the gate is
// about, and every mock id is v4-shaped anyway).
const ORG_ID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** The org-guard's shape admission: legal uuid → pass, anything else → 400. */
function admitOrgIdShape(ctx: Ctx, orgId: string | undefined): boolean {
  if (orgId !== undefined && ORG_ID_SHAPE.test(orgId)) return true
  fail(ctx, 400, 'core.INVALID_ARGUMENT', 'orgId must be a uuid', { param: 'orgId' })
  return false
}

export function resolveOrg(ctx: Ctx): { ok: true; orgId: string } | { ok: false } {
  // A SESSION comes first, on the route, not in the guard: the backend's
  // org-guard passes an unauthenticated request straight through (step ①,
  // service.ts:107-111 — the guard also fronts webhooks and the API-key
  // gateway, which have no session to check), and the route's own
  // `requireUser` answers `401 auth.UNAUTHENTICATED` before the handler ever
  // calls `getOrgId`. The mock serves that order from `mock/server.ts`, but the
  // gate sits ABOVE the router — a handler dispatched directly (the test
  // surface, `mock/testkit.ts`'s `call`/`callAsync`, and anything added later
  // that mounts a route without the gate) would otherwise read the org's rows
  // with no session at all. `resolveOrg` owns the 401 for the routes it gates,
  // so the answer does not depend on who mounted them.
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

/** The org-guard's PATH branch — the same gate as `resolveOrg`, one level up:
 *  the backend resolves the org from the path (`param("orgId") || param("id")`,
 *  @saaskit/lib-context) and looks up ONE membership row; no row means
 *  `403 org.NOT_A_MEMBER` — fail closed, so an UNKNOWN orgId 403s too (it has
 *  no membership row either). No session user → the guard passes through and
 *  the route's own requireUser answers 401.
 *
 *  Note the two DIFFERENT facts the same wire leaf carries (the console
 *  separates them by status — see src/lib/error-taxonomy.ts):
 *    403 org.NOT_A_MEMBER — the CALLER's session is not in that org;
 *    404 org.NOT_A_MEMBER — the TARGET user is not in that org. */
export function requirePathOrgMembership(ctx: Ctx, orgId: string | undefined): boolean {
  if (!ctx.user) return true
  // Nothing claimed on the path → nothing for the guard to say (the route's own
  // Zod decides), exactly as the backend's step ③. A CLAIMED but malformed one
  // is admitted by shape first — 400, before the membership 403.
  if (orgId !== undefined && !admitOrgIdShape(ctx, orgId)) return false
  const member = ctx.db.memberships.some((m) => m.orgId === orgId && m.userId === ctx.user!.id)
  if (!member) {
    fail(ctx, 403, 'org.NOT_A_MEMBER', `User is not a member of org ${orgId}`)
    return false
  }
  return true
}

/** Mirrors backend org-guard / module-org admin enforcement on member
 *  mutations (frontend-contract §13): called immediately after
 *  `requirePathOrgMembership`; ordinary members get 403 `org.NOT_OWNER`. */
export function requireOrgAdmin(ctx: Ctx, orgId: string | undefined): boolean {
  if (!ctx.user) {
    fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
    return false
  }
  const membership = ctx.db.memberships.find((m) => m.orgId === orgId && m.userId === ctx.user.id)
  if (!membership || (membership.role !== 'owner' && membership.role !== 'admin')) {
    fail(ctx, 403, 'org.NOT_OWNER', 'Organization owner or admin role required')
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

// Deterministic detection result for uploaded versions without an explicit manifest.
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
    minVramMb: base * 2240, // FP16 weights + activations headroom
    detectedVia: 3,
  }
}

/** The GPU a detection fits on — the only two plan facts the mock's serverless
 *  create reads (gpuType + gpuCount). The full plan surface (vram breakdown,
 *  runtime config, cost preview) belongs to the backend; nothing here reads it. */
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
  // Cross-org access is invisible: same 404 shape as a missing entity (§3).
  fail(ctx, 404, code, `${what} not found`)
}

/** gh #199 — the ONE attribution gate, mirrors the backend's
 *  requireActiveProject: missing/foreign → 404 PROJECT_NOT_FOUND; archived →
 *  409 PROJECT_ARCHIVED. Returns the project for stamping; null means the ctx
 *  already answered. */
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

// ── Registry-domain helpers (moved from handlers/registry.ts on split, #37) ──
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

// Serverless four-field user view (gpu-sizing serverlessEstimateSchema /
// frontend-contract §7.2) — the mock's throughput heuristic over the internal
// token cost unit. parameterCount is in billions (detectFromName convention).
export function serverlessEstimate(
  detection: { parameterCount?: number } | undefined,
  slo: { ttftSensitive?: boolean } | undefined,
): { estimatedTps: number; ttftTier: 'standard' | 'low-latency'; tokenPriceCnyPerMTokens: number; status: 'ready' | 'queuing' | 'needs_attention' | 'undeployable'; warnings: string[] } {
  const paramsB = Math.max(0.5, detection?.parameterCount ?? 7)
  return {
    estimatedTps: Math.max(5, Math.round(800 / paramsB)),
    ttftTier: slo?.ttftSensitive ? 'low-latency' : 'standard',
    tokenPriceCnyPerMTokens: Number((1.5 * 1.3).toFixed(2)), // internal token cost unit × 1.3 redundancy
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

/** The tenant-facing deployment entity (ADR-0052 ticket #47) — the PROMISE,
 *  never the machine. The row keeps the card type, the card count, the
 *  topology, the runtime config and the idle timeout as fulfillment evidence;
 *  they are simply not published. A row bought before the promise contract
 *  publishes `declaredSpec: null` + `reservedDuration: null` — the console
 *  renders a 历史包 badge rather than an invented promise. */
export function toWireDeployment(row: DeploymentRow) {
  return {
    id: row.id,
    orgId: row.orgId,
    modelId: row.modelId,
    versionId: row.versionId,
    name: row.name,
    state: row.state,
    // gh #278 — the wait the read publishes WHILE the row warms, null in every
    // other state. The mock mirrors the backend's server-side rule with its own
    // literal: states.ts is a pure leaf the mock only `import type`s from, so it
    // cannot reuse the console's runtime set. The machine never crosses — only
    // the slice's measured window.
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

/**
 * gh #278 — the wire's `coldStartEstimate` for a row: the slice's measured
 * window while it warms, `null` in every other state. `estimatedReadyAt` is the
 * backend's own `updatedAt + p90Ms` recomputed at read time, so a live wake
 * shows a future ETA rather than a seeded past one; the below-floor branch has
 * no percentile and so no ETA at all.
 */
function publishColdStartEstimate(row: DeploymentRow) {
  if (!COLD_START_WARMING_STATES.includes(row.state)) return null
  const e = row.coldStartEstimate
  if (!e) return null
  const readyAt =
    e.p90Ms != null ? new Date(new Date(row.updatedAt).getTime() + e.p90Ms).toISOString() : null
  return { ...e, estimatedReadyAt: readyAt }
}

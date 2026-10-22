// Shared helpers for mock handlers: org scoping, deterministic detection, sizing.

import { fail, type Ctx } from '../router'
import { findOrg, GPU_CATALOG, newId, isoNow } from '../db'
import type { ContractBalanceRow, DeploymentRow, DetectionResultRow, GpuTypeRow, ModelRow, ModelVersionRow, ProjectRow } from '../rows'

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
// Missing → 400 core.INVALID_ARGUMENT; unknown org → 404 org.ORG_NOT_FOUND.
export function resolveOrg(ctx: Ctx): { ok: true; orgId: string } | { ok: false } {
  const fromQuery = ctx.query.get('orgId') ?? undefined
  const fromBody = bodyObject(ctx).orgId
  const orgId = typeof fromQuery === 'string' && fromQuery ? fromQuery : typeof fromBody === 'string' ? fromBody : undefined
  if (!orgId) {
    fail(ctx, 400, 'core.INVALID_ARGUMENT', 'Missing ?orgId= — every org-scoped route requires it', { param: 'orgId' })
    return { ok: false }
  }
  if (!findOrg(ctx.db, orgId)) {
    fail(ctx, 404, 'org.ORG_NOT_FOUND', `Org ${orgId} not found`, null)
    return { ok: false }
  }
  return { ok: true, orgId }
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

export function planFromDetection(detection: DetectionResultRow): { plan: Record<string, unknown>; gpu: GpuTypeRow } {
  const minVram = detection.minVramMb ?? 16384
  const withHeadroom = minVram * 1.35
  const candidates = GPU_CATALOG.filter((g) => g.vramMb >= withHeadroom).sort((a, b) => a.pricePerSecondCny - b.pricePerSecondCny)
  const gpu = candidates[0] ?? GPU_CATALOG.reduce((best, g) => (g.vramMb > best.vramMb ? g : best), GPU_CATALOG[0]!)
  const gpuCount = gpu.vramMb >= withHeadroom ? 1 : Math.ceil(withHeadroom / gpu.vramMb)
  const weightsMb = Math.round(minVram * 0.82)
  const runtimeOverheadMb = Math.round(minVram * 0.08)
  const dynamicKvCacheMb = Math.round(minVram * 0.1)
  const totalRequiredMb = weightsMb + runtimeOverheadMb + dynamicKvCacheMb
  return {
    gpu,
    plan: {
      gpuType: gpu.id,
      gpuCount,
      // ADR-0045 multi-GPU: vLLM spans the cards with TP — the topology the
      // wizard surfaces (TP>1 renders in the plan summary).
      tensorParallelSize: Math.max(1, gpuCount),
      pipelineParallelSize: 1,
      vramBreakdown: {
        weightsMb,
        runtimeOverheadMb,
        dynamicKvCacheMb,
        totalRequiredMb,
        availableMb: gpu.vramMb * gpuCount,
        headroomMb: Math.max(0, gpu.vramMb * gpuCount - totalRequiredMb),
        minVramMb: minVram,
      },
      runtimeConfig: {
        runtime: 'vllm',
        tensorParallelSize: Math.max(1, gpuCount),
        pipelineParallelSize: 1,
        gpuMemoryUtilization: 0.9,
        extra: { maxModelLen: 8192 },
      },
      warnings: [],
      // Tenant wire: plan-unit figure only — no per-second/per-M-token rates,
      // no pricing snapshot (issue 11 upstream confidentiality).
      costPreview: {
        hourlyCostCny: Number((gpu.pricePerSecondCny * 3600 * gpuCount).toFixed(4)),
      },
    },
  }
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

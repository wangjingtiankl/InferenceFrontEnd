// Shared helpers for mock handlers: org scoping, deterministic detection, sizing.

import { fail, type Ctx } from '../router'
import { findOrg, GPU_CATALOG, type DetectionResultRow, type GpuTypeRow } from '../db'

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
  const base = family === 'other' ? 7 : 7
  return {
    family,
    architecture: family === 'other' ? null : `${family.charAt(0).toUpperCase()}${family.slice(1)}ForCausalLM`,
    parameterCount: base,
    quantizationState: { kind: 'none', method: null, bits: null },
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
      tensorParallelSize: 1,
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
        tensorParallelSize: 1,
        pipelineParallelSize: 1,
        gpuMemoryUtilization: 0.9,
        extra: { maxModelLen: 8192 },
      },
      warnings: [],
      costPreview: {
        hourlyCostCny: Number((gpu.pricePerSecondCny * 3600 * gpuCount).toFixed(4)),
        perMillionTokensCostCny: Number((gpu.pricePerSecondCny * 3600 * gpuCount * 0.02).toFixed(4)),
        pricePerHourCny: Number((gpu.pricePerSecondCny * 3600 * gpuCount).toFixed(4)),
        pricePerSecondCny: Number((gpu.pricePerSecondCny * gpuCount).toFixed(6)),
      },
      pricing: {
        pricePerGpuSecond: gpu.pricePerSecondCny,
        sourceCostPerGpuSecond: gpu.pricePerSecondCny,
        markupPercent: 0,
        preemptiblePricePerGpuSecond: Number((gpu.pricePerSecondCny * 0.6).toFixed(6)),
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

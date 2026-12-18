import { fail, ok, type Ctx, type Route } from '../../router'
import { newId } from '../../db'
import { isOperator } from '../../operators'
import type { Db, DedicatedProfileRow, ModelRow, ModelVersionRow, UserRow } from '../../rows'
import { bodyObject } from '../util'

const VALID_ENGINES = new Set(['vllm', 'llama_cpp', 'diffusers', 'speech'])
const LLM_ONLY_FIELDS = ['quantization', 'kvDtype', 'maxModelLen', 'maxNumSeqs', 'maxNumBatchedTokens', 'compileCacheDir'] as const
const VALID_KV_DTYPES = new Set(['auto', 'fp8'])

export function normalizeModelKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/[^/]+\/(?:models\/)?/, '')
    .replace(/^\/+|\/+$/g, '')
}

function normalizeWildcard(raw: unknown): string | null | undefined {
  if (raw === undefined) return undefined
  if (raw === null) return null
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  return trimmed.length === 0 || trimmed === '*' ? null : trimmed
}

function requireOperator(ctx: Ctx): UserRow | null {
  if (!ctx.user) {
    fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
    return null
  }
  if (!isOperator(ctx.user.id)) {
    fail(ctx, 403, 'admin-guard.NOT_OPERATOR', 'This route is operator-only: the session user is not a declared platform operator')
    return null
  }
  return ctx.user
}

function optionalPositiveInt(raw: unknown): number | undefined {
  if (raw === undefined) return undefined
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 1) return undefined
  return raw
}

function optionalNonNegativeNum(raw: unknown): number | undefined {
  if (raw === undefined) return undefined
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) return undefined
  return raw
}

function optionalPositiveNum(raw: unknown): number | undefined {
  if (raw === undefined) return undefined
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return undefined
  return raw
}

function optionalTrimmedString(raw: unknown): string | undefined {
  if (raw === undefined) return undefined
  if (typeof raw !== 'string') return undefined
  const t = raw.trim()
  return t.length > 0 ? t : undefined
}

function hasConflict(
  db: Db,
  modelKey: string,
  revision: string | null,
  gpuType: string | null,
  excludeId?: string,
): boolean {
  return db.dedicatedProfiles.some(
    (p) => p.id !== excludeId && p.modelKey === modelKey && p.revision === revision && p.gpuType === gpuType,
  )
}

function parseInput(ctx: Ctx, b: Record<string, unknown>, id: string): DedicatedProfileRow | null {
  const rawModelKey = typeof b.modelKey === 'string' ? normalizeModelKey(b.modelKey) : ''
  if (!rawModelKey) {
    fail(ctx, 400, 'core.INVALID_ARGUMENT', 'modelKey is required', { params: ['modelKey'] })
    return null
  }
  const engine = typeof b.engine === 'string' ? b.engine : ''
  if (!VALID_ENGINES.has(engine)) {
    fail(ctx, 400, 'core.INVALID_ARGUMENT', `engine must be vllm|llama_cpp|diffusers|speech, got ${engine}`, { params: ['engine'] })
    return null
  }
  if (engine === 'diffusers' || engine === 'speech') {
    for (const field of LLM_ONLY_FIELDS) {
      const raw = b[field]
      const present =
        field === 'quantization' || field === 'compileCacheDir'
          ? optionalTrimmedString(raw) !== undefined
          : raw !== undefined
      if (present) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `${field} is an LLM tuning field and cannot be set on a ${engine} dedicated profile`, {
          params: [field],
        })
        return null
      }
    }
  }
  const revision = b.revision === undefined ? null : normalizeWildcard(b.revision)
  const gpuType = b.gpuType === undefined ? null : normalizeWildcard(b.gpuType)
  if (revision === undefined || gpuType === undefined) {
    fail(ctx, 400, 'core.INVALID_ARGUMENT', 'revision and gpuType must be string or null')
    return null
  }
  if (b.kvDtype !== undefined && (typeof b.kvDtype !== 'string' || !VALID_KV_DTYPES.has(b.kvDtype))) {
    fail(ctx, 400, 'core.INVALID_ARGUMENT', 'kvDtype must be auto|fp8', { params: ['kvDtype'] })
    return null
  }
  if (b.extra !== undefined && (typeof b.extra !== 'object' || b.extra === null || Array.isArray(b.extra))) {
    fail(ctx, 400, 'core.INVALID_ARGUMENT', 'extra must be a JSON object', { params: ['extra'] })
    return null
  }
  const intFields = ['maxModelLen', 'maxNumSeqs', 'maxNumBatchedTokens', 'verifiedContextTokens', 'verifiedConcurrency'] as const
  for (const field of intFields) {
    if (b[field] !== undefined && optionalPositiveInt(b[field]) === undefined) {
      fail(ctx, 400, 'core.INVALID_ARGUMENT', `${field} must be a positive integer`, { params: [field] })
      return null
    }
  }
  if (b.verifiedSingleStreamTps !== undefined && optionalPositiveNum(b.verifiedSingleStreamTps) === undefined) {
    fail(ctx, 400, 'core.INVALID_ARGUMENT', 'verifiedSingleStreamTps must be positive', { params: ['verifiedSingleStreamTps'] })
    return null
  }
  if (b.verifiedTtftMs !== undefined && optionalNonNegativeNum(b.verifiedTtftMs) === undefined) {
    fail(ctx, 400, 'core.INVALID_ARGUMENT', 'verifiedTtftMs must be non-negative', { params: ['verifiedTtftMs'] })
    return null
  }
  const row: DedicatedProfileRow = {
    id,
    modelKey: rawModelKey,
    revision,
    gpuType,
    engine: engine as DedicatedProfileRow['engine'],
    extra: (b.extra as Record<string, unknown> | undefined) ?? {},
    requireShelf: b.requireShelf === undefined ? true : Boolean(b.requireShelf),
  }
  const quantization = optionalTrimmedString(b.quantization)
  if (quantization !== undefined) row.quantization = quantization
  if (b.kvDtype !== undefined) row.kvDtype = b.kvDtype as 'auto' | 'fp8'
  const maxModelLen = optionalPositiveInt(b.maxModelLen)
  if (maxModelLen !== undefined) row.maxModelLen = maxModelLen
  const maxNumSeqs = optionalPositiveInt(b.maxNumSeqs)
  if (maxNumSeqs !== undefined) row.maxNumSeqs = maxNumSeqs
  const maxNumBatchedTokens = optionalPositiveInt(b.maxNumBatchedTokens)
  if (maxNumBatchedTokens !== undefined) row.maxNumBatchedTokens = maxNumBatchedTokens
  const compileCacheDir = optionalTrimmedString(b.compileCacheDir)
  if (compileCacheDir !== undefined) row.compileCacheDir = compileCacheDir
  const tps = optionalPositiveNum(b.verifiedSingleStreamTps)
  if (tps !== undefined) row.verifiedSingleStreamTps = tps
  const ttft = optionalNonNegativeNum(b.verifiedTtftMs)
  if (ttft !== undefined) row.verifiedTtftMs = ttft
  const ctxTok = optionalPositiveInt(b.verifiedContextTokens)
  if (ctxTok !== undefined) row.verifiedContextTokens = ctxTok
  const conc = optionalPositiveInt(b.verifiedConcurrency)
  if (conc !== undefined) row.verifiedConcurrency = conc
  const tier = optionalTrimmedString(b.dedicatedTier)
  if (tier !== undefined) row.dedicatedTier = tier
  if (typeof b.notes === 'string') row.notes = b.notes
  return row
}

export function matchDedicatedProfile(
  db: Db,
  model: ModelRow | undefined,
  version: ModelVersionRow | undefined,
  gpuType?: string,
): DedicatedProfileRow | undefined {
  const candidates: string[] = []
  if (version?.hubRef) {
    const [repo, rev] = version.hubRef.split('@')
    if (repo) candidates.push(normalizeModelKey(repo))
    void rev
  }
  if (model?.name) candidates.push(normalizeModelKey(model.name))
  const versionRevision = version?.hubRef?.includes('@') ? version.hubRef.split('@')[1] ?? null : null
  const matching = db.dedicatedProfiles.filter((p) => candidates.includes(p.modelKey))
  if (matching.length === 0) return undefined
  matching.sort((a, b) => {
    const aRev = a.revision && a.revision === versionRevision ? 2 : a.revision === null ? 1 : 0
    const bRev = b.revision && b.revision === versionRevision ? 2 : b.revision === null ? 1 : 0
    if (aRev !== bRev) return bRev - aRev
    const aGpu = gpuType && a.gpuType === gpuType ? 2 : a.gpuType === null ? 1 : 0
    const bGpu = gpuType && b.gpuType === gpuType ? 2 : b.gpuType === null ? 1 : 0
    return bGpu - aGpu
  })
  const best = matching[0]
  if (!best) return undefined
  if (best.revision !== null && best.revision !== versionRevision) return undefined
  if (gpuType && best.gpuType !== null && best.gpuType !== gpuType) return undefined
  return best
}

export function toDedicatedPublicSummary(p: DedicatedProfileRow) {
  return {
    badge: 'dedicated' as const,
    ...(p.dedicatedTier !== undefined ? { dedicatedTier: p.dedicatedTier } : {}),
    ...(p.verifiedSingleStreamTps !== undefined ? { verifiedSingleStreamTps: p.verifiedSingleStreamTps } : {}),
    ...(p.verifiedTtftMs !== undefined ? { verifiedTtftMs: p.verifiedTtftMs } : {}),
    ...(p.verifiedContextTokens !== undefined ? { verifiedContextTokens: p.verifiedContextTokens } : {}),
    ...(p.verifiedConcurrency !== undefined ? { verifiedConcurrency: p.verifiedConcurrency } : {}),
    ...(p.notes !== undefined ? { notes: p.notes } : {}),
  }
}

export function toDedicatedPlanSummary(p: DedicatedProfileRow) {
  return {
    badge: 'dedicated' as const,
    id: p.id,
    modelKey: p.modelKey,
    revision: p.revision,
    gpuType: p.gpuType,
    engine: p.engine,
    ...(p.quantization !== undefined ? { quantization: p.quantization } : {}),
    ...(p.kvDtype !== undefined ? { kvDtype: p.kvDtype } : {}),
    requireShelf: p.requireShelf,
    ...(p.compileCacheDir !== undefined ? { compileCacheDir: p.compileCacheDir } : {}),
    ...(p.verifiedSingleStreamTps !== undefined ? { verifiedSingleStreamTps: p.verifiedSingleStreamTps } : {}),
    ...(p.verifiedTtftMs !== undefined ? { verifiedTtftMs: p.verifiedTtftMs } : {}),
    ...(p.verifiedContextTokens !== undefined ? { verifiedContextTokens: p.verifiedContextTokens } : {}),
    ...(p.verifiedConcurrency !== undefined ? { verifiedConcurrency: p.verifiedConcurrency } : {}),
    ...(p.dedicatedTier !== undefined ? { dedicatedTier: p.dedicatedTier } : {}),
    ...(p.notes !== undefined ? { notes: p.notes } : {}),
  }
}

export const registryDedicatedProfileRoutes: Route[] = [
  {
    method: 'GET',
    pattern: '/admin/dedicated-model-profiles',
    handler: (ctx) => {
      if (!requireOperator(ctx)) return
      ok(ctx, 200, { profiles: ctx.db.dedicatedProfiles })
    },
  },
  {
    method: 'POST',
    pattern: '/admin/dedicated-model-profiles',
    handler: (ctx) => {
      if (!requireOperator(ctx)) return
      const b = bodyObject(ctx)
      const parsed = parseInput(ctx, b, newId('dp'))
      if (!parsed) return
      if (hasConflict(ctx.db, parsed.modelKey, parsed.revision, parsed.gpuType)) {
        fail(ctx, 409, 'gpu-sizing.DEDICATED_PROFILE_CONFLICT', 'A dedicated profile already exists for this modelKey, revision, and gpuType')
        return
      }
      ctx.db.dedicatedProfiles.push(parsed)
      ok(ctx, 201, { profile: parsed })
    },
  },
  {
    method: 'GET',
    pattern: '/admin/dedicated-model-profiles/:profileId',
    handler: (ctx) => {
      if (!requireOperator(ctx)) return
      const row = ctx.db.dedicatedProfiles.find((p) => p.id === ctx.params.profileId)
      if (!row) {
        fail(ctx, 404, 'gpu-sizing.DEDICATED_PROFILE_NOT_FOUND', `Dedicated profile '${ctx.params.profileId}' not found`)
        return
      }
      ok(ctx, 200, { profile: row })
    },
  },
  {
    method: 'PUT',
    pattern: '/admin/dedicated-model-profiles/:profileId',
    handler: (ctx) => {
      if (!requireOperator(ctx)) return
      const b = bodyObject(ctx)
      const parsed = parseInput(ctx, b, ctx.params.profileId!)
      if (!parsed) return
      if (hasConflict(ctx.db, parsed.modelKey, parsed.revision, parsed.gpuType, parsed.id)) {
        fail(ctx, 409, 'gpu-sizing.DEDICATED_PROFILE_CONFLICT', 'A dedicated profile already exists for this modelKey, revision, and gpuType')
        return
      }
      const idx = ctx.db.dedicatedProfiles.findIndex((p) => p.id === parsed.id)
      if (idx >= 0) ctx.db.dedicatedProfiles[idx] = parsed
      else ctx.db.dedicatedProfiles.push(parsed)
      ok(ctx, 200, { profile: parsed })
    },
  },
  {
    method: 'PATCH',
    pattern: '/admin/dedicated-model-profiles/:profileId',
    handler: (ctx) => {
      if (!requireOperator(ctx)) return
      const existing = ctx.db.dedicatedProfiles.find((p) => p.id === ctx.params.profileId)
      if (!existing) {
        fail(ctx, 404, 'gpu-sizing.DEDICATED_PROFILE_NOT_FOUND', `Dedicated profile '${ctx.params.profileId}' not found`)
        return
      }
      const b = bodyObject(ctx)
      const merged: Record<string, unknown> = { ...existing, ...b }
      const parsed = parseInput(ctx, merged, existing.id)
      if (!parsed) return
      if (hasConflict(ctx.db, parsed.modelKey, parsed.revision, parsed.gpuType, existing.id)) {
        fail(ctx, 409, 'gpu-sizing.DEDICATED_PROFILE_CONFLICT', 'A dedicated profile already exists for this modelKey, revision, and gpuType')
        return
      }
      const idx = ctx.db.dedicatedProfiles.findIndex((p) => p.id === existing.id)
      ctx.db.dedicatedProfiles[idx] = parsed
      ok(ctx, 200, { profile: parsed })
    },
  },
  {
    method: 'DELETE',
    pattern: '/admin/dedicated-model-profiles/:profileId',
    handler: (ctx) => {
      if (!requireOperator(ctx)) return
      const idx = ctx.db.dedicatedProfiles.findIndex((p) => p.id === ctx.params.profileId)
      if (idx < 0) {
        fail(ctx, 404, 'gpu-sizing.DEDICATED_PROFILE_NOT_FOUND', `Dedicated profile '${ctx.params.profileId}' not found`)
        return
      }
      ctx.db.dedicatedProfiles.splice(idx, 1)
      ok(ctx, 200, { deleted: true })
    },
  },
]

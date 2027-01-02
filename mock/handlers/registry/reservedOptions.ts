
import { fail, ok, type Route } from '../../router'
import { notFoundInOrg, resolveOrg } from '../util'
import { matchDedicatedProfile, toDedicatedPublicSummary } from './dedicatedProfiles'
import {
  RESERVED_CONCURRENCY_LADDER,
  RESERVED_CONTEXT_LADDER,
  RESERVED_RTF_LADDER,
  RESERVED_SPEED_LADDER,
  reservedAlternatives,
  reservedArmOf,
  reservedRefusals,
  type ReservedDeclaration,
} from './reservedBasis'

export const registryReservedOptionsRoutes: Route[] = [
  {
    method: 'GET',
    pattern: '/deployments/reserved/options',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const modelId = (ctx.query.get('modelId') ?? '').trim()
      const versionId = (ctx.query.get('versionId') ?? '').trim()
      if (!modelId || !versionId) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'modelId and versionId are required', { params: ['modelId', 'versionId'] })
        return
      }
      const model = ctx.db.models.find((m) => m.id === modelId && m.orgId === org.orgId && m.lifecycleState !== 'deleted')
      if (!model) return void notFoundInOrg(ctx, 'model-registry.MODEL_NOT_FOUND', 'Model')
      const version = ctx.db.versions.find((v) => v.id === versionId && v.modelId === model.id && v.orgId === org.orgId)
      if (!version) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')
      const arm = reservedArmOf(version)
      if (!version.detectionResult?.architecture) {
        const decl: ReservedDeclaration =
          arm === 'speech'
            ? {
                modelId: model.id,
                versionId: version.id,
                speedRtf: RESERVED_RTF_LADDER[0]!,
                peakConcurrency: RESERVED_CONCURRENCY_LADDER[0]!,
              }
            : {
                modelId: model.id,
                versionId: version.id,
                speedTps: RESERVED_SPEED_LADDER[0]!,
                contextLength: RESERVED_CONTEXT_LADDER[0]!,
                peakConcurrency: RESERVED_CONCURRENCY_LADDER[0]!,
              }
        ok(ctx, 200, {
          sellable: false,
          speeds: [],
          reasons: reservedRefusals(version, decl),
          alternatives: reservedAlternatives(ctx.db, model, version, decl),
        })
        return
      }
      const profile = matchDedicatedProfile(ctx.db, model, version)
      ok(ctx, 200, {
        sellable: true,
        ...(profile ? { dedicated: toDedicatedPublicSummary(profile) } : {}),
        speeds:
          arm === 'speech'
            ? RESERVED_RTF_LADDER.map((speedRtf) => ({
                speedRtf,
                peakConcurrency: [...RESERVED_CONCURRENCY_LADDER],
              }))
            : RESERVED_SPEED_LADDER.map((speedTps) => ({
                speedTps,
                contexts: RESERVED_CONTEXT_LADDER.map((contextLength) => ({
                  contextLength,
                  peakConcurrency: [...RESERVED_CONCURRENCY_LADDER],
                })),
              })),
      })
    },
  },
]

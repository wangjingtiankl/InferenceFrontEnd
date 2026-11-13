// The RESERVED MENU (ADR-0052 §#51) — the rungs the platform can back for ONE
// model version.
//
// It is a MATRIX, not three lists: the concurrency a version can carry
// depends on the speed and on the context, so the console can never offer a
// (speed, concurrency) pair the quote refuses at that speed.
//
// The mock's sellability rule does not couple the rungs (it refuses only what
// is off the ladders or unmeasured), so its menu publishes the ladders
// themselves: wire-faithful, not a second solver. No price and no machine
// fact rides on this face — the quote is where the price lives.

import { fail, ok, type Route } from '../../router'
import { notFoundInOrg, resolveOrg } from '../util'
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
  // GET /deployments/reserved/options — the MENU (ADR-0052 §#51): what the
  // platform can back for ONE model version. It is a MATRIX, not three
  // lists: the concurrency a version can carry depends on the speed and on
  // the context, so the console can never offer a (speed, concurrency) pair
  // the quote refuses at that speed.
  //
  // The mock's sellability rule does not couple the rungs (it refuses only
  // what is off the ladders or unmeasured), so its menu publishes the
  // ladders themselves: wire-faithful, not a second solver. No price and no
  // machine fact rides on this face — the quote is where the price lives.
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
      // Nothing has been measured for this checkpoint — the platform has no
      // menu to publish. This is 暂不可售, not an error, and the face answers
      // with the REFUSAL PACKET (ADR-0052 §#60): the named reasons and the
      // counterfactuals that would sell, rendered by the platform so the
      // console never has to invent one. The counterfactuals are built from
      // the EASIEST rung, because there is no declaration to refuse yet —
      // the buyer never chose one.
      const arm = reservedArmOf(version)
      if (!version.detectionResult?.architecture) {
        // The EASIEST declaration of the version's own arm — the buyer never
        // chose one, and a token declaration cannot describe a speech
        // endpoint (ADR-0084).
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
      // A speech menu carries NO contexts (ADR-0084): an RTF rung and the
      // concurrency rungs it reaches. Its shape is the wire's arm
      // discriminant — `contexts` exists only on the token arm.
      ok(ctx, 200, {
        sellable: true,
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

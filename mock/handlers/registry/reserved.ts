// Reserved endpoints (ADR-0052 ticket #47) — REQUIREMENT IN, PACKAGE OUT.
//
// The buyer declares the model, the per-stream speed, the context window and
// the peak concurrency; the platform solves the arrangement, prices four
// all-inclusive windows and hands back an OPAQUE handle. The handle names
// the frozen arrangement, so the purchase body carries no plan at all — and
// no `idempotencyKey`, because the handle IS the idempotency key.
//
// The quote ALWAYS answers 200: unsellability is a VERDICT the console
// renders (a named reason plus the counterfactuals that would sell), not a
// transport failure. Only a malformed body (400) or an unknown model/version
// (404) is a transport failure.
//
// Nothing about the machine crosses this boundary.


import { fail, ok, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import type {
  DeclaredSpecRow,
  DeploymentRow,
  ReservedDurationRow,
  ReservedQuoteRow,
  ReservedTierRow,
} from '../../rows'
import { bodyObject, notFoundInOrg, requireActiveProject, requireFields, resolveOrg, toWireDeployment } from '../util'
import {
  RESERVED_TIER_WINDOWS,
  debitReservedEndpoint,
  ladderRung,
  reservedPriceCents,
  RESERVED_QUOTE_TTL_MS,
  RESERVED_CONCURRENCY_LADDER,
  RESERVED_CONTEXT_LADDER,
  RESERVED_RTF_LADDER,
  RESERVED_SPEED_LADDER,
  reservedAlternatives,
  reservedArmOf,
  reservedRefusals,
  reservedStartup,
  type ReservedDeclaration,
} from './reservedBasis'

export const registryReservedRoutes: Route[] = [
  // POST /deployments/reserved/quote — ADR-0052 decision 1: the buyer states
  // the model, the per-stream speed, the context window and the peak
  // concurrency; the platform answers with an OPAQUE handle and the four
  // windows it will sell. The route ALWAYS answers 200 — unsellability is a
  // VERDICT the console renders, not a transport failure. Only a malformed
  // body (400) or an unknown model/version (404) is a transport failure.
  {
    method: 'POST',
    pattern: '/deployments/reserved/quote',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      const modelId = typeof b.modelId === 'string' ? b.modelId.trim() : ''
      const versionId = typeof b.versionId === 'string' ? b.versionId.trim() : ''
      if (!modelId || !versionId) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'modelId and versionId are required', { params: ['modelId', 'versionId'] })
        return
      }
      const model = ctx.db.models.find((m) => m.id === modelId && m.orgId === org.orgId && m.lifecycleState !== 'deleted')
      if (!model) return void notFoundInOrg(ctx, 'model-registry.MODEL_NOT_FOUND', 'Model')
      const version = ctx.db.versions.find((v) => v.id === versionId && v.modelId === model.id && v.orgId === org.orgId)
      if (!version) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')

      // The ARM is the VERSION's fact (ADR-0084), never the caller's: the
      // version's detected family decides which declaration shape is legal,
      // and a body naming the OTHER arm is a caller bug — 400
      // core.INVALID_ARGUMENT, never a sellability verdict.
      const positive = (value: number) => Number.isFinite(value) && value > 0
      const peakConcurrency = Number(b.peakConcurrency)
      let declaration: ReservedDeclaration
      if (reservedArmOf(version) === 'speech') {
        const speedRtf = Number(b.speedRtf)
        if (!positive(speedRtf) || !positive(peakConcurrency) || b.speedTps !== undefined || b.contextLength !== undefined) {
          fail(ctx, 400, 'core.INVALID_ARGUMENT', 'A speech version declares speedRtf and peakConcurrency — no speedTps or contextLength', {
            params: ['speedRtf', 'peakConcurrency'],
          })
          return
        }
        declaration = { modelId: model.id, versionId: version.id, speedRtf, peakConcurrency }
      } else {
        const speedTps = Number(b.speedTps)
        const contextLength = Number(b.contextLength)
        if (
          !positive(speedTps) || !positive(contextLength) || !positive(peakConcurrency) ||
          b.speedRtf !== undefined
        ) {
          fail(ctx, 400, 'core.INVALID_ARGUMENT', 'A token version declares speedTps, contextLength and peakConcurrency — no speedRtf', {
            params: ['speedTps', 'contextLength', 'peakConcurrency'],
          })
          return
        }
        declaration = { modelId: model.id, versionId: version.id, speedTps, contextLength, peakConcurrency }
      }
      const refusals = reservedRefusals(version, declaration)
      if (refusals.length > 0) {
        // A refusal is a BODY: the named reasons plus the counterfactuals that
        // would sell — never an HTTP error.
        ok(ctx, 200, {
          sellable: false,
          reasons: refusals,
          alternatives: reservedAlternatives(ctx.db, model, version, declaration),
        })
        return
      }
      // Sellable: the LADDER RUNGS are the promise — a declared 100 tok/s is
      // sold as the 128 rung (a declared 1.5× as the 2× RTF rung), and the
      // echo carries the rungs, not the input.
      const declaredSpec: DeclaredSpecRow =
        'speedRtf' in declaration
          ? {
              speedRtf: ladderRung(RESERVED_RTF_LADDER, declaration.speedRtf)!,
              peakConcurrency: ladderRung(RESERVED_CONCURRENCY_LADDER, declaration.peakConcurrency)!,
            }
          : {
              speedTps: ladderRung(RESERVED_SPEED_LADDER, declaration.speedTps)!,
              contextLength: ladderRung(RESERVED_CONTEXT_LADDER, declaration.contextLength)!,
              peakConcurrency: ladderRung(RESERVED_CONCURRENCY_LADDER, declaration.peakConcurrency)!,
            }
      // The echo is the full declaration the platform priced — the model and
      // the version travel with the raised rungs.
      const echo: ReservedDeclaration =
        'speedRtf' in declaredSpec
          ? {
              modelId: model.id,
              versionId: version.id,
              speedRtf: declaredSpec.speedRtf,
              peakConcurrency: declaredSpec.peakConcurrency,
            }
          : {
              modelId: model.id,
              versionId: version.id,
              speedTps: declaredSpec.speedTps,
              contextLength: declaredSpec.contextLength,
              peakConcurrency: declaredSpec.peakConcurrency,
            }
      const now = ctx.db.now()
      // The four package tiers, day → week → month → quarter. The platform
      // publishes no warm-up state: every tier it priced reads `available`
      // (ADR-0060 retired the day-tier warm-up precondition).
      const tiers: ReservedTierRow[] = (Object.keys(RESERVED_TIER_WINDOWS) as ReservedDurationRow[]).map((duration) => ({
        duration,
        priceCents: reservedPriceCents(declaredSpec, duration),
        availability: 'available',
      }))
      const quote: ReservedQuoteRow = {
        handle: newId('quote'),
        orgId: org.orgId,
        modelId: model.id,
        versionId: version.id,
        declaredSpec,
        tiers,
        expiresAt: new Date(now + RESERVED_QUOTE_TTL_MS).toISOString(),
        consumedBy: null,
        createdAt: isoNow(ctx.db.now),
      }
      ctx.db.reservedQuotes.push(quote)
      // ADR-0082 decisions 7/8 — the first load's class and the version band's
      // measured window. Neither names a machine; the quote has no anchor
      // instant, so the mock publishes no ready time either.
      const startup = reservedStartup(version)
      ok(ctx, 200, {
        sellable: true,
        handle: quote.handle,
        expiresAt: quote.expiresAt,
        echo,
        tiers: quote.tiers,
        warnings: [],
        startupClass: startup.startupClass,
        startupEstimate: startup.startupEstimate,
      })
    },
  },
  // POST /deployments/reserved — Track B prepaid dedicated endpoint: the
  // QUOTE HANDLE names the arrangement, so the body carries no plan and no
  // idempotencyKey (the handle IS the idempotency key). The same handle with
  // the same duration + name REPLAYS to the original deployment without a
  // second debit; the same handle with a DRIFTED payload is refused.
  {
    method: 'POST',
    pattern: '/deployments/reserved',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['handle', 'duration', 'name'])) return
      const handle = String(b.handle)
      const duration = String(b.duration) as ReservedDurationRow
      if (!(duration in RESERVED_TIER_WINDOWS)) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `Unknown duration ${duration}`, { param: 'duration' })
        return
      }
      const name = String(b.name).slice(0, 200)
      const quote = ctx.db.reservedQuotes.find((q) => q.handle === handle)
      // Unknown, expired and other-tenant handles are ONE failure: the client
      // learns nothing about a handle it does not own.
      if (!quote || quote.orgId !== org.orgId || Date.parse(quote.expiresAt) <= ctx.db.now()) {
        fail(ctx, 409, 'deployment-lifecycle.RESERVED_QUOTE_EXPIRED', 'The quote handle is unknown, expired, or belongs to another tenant')
        return
      }
      if (quote.consumedBy) {
        // The handle is spent: the same payload replays to the original
        // deployment (NO second debit), a drifted one is refused.
        if (quote.consumedBy.duration !== duration || quote.consumedBy.name !== name) {
          fail(ctx, 409, 'deployment-lifecycle.RESERVED_QUOTE_CONSUMED', 'The quote handle was already spent with a different payload')
          return
        }
        const original = ctx.db.deployments.find((d) => d.id === quote.consumedBy!.deploymentId)
        if (original) {
          ok(ctx, 200, {
            deployment: toWireDeployment(original),
            paidCents: quote.consumedBy.paidCents,
            reservedUntil: original.reservedUntil,
            duration,
          })
          return
        }
      }
      const existing = ctx.db.deployments.find((d) => d.orgId === org.orgId && d.name === name)
      if (existing) {
        fail(ctx, 409, 'deployment-lifecycle.DEPLOYMENT_NAME_TAKEN', `Deployment name "${name}" already taken in this org`)
        return
      }
      // gh #199 — optional client-project attribution (404 foreign / 409 archived).
      let projectId: string | null = null
      if (b.projectId !== undefined) {
        const project = requireActiveProject(ctx, org.orgId, b.projectId)
        if (!project) return
        projectId = project.id
      }
      // The price comes from the QUOTE, never from the client: preview ≡ bill.
      const paidCents = quote.tiers.find((t) => t.duration === duration)?.priceCents ?? 0
      const nowIso = isoNow(ctx.db.now)
      const reservedUntil = new Date(ctx.db.now() + RESERVED_TIER_WINDOWS[duration].seconds * 1000).toISOString()
      const deploymentId = newId('dep')
      // STRICT DEBIT FIRST: the wallet pays the tier price before the row
      // lands (the backend's order — name check -> debit -> create, one
      // transaction). A refusal leaves NO deployment row, NO spent handle and
      // NO ledger row: the endpoint is not free.
      const debit = debitReservedEndpoint(ctx, org.orgId, paidCents, projectId, `reserved-purchase:${deploymentId}`)
      if (!debit.ok) {
        fail(ctx, debit.status, debit.code, debit.message)
        return
      }
      const deployment: DeploymentRow = {
        id: deploymentId,
        orgId: org.orgId,
        // The arrangement comes from the quote — the client never names the
        // model, the version or the numbers again.
        modelId: quote.modelId,
        versionId: quote.versionId,
        name,
        // 付款即启动: the purchase STARTS the endpoint. The row never sits in
        // `creating` waiting for a client PATCH {action:'start'} — the
        // backend brings it up inside the purchase.
        state: 'provisioning',
        // The mock's own fulfillment evidence for the solved arrangement. It
        // is never published: the tenant sees the promise, not the machine.
        gpuType: 'A100-80G',
        gpuCount: 1,
        projectId,
        tensorParallelSize: 1,
        pipelineParallelSize: 1,
        runtimeConfig: { runtime: 'vllm', gpuMemoryUtilization: 0.9 },
        idleTimeoutSeconds: 300,
        endpointUrl: null,
        billingMode: 'prepaid',
        keepWarm: true,
        reservedUntil,
        // ADR-0052 (#47) — the promise the row was sold for, frozen.
        declaredSpec: quote.declaredSpec,
        reservedDuration: duration,
        reservedQuoteHandle: quote.handle,
        events: [{ kind: 'deployments.deployment.created', cause: `model ${quote.modelId} (${quote.versionId})`, at: nowIso }],
        stateChangedAt: ctx.db.now(),
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      ctx.db.deployments.push(deployment)
      // The handle is spent by this purchase — the replay ledger.
      quote.consumedBy = { deploymentId: deployment.id, duration, name, paidCents }
      ok(ctx, 200, { deployment: toWireDeployment(deployment), paidCents, reservedUntil, duration })
    },
  },
]

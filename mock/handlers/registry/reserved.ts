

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
import { matchDedicatedProfile, toDedicatedPublicSummary } from './dedicatedProfiles'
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
        ok(ctx, 200, {
          sellable: false,
          reasons: refusals,
          alternatives: reservedAlternatives(ctx.db, model, version, declaration),
        })
        return
      }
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
      const startup = reservedStartup(version)
      const profile = matchDedicatedProfile(ctx.db, model, version)
      ok(ctx, 200, {
        sellable: true,
        handle: quote.handle,
        expiresAt: quote.expiresAt,
        echo,
        tiers: quote.tiers,
        warnings: [],
        startupClass: startup.startupClass,
        startupEstimate: startup.startupEstimate,
        ...(profile ? { dedicated: toDedicatedPublicSummary(profile) } : {}),
      })
    },
  },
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
      const requestedProjectId = b.projectId === undefined ? null : String(b.projectId)
      const quote = ctx.db.reservedQuotes.find((q) => q.handle === handle)
      if (!quote || quote.orgId !== org.orgId || Date.parse(quote.expiresAt) <= ctx.db.now()) {
        fail(ctx, 409, 'deployment-lifecycle.RESERVED_QUOTE_EXPIRED', 'The quote handle is unknown, expired, or belongs to another tenant')
        return
      }
      const consumed = quote.consumedBy
      if (consumed) {
        if (consumed.duration !== duration || consumed.name !== name || consumed.projectId !== requestedProjectId) {
          fail(ctx, 409, 'deployment-lifecycle.RESERVED_QUOTE_CONSUMED', 'The quote handle was already spent with a different payload')
          return
        }
        const original = ctx.db.deployments.find((d) => d.id === consumed.deploymentId && d.orgId === org.orgId)
        if (!original) {
          fail(ctx, 409, 'deployment-lifecycle.RESERVED_QUOTE_CONSUMED', 'The quote handle was already spent and its deployment no longer exists')
          return
        }
        ok(ctx, 200, {
          deployment: toWireDeployment(original),
          paidCents: consumed.paidCents,
          reservedUntil: original.reservedUntil,
          duration,
        })
        return
      }
      const existing = ctx.db.deployments.find((d) => d.orgId === org.orgId && d.name === name)
      if (existing) {
        fail(ctx, 409, 'deployment-lifecycle.DEPLOYMENT_NAME_TAKEN', `Deployment name "${name}" already taken in this org`)
        return
      }
      let projectId: string | null = null
      if (b.projectId !== undefined) {
        const project = requireActiveProject(ctx, org.orgId, b.projectId)
        if (!project) return
        projectId = project.id
      }
      const paidCents = quote.tiers.find((t) => t.duration === duration)?.priceCents ?? 0
      const nowIso = isoNow(ctx.db.now)
      const reservedUntil = new Date(ctx.db.now() + RESERVED_TIER_WINDOWS[duration].seconds * 1000).toISOString()
      const deploymentId = newId('dep')
      const debit = debitReservedEndpoint(ctx, org.orgId, paidCents, projectId, `reserved-purchase:${deploymentId}`)
      if (!debit.ok) {
        fail(ctx, debit.status, debit.code, debit.message)
        return
      }
      const deployment: DeploymentRow = {
        id: deploymentId,
        orgId: org.orgId,
        modelId: quote.modelId,
        versionId: quote.versionId,
        name,
        state: 'provisioning',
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
        declaredSpec: quote.declaredSpec,
        reservedDuration: duration,
        reservedQuoteHandle: quote.handle,
        events: [{ kind: 'deployments.deployment.created', cause: `model ${quote.modelId} (${quote.versionId})`, at: nowIso }],
        stateChangedAt: ctx.db.now(),
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      ctx.db.deployments.push(deployment)
      quote.consumedBy = { deploymentId: deployment.id, duration, name, projectId, paidCents }
      ok(ctx, 200, { deployment: toWireDeployment(deployment), paidCents, reservedUntil, duration })
    },
  },
]

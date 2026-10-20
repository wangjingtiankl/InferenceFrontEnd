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

import { fail, ok, type Ctx, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import type {
  Db,
  DeclaredSpecRow,
  DeploymentRow,
  ModelRow,
  ModelVersionRow,
  ReservedDurationRow,
  ReservedQuoteRow,
  ReservedTierRow,
} from '../../rows'
import { bodyObject, notFoundInOrg, requireActiveProject, requireFields, resolveOrg, toWireDeployment } from '../util'

// Published reserved-endpoint packages (ADR-0041 Track B). The list is
// platform-wide, so the mock publishes every band regardless of the org's
// catalog. Figures mirror the backend basis exactly: the band's card-hour
// rate per GPU-second (GH #200 — repriced off source cost 2026-10-12)
// × card count × window seconds × tier multiplier, ceil'd to CNY cents.
const MOCK_PACKAGE_RATE_CNY_PER_CARD_HOUR: Record<string, number> = {
  '24G': 2.6,
  '48G': 5.5,
  '80G': 18,
  '80G-H': 33,
}

const MOCK_PACKAGE_TIERS: Record<string, { seconds: number; multiplier: number }> = {
  day: { seconds: 86_400, multiplier: 1.8 },
  week: { seconds: 604_800, multiplier: 1.4 },
  month: { seconds: 2_592_000, multiplier: 1.3 },
  quarter: { seconds: 7_776_000, multiplier: 1.15 },
}

/** VRAM floors, most-capable first — the band a non-member card satisfies
 *  (80G-H is membership-only, so it is never inferred; same rule as
 *  `src/lib/gpuBands.ts`). */
const MOCK_PACKAGE_BAND_FLOORS_GB = [80, 48, 24]

/** The buyer's declaration — four usage numbers, no machine facts and no
 *  quantization knob (the platform picks the served arithmetic). */
type ReservedDeclaration = {
  modelId: string
  versionId: string
  speedTps: number
  contextLength: number
  peakConcurrency: number
}

/** A named refusal — the wire vocabulary is exactly two codes; the finer
 *  diagnosis stays in `detail`. */
type ReservedRefusal = { code: 'no_measurement' | 'over_limit'; detail: string }

/** A counterfactual the console offers as ONE CLICK. `params` is a complete
 *  re-sendable declaration; it carries no price. */
type ReservedAlternative = {
  kind: 'lower_speed' | 'lower_context' | 'other_version'
  params: ReservedDeclaration
}

/** The ladders the platform prices — powers of two, and the platform sells
 *  the NEXT rung up: a declared 100 tok/s is sold as the 128 rung. */
const RESERVED_SPEED_LADDER = [8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096]
const RESERVED_CONTEXT_LADDER = [1024, 2048, 4096, 8192, 16384, 32768, 65536, 131072, 262144]
const RESERVED_CONCURRENCY_LADDER = [1, 2, 4, 8, 16, 32, 64]

/** The window a tier buys (seconds) and how much more a longer commitment
 *  costs. The factor is SUB-linear: a longer commitment costs more, but the
 *  standing arrangement is already paid for. */
const RESERVED_TIER_WINDOWS: Record<ReservedDurationRow, { seconds: number; factor: number }> = {
  day: { seconds: 86_400, factor: 1 },
  week: { seconds: 604_800, factor: 1.6 },
  month: { seconds: 2_592_000, factor: 2.8 },
  quarter: { seconds: 7_776_000, factor: 6 },
}

/** The mock's ONE price function (ADR-0052 decision 12 — preview ≡ bill). It
 *  prices the PROMISE (the three ladder rungs) and the window; it never
 *  prices a machine. The unit is one "promise weight" — the smallest rung on
 *  each ladder, once. */
const RESERVED_CENTS_PER_WEIGHT_DAY = 76

/** The handle's window: 30 minutes, single use. */
const RESERVED_QUOTE_TTL_MS = 30 * 60 * 1000

/** The next rung up on a ladder, or null when the declaration is above the
 *  ladder's top rung (nothing can be promised for it). */
function ladderRung(ladder: number[], value: number): number | null {
  for (const rung of ladder) if (rung >= value) return rung
  return null
}

/** The price of one window for one promise (CNY cents). */
function reservedPriceCents(spec: DeclaredSpecRow, duration: ReservedDurationRow): number {
  const weight =
    (spec.speedTps / RESERVED_SPEED_LADDER[0]!) *
    (spec.contextLength / RESERVED_CONTEXT_LADDER[0]!) *
    spec.peakConcurrency
  const dayCents = Math.ceil(RESERVED_CENTS_PER_WEIGHT_DAY * weight)
  return Math.ceil(dayCents * RESERVED_TIER_WINDOWS[duration].factor)
}

/** The mock's sellability rule — a wire-faithful stand-in, NOT a sizing
 *  engine. Two named reasons and nothing else:
 *
 *   no_measurement — nothing has been measured for this version, so the
 *                    platform cannot promise anything about it.
 *   over_limit     — the declaration asks for more than the ladders top out
 *                    at, so the platform cannot promise it.
 *
 *  The finer matcher diagnosis stays in `detail`. */
function reservedRefusals(version: ModelVersionRow, decl: ReservedDeclaration): ReservedRefusal[] {
  const refusals: ReservedRefusal[] = []
  const speed = ladderRung(RESERVED_SPEED_LADDER, decl.speedTps)
  const context = ladderRung(RESERVED_CONTEXT_LADDER, decl.contextLength)
  const concurrency = ladderRung(RESERVED_CONCURRENCY_LADDER, decl.peakConcurrency)
  const over: string[] = []
  if (speed === null) over.push(`${decl.speedTps} tok/s is above the top rung (${RESERVED_SPEED_LADDER.at(-1)} tok/s)`)
  if (context === null) over.push(`${decl.contextLength} tokens of context is above the top rung (${RESERVED_CONTEXT_LADDER.at(-1)} tokens)`)
  if (concurrency === null) over.push(`${decl.peakConcurrency} concurrent streams is above the top rung (${RESERVED_CONCURRENCY_LADDER.at(-1)})`)
  if (over.length > 0) {
    refusals.push({ code: 'over_limit', detail: `The declaration exceeds what the platform can promise — ${over.join('; ')}` })
  }
  if (!version.detectionResult?.architecture) {
    refusals.push({
      code: 'no_measurement',
      detail: `Nothing has been measured for version ${version.id} (${version.lifecycleState}) — the platform will not promise an endpoint for an unmeasured checkpoint`,
    })
  }
  return refusals
}

/** The counterfactuals a refusal offers. Each candidate is RE-SOLVED before
 *  it is offered, so the console never gets a button that leads to another
 *  refusal — an alternative that is still refused is dropped. */
function reservedAlternatives(
  db: Db,
  model: ModelRow,
  version: ModelVersionRow,
  decl: ReservedDeclaration,
): ReservedAlternative[] {
  const candidates: ReservedAlternative[] = []
  if (ladderRung(RESERVED_SPEED_LADDER, decl.speedTps) === null) {
    candidates.push({ kind: 'lower_speed', params: { ...decl, speedTps: RESERVED_SPEED_LADDER.at(-1)! } })
  }
  if (ladderRung(RESERVED_CONTEXT_LADDER, decl.contextLength) === null) {
    candidates.push({ kind: 'lower_context', params: { ...decl, contextLength: RESERVED_CONTEXT_LADDER.at(-1)! } })
  }
  if (!version.detectionResult?.architecture) {
    // A sibling version of the SAME model that HAS been measured — the one
    // counterfactual that answers "nothing measured for this checkpoint".
    const sibling = db.versions.find(
      (v) =>
        v.modelId === model.id &&
        v.id !== version.id &&
        v.orgId === model.orgId &&
        v.lifecycleState === 'available' &&
        Boolean(v.detectionResult?.architecture),
    )
    if (sibling) candidates.push({ kind: 'other_version', params: { ...decl, versionId: sibling.id } })
  }
  return candidates.filter((candidate) => {
    const candidateVersion = db.versions.find((v) => v.id === candidate.params.versionId)
    if (!candidateVersion) return false
    return reservedRefusals(candidateVersion, candidate.params).length === 0
  })
}

/** The tier price of a BOUGHT row — read from the quote it was bought from,
 *  so the renewal preview ≡ the renewal debit. */
function rowTierPrice(db: Db, row: DeploymentRow, duration: ReservedDurationRow): number {
  const quote = row.reservedQuoteHandle ? db.reservedQuotes.find((q) => q.handle === row.reservedQuoteHandle) : null
  if (quote) return quote.tiers.find((t) => t.duration === duration)?.priceCents ?? 0
  return row.declaredSpec ? reservedPriceCents(row.declaredSpec, duration) : 0
}

/** The `reserved_endpoint` ledger debit — the wallet pays the tier price, and
 *  the charge is attributed to the client project when there is one (gh #199).
 *  The key is server-derived and stable, so the same order is never billed
 *  twice. */
function debitReservedEndpoint(
  ctx: Ctx,
  orgId: string,
  amountCents: number,
  projectId: string | null,
  idempotencyKey: string,
): void {
  if (ctx.db.contractBalanceEntries.some((e) => e.idempotencyKey === idempotencyKey)) return
  const nowIso = isoNow(ctx.db.now)
  let balance = ctx.db.contractBalances.find((x) => x.orgId === orgId)
  if (!balance) {
    balance = { id: newId('bal'), orgId, balanceCents: 0, remainderMillicents: 0, expiresAt: null, state: 'active', createdAt: nowIso, updatedAt: nowIso }
    ctx.db.contractBalances.push(balance)
  }
  ctx.db.contractBalanceEntries.push({
    id: newId('ent'),
    orgId,
    balanceId: balance.id,
    direction: 'debit',
    amountCents,
    meterKey: 'reserved_endpoint',
    projectId: projectId ?? undefined,
    idempotencyKey,
    createdAt: nowIso,
  })
}

export const registryReservedRoutes: Route[] = [
  // GET /deployments/reserved/packages — the published price list the BILLING
  // page renders (ADR-0041 Track B). `gpuType` narrows to one band (a band
  // key, or a catalog card resolved by its VRAM floor — the mock catalog
  // carries no membership map, so a non-member card resolves by floor where
  // prod would refuse it); an unpriced value is a 400, never an empty list,
  // like the backend.
  //
  // SCOPE (map #40 Out of scope + #41 + #47 §五): this is the BILLING price
  // table, not the deploy path — the deploy wizard prices through the quote.
  {
    method: 'GET',
    pattern: '/deployments/reserved/packages',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      const gpuCountRaw = ctx.query.get('gpuCount')
      const gpuCount = gpuCountRaw === null ? 1 : Number(gpuCountRaw)
      if (!Number.isInteger(gpuCount) || gpuCount < 1) {
        return void fail(ctx, 400, 'core.INVALID_ARGUMENT', 'gpuCount must be a positive integer', { param: 'gpuCount' })
      }
      const gpuType = ctx.query.get('gpuType')
      let bands = Object.keys(MOCK_PACKAGE_RATE_CNY_PER_CARD_HOUR)
      if (gpuType !== null) {
        let band = gpuType in MOCK_PACKAGE_RATE_CNY_PER_CARD_HOUR ? gpuType : undefined
        if (band === undefined) {
          const vramMb = ctx.db.gpuTypes.find((g) => g.id === gpuType)?.vramMb
          const floor = vramMb === undefined ? undefined : MOCK_PACKAGE_BAND_FLOORS_GB.find((gb) => vramMb >= gb * 1024)
          band = floor === undefined ? undefined : `${floor}G`
        }
        if (band === undefined) {
          return void fail(ctx, 400, 'core.INVALID_ARGUMENT', `No published package for GPU type ${gpuType}`, { param: 'gpuType' })
        }
        bands = [band]
      }
      const packages = bands.flatMap((gpuBand) =>
        Object.entries(MOCK_PACKAGE_TIERS).map(([duration, tier]) => ({
          gpuBand,
          duration,
          seconds: tier.seconds,
          multiplier: tier.multiplier,
          priceCents: Math.ceil(
            ((MOCK_PACKAGE_RATE_CNY_PER_CARD_HOUR[gpuBand] as number) / 3600) *
              gpuCount *
              tier.seconds *
              tier.multiplier *
              100,
          ),
        })),
      )
      ok(ctx, 200, { gpuCount, packages })
    },
  },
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
      const speedTps = Number(b.speedTps)
      const contextLength = Number(b.contextLength)
      const peakConcurrency = Number(b.peakConcurrency)
      if (
        !Number.isFinite(speedTps) || speedTps <= 0 ||
        !Number.isFinite(contextLength) || contextLength <= 0 ||
        !Number.isFinite(peakConcurrency) || peakConcurrency <= 0
      ) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'speedTps, contextLength and peakConcurrency must be positive numbers', {
          params: ['speedTps', 'contextLength', 'peakConcurrency'],
        })
        return
      }
      const model = ctx.db.models.find((m) => m.id === modelId && m.orgId === org.orgId && m.lifecycleState !== 'deleted')
      if (!model) return void notFoundInOrg(ctx, 'model-registry.MODEL_NOT_FOUND', 'Model')
      const version = ctx.db.versions.find((v) => v.id === versionId && v.modelId === model.id && v.orgId === org.orgId)
      if (!version) return void notFoundInOrg(ctx, 'model-registry.VERSION_NOT_FOUND', 'Version')

      const declaration: ReservedDeclaration = { modelId: model.id, versionId: version.id, speedTps, contextLength, peakConcurrency }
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
      // sold as the 128 rung, and the echo carries the rungs, not the input.
      const declaredSpec: DeclaredSpecRow = {
        speedTps: ladderRung(RESERVED_SPEED_LADDER, speedTps)!,
        contextLength: ladderRung(RESERVED_CONTEXT_LADDER, contextLength)!,
        peakConcurrency: ladderRung(RESERVED_CONCURRENCY_LADDER, peakConcurrency)!,
      }
      // The echo is the full declaration the platform priced — the model and
      // the version travel with the three raised rungs.
      const echo: ReservedDeclaration = { modelId: model.id, versionId: version.id, ...declaredSpec }
      const now = ctx.db.now()
      // The four package tiers, day → week → month → quarter. A private
      // version's first activation cannot cold-start inside 24h, so its day
      // tier is offered but MARKED (ADR-0041 decision 11) — a fact, not a
      // block.
      const tiers: ReservedTierRow[] = (Object.keys(RESERVED_TIER_WINDOWS) as ReservedDurationRow[]).map((duration) => ({
        duration,
        priceCents: reservedPriceCents(declaredSpec, duration),
        availability: duration === 'day' && version.visibility === 'private' ? 'warmup_required' : 'available',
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
      ok(ctx, 200, {
        sellable: true,
        handle: quote.handle,
        expiresAt: quote.expiresAt,
        echo,
        tiers: quote.tiers,
        warnings: [],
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
      const deployment: DeploymentRow = {
        id: newId('dep'),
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
      // The prepaid draw lands as a `reserved_endpoint` ledger debit — the
      // wallet pays the tier price, attributed to the client project when
      // there is one (gh #199; what /projects/:id/usage sums). The key is
      // derived from the purchase itself, so a replay never debits twice.
      debitReservedEndpoint(ctx, org.orgId, paidCents, projectId, `reserved-purchase:${deployment.id}`)
      ok(ctx, 200, { deployment: toWireDeployment(deployment), paidCents, reservedUntil, duration })
    },
  },
  // GET /deployments/:deploymentId/reserved-price — the tier table of a BOUGHT
  // endpoint, read from the quote the row was bought from: the same prices
  // the quote showed, so preview ≡ bill holds inside the mock too. 404 when
  // the deployment is unknown, 409 when it is not a prepaid reserved endpoint.
  {
    method: 'GET',
    pattern: '/deployments/:deploymentId/reserved-price',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const d = ctx.db.deployments.find((x) => x.id === ctx.params.deploymentId && x.orgId === org.orgId)
      if (!d) return void notFoundInOrg(ctx, 'deployment-lifecycle.DEPLOYMENT_NOT_FOUND', 'Deployment')
      if (d.billingMode !== 'prepaid' || !d.reservedQuoteHandle) {
        fail(ctx, 409, 'deployment-lifecycle.INVALID_STATE_TRANSITION', `Deployment ${d.id} is not a prepaid reserved endpoint`)
        return
      }
      const quote = ctx.db.reservedQuotes.find((q) => q.handle === d.reservedQuoteHandle)
      if (!quote) {
        fail(ctx, 409, 'deployment-lifecycle.INVALID_STATE_TRANSITION', `Deployment ${d.id} has no quote to price from`)
        return
      }
      ok(ctx, 200, { tiers: quote.tiers })
    },
  },
  // POST /deployments/:deploymentId/renew — CAS on expectedReservedUntil;
  // a stale base answers 409 (already-renewed / refetch), never double-extends.
  // The CAS base IS the idempotency key (ADR-0052 #47) — there is no
  // `idempotencyKey` field.
  {
    method: 'POST',
    pattern: '/deployments/:deploymentId/renew',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const d = ctx.db.deployments.find((x) => x.id === ctx.params.deploymentId && x.orgId === org.orgId)
      if (!d) return void notFoundInOrg(ctx, 'deployment-lifecycle.DEPLOYMENT_NOT_FOUND', 'Deployment')
      if (d.billingMode !== 'prepaid') {
        fail(ctx, 409, 'deployment-lifecycle.INVALID_STATE_TRANSITION', `Deployment ${d.id} is not a prepaid reserved endpoint`)
        return
      }
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['duration', 'expectedReservedUntil'])) return
      const duration = String(b.duration) as ReservedDurationRow
      if (!(duration in RESERVED_TIER_WINDOWS)) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `Unknown duration ${duration}`, { param: 'duration' })
        return
      }
      if (d.reservedUntil !== b.expectedReservedUntil) {
        fail(ctx, 409, 'deployment-lifecycle.RESERVATION_CONFLICT', 'Reservation window changed — refetch before renewing')
        return
      }
      const base = Math.max(ctx.db.now(), Date.parse(d.reservedUntil!))
      d.reservedUntil = new Date(base + RESERVED_TIER_WINDOWS[duration].seconds * 1000).toISOString()
      d.reservedDuration = duration
      d.updatedAt = isoNow(ctx.db.now)
      const paidCents = rowTierPrice(ctx.db, d, duration)
      // A renewal is more time bought: the wallet pays it, attributed to the
      // DEPLOYMENT's own client project. The CAS base IS the idempotency key
      // — a replayed renewal refuses above, before its debit, so the same
      // order is never billed twice.
      debitReservedEndpoint(
        ctx,
        org.orgId,
        paidCents,
        d.projectId ?? null,
        `reserved-endpoint-renew:${d.id}:${String(b.expectedReservedUntil)}`,
      )
      ok(ctx, 200, { deployment: toWireDeployment(d), paidCents, reservedUntil: d.reservedUntil, duration })
    },
  },
]

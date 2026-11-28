// In-memory mock database runtime — construction, helpers, catalogs and timings.
// The row shapes + `Db` container type live in ./rows (split for file size, #37).

import type { Db, GpuTypeRow, OrgRow } from './rows'

export const GPU_CATALOG: GpuTypeRow[] = [
  { id: 'A100-80G', vramMb: 81920, pricePerSecondCny: 0.0061 },
  { id: 'A100-40G', vramMb: 40960, pricePerSecondCny: 0.0034 },
  { id: 'L20-48G', vramMb: 49152, pricePerSecondCny: 0.0021 },
  { id: 'L40S-48G', vramMb: 49152, pricePerSecondCny: 0.0027 },
  { id: 'H20-96G', vramMb: 98304, pricePerSecondCny: 0.0089 },
  { id: '4090-24G', vramMb: 24576, pricePerSecondCny: 0.0012 },
]

// State-machine dwell times (ms) — compressed vs prod (30-120s) so the whole
// lifecycle is observable in a demo without waiting minutes. coldStartMs is
// deliberately SHORTER than the advertised Retry-After (5s) so a tick at 1s
// granularity always flips the deployment to ready before the client retries.
export const TIMINGS = {
  versionValidationMs: 6000, // validating → available
  deployment: { creating: 2000, provisioning: 3000, loading: 3000 },
  coldStartMs: 4000, // cold_starting → ready (warm-pool fast path, < Retry-After: 5)
  idleAfterMs: 600_000, // ready → idle after 10min (prod: idleTimeoutSeconds) — long enough for a demo session
  training: { queued: 3000, provisioning: 3000, initializing: 3000, finalizing: 3000, checkpointing: 2500, cancelling: 3000 },
  trainingRunMs: 45_000, // running progress 0 → 100
  eval: { queued: 2000, running: 9000 }, // §6.3: queued → running → completed; ~11s so a 3s poll sees all states
} as const

export const PROGRESS_TOTAL = 500

let counter = 0
export function newId(prefix: string): string {
  counter += 1
  const t = Date.now().toString(36).toUpperCase()
  const c = counter.toString(36).toUpperCase().padStart(4, '0')
  const r = Math.random().toString(36).toUpperCase().slice(2, 6)
  return `01J${prefix.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6).padEnd(6, 'X')}${t}${c}${r}`
}

/**
 * An ORG id is minted as a uuid, not in the `01J…` shape the other entities
 * use: `orgId` is a uuid column on the wire, and the org-guard admits nothing
 * else (the backend parses `z.string().uuid()` at
 * src/modules/org-guard/service.ts:87,136; the mock mirrors it in
 * mock/handlers/util.ts). An org the console just created through
 * `POST /orgs` has to survive the very next org-scoped call — minting it in
 * the ULID-ish style would hand the client an id its own next request 400s on.
 */
export function newOrgId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  // Engine without randomUUID (the mock runs in node and in the browser): a
  // v4-shaped fallback, since the shape is what the guard checks.
  const hex = (n: number) =>
    Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('')
  return `${hex(8)}-${hex(4)}-4${hex(3)}-8${hex(3)}-${hex(12)}`
}

export function isoNow(now: () => number): string {
  return new Date(now()).toISOString()
}

export function createDb(now: () => number = Date.now): Db {
  return {
    users: [],
    orgs: [],
    memberships: [],
    sessions: new Map(),
    phoneOtps: new Map(),
    apiKeys: [],
    models: [],
    versions: [],
    gpuTypes: GPU_CATALOG.map((g) => ({ ...g })),
    deployments: [],
    deploymentFailureFacts: [],
    reservedQuotes: [],
    datasets: [],
    jobs: [],
    evalRuns: [],
    blobs: new Map(),
    mpuUploads: new Map(),
    mpuParts: new Map(),
    usage: [],
    storageUsage: [],
    billingLines: [],
    trades: [],
    invoices: [],
    contractOrders: [],
    contractPayments: [],
    contractBalances: [],
    creditGrants: [],
    referralBindings: [],
    contractBalanceEntries: [],
    projects: [],
    projectDeliveries: [],

    notifications: [],
    auditEntries: [],
    announcements: [],
    now,
  }
}

export function findOrg(db: Db, orgId: string | undefined): OrgRow | null {
  if (!orgId) return null
  return db.orgs.find((o) => o.id === orgId) ?? null
}

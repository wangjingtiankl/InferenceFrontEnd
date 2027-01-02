import type { Db, GpuTypeRow, OrgRow } from './rows'

export const GPU_CATALOG: GpuTypeRow[] = [
  { id: 'A100-80G', vramMb: 81920, pricePerSecondCny: 0.0061 },
  { id: 'A100-40G', vramMb: 40960, pricePerSecondCny: 0.0034 },
  { id: 'L20-48G', vramMb: 49152, pricePerSecondCny: 0.0021 },
  { id: 'L40S-48G', vramMb: 49152, pricePerSecondCny: 0.0027 },
  { id: 'H20-96G', vramMb: 98304, pricePerSecondCny: 0.0089 },
  { id: '4090-24G', vramMb: 24576, pricePerSecondCny: 0.0012 },
]

export const TIMINGS = {
  versionValidationMs: 6000,
  deployment: { creating: 2000, provisioning: 3000, loading: 3000 },
  coldStartMs: 4000,
  idleAfterMs: 600_000,
  training: { queued: 3000, provisioning: 3000, initializing: 3000, finalizing: 3000, checkpointing: 2500, cancelling: 3000 },
  trainingRunMs: 45_000,
  eval: { queued: 2000, running: 9000 },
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

export function newOrgId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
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
    dedicatedProfiles: [],
    deployments: [],
    deploymentFailureFacts: [],
    reservedQuotes: [],
    datasets: [],
    jobs: [],
    evalRuns: [],
    blobs: new Map(),
    blobContents: new Map(),
    mpuPartTexts: new Map(),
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
    creditGrantEntries: [],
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

// In-memory mock database for the backend-less dev experience (VITE_MOCK=true).
// Entities mirror src/types/api.ts (which mirrors openapi.yaml). All state lives in
// process memory: `pnpm dev` restarts reset to seed(). Timers drive the deployment
// (§6.1) and training (§6.2) state machines via tick() on a 1s interval.
// State unions come from src/lib/states.ts — `import type` only, erased at
// transpile, so the mock keeps zero runtime imports from src/.

import type { DeploymentState, EvalRunState, ModelState, ModelVersionState, TrainingState } from '../src/lib/states'

export type UserRow = {
  id: string
  email: string
  name: string
  password: string // plaintext — mock only, never a real credential store
  phone?: string // E.164, set by /auth/phone/register (email becomes <phone>@phone.local)
  createdAt: string
}

/** Stored OTP for /auth/phone/* — mirrors module-auth's auth_phone_otps. */
export type PhoneOtpRow = {
  code: string
  sentAt: number
  expiresAt: number
  attempts: number
  consumed?: boolean // kept after consume so the 60s resend interval still applies
}

export type OrgRow = {
  id: string
  name: string
  slug: string
  createdAt: string
}

export type OrgMember = { orgId: string; userId: string; role: 'owner' | 'admin' | 'member'; joinedAt?: string }

export type SessionRow = { token: string; userId: string; expiresAt: number }

export type ApiKeyRow = {
  id: string
  orgId: string
  name: string
  prefix: string
  key: string // plaintext sk-* — mock gateway matches on it
  scopes: string[]
  revoked?: boolean
  createdAt: string
}

export type DetectionResultRow = {
  family: string
  architecture?: string | null
  parameterCount?: number
  quantizationState?: { kind: 'none' | 'prequantized'; method?: string | null; bits?: number | null }
  confidence: 'high' | 'medium' | 'low' | 'very_low'
  warnings?: string[]
  compatibleRuntimes?: { runtime: string; priority: number }[]
  minVramMb?: number
  detectedVia?: number
}

export type ModelRow = {
  id: string
  orgId: string
  name: string
  description?: string | null
  defaultVersionId: string | null
  lifecycleState: ModelState
  createdAt: string
  updatedAt: string
}

export type ModelVersionRow = {
  id: string
  orgId: string
  modelId: string
  versionNumber: number
  tag?: string | null
  lifecycleState: ModelVersionState
  visibility: 'private' | 'public'
  manifestUri: string
  detectionResult: DetectionResultRow | null
  lineageType: 'upload' | 'fine_tune' | 'quantize'
  parentModelId?: string | null
  parentVersionId?: string | null
  sourceJobId?: string | null
  /** Provenance (ADR-0026): 'hub' = imported from a model hub; default 'upload'. */
  source?: 'upload' | 'hub'
  /** Hub identity for source='hub': `{repoId}@{revision}`. */
  hubRef?: string | null
  /** Non-null = weight bytes fully staged in object storage ("pinned"). */
  stagedAt?: string | null
  createdAt: string
  updatedAt: string
}

export type GpuTypeRow = { id: string; vramMb: number; pricePerSecondCny: number }

// Persisted lifecycle event — mirrors the core_outbox_events rows the real
// timeline route reads (kind = `deployments.deployment.*`, cause = the derived
// human-readable detail). Only emitted kinds land here (created/ready/idle/
// scaled_to_zero/failed/deleted), never the transient state names.
export type DeploymentEventRow = {
  kind: string
  code?: string
  cause?: string
  at: string
}

export type DeploymentRow = {
  id: string
  orgId: string
  modelId: string
  versionId: string
  name: string
  state: DeploymentState
  gpuType: string
  gpuCount: number
  tensorParallelSize?: number
  pipelineParallelSize?: number
  runtimeConfig?: Record<string, unknown>
  idleTimeoutSeconds: number
  endpointUrl: string | null
  /** Billing surface (ADR-0041): 'metered' | 'internal' | 'prepaid' — required
   *  on every wire row (backend deploymentSchema). */
  billingMode: 'metered' | 'internal' | 'prepaid'
  /** Idle-sweep pin (catalog warm set). */
  keepWarm: boolean
  /** Track B reservation window end (ISO 8601) — null for paygo rows. */
  reservedUntil: string | null
  /** Mirrors deployments.failure_* — absent entirely when the row carries none. */
  failure?: { code?: string; cause?: string; logTail?: string }
  events: DeploymentEventRow[]
  stateChangedAt: number
  createdAt: string
  updatedAt: string
}

export type DatasetRow = {
  id: string
  orgId: string
  name: string
  format: 'jsonl' | 'csv' | 'parquet' | 'hf_dataset'
  schema: { fields?: Record<string, string> }
  rowCount: number
  manifestUri: string
  createdAt: string
  updatedAt: string
}

export type TrainingJobRow = {
  id: string
  orgId: string
  baseModelId: string
  baseVersionId: string
  datasetId: string
  method: 'sft' | 'dpo' | 'lora' | 'qlora' | 'full_ft' | 'ppo'
  hyperparameters?: Record<string, unknown>
  gpuType: string
  gpuCount: number
  state: TrainingState
  spec?: Record<string, unknown>
  outputVersionId: string | null
  error?: string | null
  resumeCount: number
  oom: boolean
  progressStep: number // 0..PROGRESS_TOTAL
  stateChangedAt: number
  createdAt: string
  updatedAt: string
}

// Eval run (§6.3 4-state) — mirrors src/modules/eval/service.ts wire shapes.

export type EvalScorerRow = {
  type: 'exact_match' | 'contains' | 'judge'
  caseSensitive: boolean
  trimWhitespace: boolean
  /** judge only: model-registry version grading outputs (LLM grader). */
  judgeVersionId?: string
  /** judge only: grading instruction passed into each judge prompt. */
  rubric?: string
}

export type EvalLegSummaryRow = {
  leg: 'candidate' | 'base'
  versionId: string
  gpuType: string
  gpuSeconds: number
  gpuCount: number
  costCny: number
  avgScore: number
  passRate: number
  passedCount: number
  totalCount: number
}

export type EvalExampleScoreRow = {
  index: number
  input: string
  expected: string
  actual: string
  score: 0 | 1
  detail: string
}

export type EvalReportRow = {
  runId: string
  datasetId: string
  scorer: EvalScorerRow
  gpuType: string
  candidate: { versionId: string; summary: EvalLegSummaryRow; examples: EvalExampleScoreRow[] }
  base: { versionId: string; summary: EvalLegSummaryRow; examples: EvalExampleScoreRow[] }
  comparison: { candidateAvgScore: number; baseAvgScore: number; delta: number; winner: 'candidate' | 'base' | 'tie' }
}

export type EvalRunRow = {
  id: string
  orgId: string
  candidateVersionId: string
  baseVersionId: string
  datasetId: string
  state: EvalRunState
  scorer: EvalScorerRow
  gpuType: string
  examplesCount: number
  candidateSummary: EvalLegSummaryRow | null
  baseSummary: EvalLegSummaryRow | null
  reportUri: string | null
  /** Mock stores the report inline (real backend: object storage behind reportUri). */
  report: EvalReportRow | null
  error: string | null
  stateChangedAt: number
  createdAt: string
  updatedAt: string
}

export type BlobRow = { sha256: string; orgId: string; sizeBytes: number; refcount: number; createdAt: string }

// Multipart upload session (artifact-storage multipart/*). Parts are keyed
// `${uploadId}:${partNumber}` in mpuParts; both maps are cleared on complete/abort.
export type MpuUploadRow = { uploadId: string; key: string; partSize: number; sizeBytes: number; orgId: string; createdAt: string }
export type MpuPartRow = { partNumber: number; etag: string; size: number }

export type UsageRecordRow = {
  periodStart: string
  periodEnd: string
  qty: number
  costCny: number
}

// inference_billing_lines mirror — one row per billed unit (ADR-0027). The
// tenant wire carries no providerId/source-cost; ids are zero-padded
// sequential so `id > cursor` keyset walks mirror ULID mint order.
export type InferenceBillingLineRow = {
  id: string
  orgId: string
  kind: 'request' | 'occupancy_cycle' | 'media_job'
  deploymentId: string
  requestId: string | null
  cycleId: string | null
  gpuType: string
  gpuCount: number
  billedGpuSeconds: number
  costCny: number
  isColdStart: boolean
  forwardPassSeconds: number | null
  coldStartSeconds: number | null
  activeSeconds: number | null
  idleSeconds: number | null
  grantSources: { reason: string; cents: number }[]
  billedAt: string
}

// billing_reconcile_trades mirror — the invoicing module matches trades by the
// globally-unique out_trade_no (支付宝商户订单号); only 'confirmed' (settled)
// trades can be invoiced.
export type TradeRow = {
  outTradeNo: string
  orgId: string
  userId: string
  status: 'pending' | 'confirmed' | 'closed'
  amountCents: number
  createdAt: string
}

// billing_invoice_ledger mirror — camelCase projection of the invoicing module's
// service.ts InvoiceRow. POST only ever writes status='requested';
// amountCents/invoiceNumber backfill and issued/voided belong to the back office.
export type InvoiceRow = {
  id: string
  orgId: string
  userId: string
  outTradeNo: string
  titleType: 'personal' | 'company'
  title: string
  taxId: string | null
  amountCents: number | null
  invoiceNumber: string | null
  status: 'requested' | 'issued' | 'voided'
  createdAt: string
  updatedAt: string
  issuedAt: string | null
}

// contract_orders mirror — contract-settlement module (ADR-0030). Orders start
// 'draft'; confirm → 'confirmed' on terms (settlementPeriodDays set) or
// 'settled' for prepay (period NULL → synthetic 'prepay-confirm' full receipt in
// the same transaction). `overdue` is computed at the wire boundary (a confirmed
// terms order past its settlement interval), never stored. No plan/reservationId —
// the backend's createContractOrderSchema/contractOrderSchema carry neither.
export type ContractOrderRow = {
  id: string
  orgId: string
  amountCents: number
  settlementPeriodDays: number | null
  titleType: 'personal' | 'company'
  title: string
  taxId: string | null
  state: 'draft' | 'confirmed' | 'settled' | 'cancelled'
  createdAt: string
  updatedAt: string
}

// contract_payments mirror — receipts are the ONLY credit driver of the pooled
// balance; idempotent per (org, order, reference).
export type ContractPaymentRow = {
  id: string
  orgId: string
  orderId: string
  amountCents: number
  reference: string
  receivedAt: string
  createdAt: string
}

// contract_balances mirror — one pooled row per org (exists only after the
// first credit lands; {balance:null} is a valid GET answer).
export type ContractBalanceRow = {
  id: string
  orgId: string
  balanceCents: number
  remainderMillicents: number
  expiresAt: string | null
  state: 'active' | 'expired' | 'breakage'
  createdAt: string
  updatedAt: string
}

// contract_balance_entries mirror — credit from payment receipts
// (idempotency key `order-payment:<orderId>:<reference>`), debit from drawdowns.
// `kind` classifies the credit side for reconciliation (dogfood #6): a promo
// grant must not render as a paid top-up. Debits are named by meterKey instead.
export type ContractBalanceEntryRow = {
  id: string
  orgId: string
  balanceId: string
  direction: 'credit' | 'debit'
  /** Credit-side classification — topup (wallet funding), order-payment
   *  (contract receipt), grant (promotional). Optional: rows without it fall
   *  back to the plain credit label on the console. */
  kind?: 'topup' | 'order-payment' | 'grant'
  amountCents: number
  meterKey: string | null
  idempotencyKey: string
  createdAt: string
}

// org_credit_grants mirror (ADR-0037, narrowed by ADR-0042) — the platform
// GRANT ledger, deliberately separate from contract_balances: a grant is
// never refundable, never invoiced, drawn before the paid pool, and it
// lapses. Deposit-gated only now: `first-topup` (1:1 match, ¥50 cap) lands
// on the first confirmed top-up and `referral` (¥20 a side) lands after the
// invitee's top-up ages seven days without a refund — no unconditional
// launch grant exists anymore. `sourceOrgId` names the counterparty on a
// referral grant (the invitee on the inviter's row and vice versa).
export type CreditGrantRow = {
  id: string
  orgId: string
  amountCents: number
  reason: 'launch' | 'licence' | 'ops' | 'first-topup' | 'referral'
  sourceOrgId: string | null
  channel: string
  source: string | null
  issuedAt: string
}

// referral_bindings mirror (ADR-0042 decision 3) — the once-ever invitee→
// inviter edge. The invite code is the inviter's org id; a binding issues
// NO money — it is the fact the referral reward rows hang off once the
// invitee's first top-up settles and ages seven refund-free days.
export type ReferralBindingRow = {
  id: string
  orgId: string
  inviterOrgId: string
  channel: string
  source: string | null
  createdAt: string
}

// notification_entries mirror — the wire shape GET /notifications/inbox
// serves, copied from the vendored hub's own declaration (camelCase, nullable
// timestamps). `data` is the free-form jsonb payload; a notice's call to
// action travels in `data.actionUrl` (there is no url column).
export type NotificationRow = {
  id: string
  orgId: string
  userId: string
  eventType: string
  sourceModule: string | null
  sourceId: string | null
  category: string
  priority: string
  title: string
  body: string
  data: Record<string, unknown> | null
  actorId: string | null
  locale: string | null
  readAt: string | null
  archivedAt: string | null
  expiresAt: string | null
  createdAt: string
}

// platform announcements mirror — the backend's announcements module rows.
// Platform-level broadcast board: deliberately NO orgId (identical for every
// reader incl. unauthenticated landing visitors). startsAt/endsAt form the
// publish window (NULL start = live now, NULL end = permanent).
export type AnnouncementRow = {
  id: string
  kind: 'activity' | 'announcement'
  pinned: boolean
  titleZh: string
  bodyZh: string
  titleEn: string | null
  bodyEn: string | null
  actionUrl: string | null
  startsAt: string | null
  endsAt: string | null
  createdBy: string
  createdAt: string
  updatedAt: string
}

export type Db = {
  users: UserRow[]
  orgs: OrgRow[]
  memberships: OrgMember[]
  sessions: Map<string, SessionRow>
  phoneOtps: Map<string, PhoneOtpRow>
  apiKeys: ApiKeyRow[]
  models: ModelRow[]
  versions: ModelVersionRow[]
  gpuTypes: GpuTypeRow[]
  deployments: DeploymentRow[]
  datasets: DatasetRow[]
  jobs: TrainingJobRow[]
  evalRuns: EvalRunRow[]
  blobs: Map<string, BlobRow>
  mpuUploads: Map<string, MpuUploadRow>
  mpuParts: Map<string, MpuPartRow>
  usage: UsageRecordRow[]
  billingLines: InferenceBillingLineRow[]
  trades: TradeRow[]
  invoices: InvoiceRow[]
  contractOrders: ContractOrderRow[]
  contractPayments: ContractPaymentRow[]
  contractBalances: ContractBalanceRow[]
  contractBalanceEntries: ContractBalanceEntryRow[]
  creditGrants: CreditGrantRow[]
  referralBindings: ReferralBindingRow[]
  notifications: NotificationRow[]
  announcements: AnnouncementRow[]
  now: () => number
}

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
    datasets: [],
    jobs: [],
    evalRuns: [],
    blobs: new Map(),
    mpuUploads: new Map(),
    mpuParts: new Map(),
    usage: [],
    billingLines: [],
    trades: [],
    invoices: [],
    contractOrders: [],
    contractPayments: [],
    contractBalances: [],
    creditGrants: [],
    referralBindings: [],
    contractBalanceEntries: [],

    notifications: [],
    announcements: [],
    now,
  }
}

export function findOrg(db: Db, orgId: string | undefined): OrgRow | null {
  if (!orgId) return null
  return db.orgs.find((o) => o.id === orgId) ?? null
}

export function orgModels(db: Db, orgId: string): ModelRow[] {
  return db.models.filter((m) => m.orgId === orgId && m.lifecycleState !== 'deleted')
}

export function modelVersions(db: Db, orgId: string, modelId: string): ModelVersionRow[] {
  return db.versions.filter((v) => v.orgId === orgId && v.modelId === modelId && v.lifecycleState !== 'deleted')
}

export function orgDeployments(db: Db, orgId: string): DeploymentRow[] {
  return db.deployments.filter((d) => d.orgId === orgId)
}

export function orgDatasets(db: Db, orgId: string): DatasetRow[] {
  return db.datasets.filter((d) => d.orgId === orgId)
}

export function orgJobs(db: Db, orgId: string): TrainingJobRow[] {
  return db.jobs.filter((j) => j.orgId === orgId)
}

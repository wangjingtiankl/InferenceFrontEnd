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
type PhoneOtpRow = {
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

type SessionRow = { token: string; userId: string; expiresAt: number }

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
  /** The FACT's own date (wire `detectedAt`, gh #249) — an inherited copy carries the
   *  parent's date (never the copy time); a legacy row has none. */
  detectedAt?: string | null
  lineageType: 'upload' | 'fine_tune'
  parentModelId?: string | null
  parentVersionId?: string | null
  sourceJobId?: string | null
  /** Provenance (ADR-0026): 'hub' = imported from a model hub; default 'upload'. */
  source?: 'upload' | 'hub'
  /** Hub identity for source='hub': `{repoId}@{revision}`. */
  hubRef?: string | null
  createdAt: string
  updatedAt: string
}

export type GpuTypeRow = { id: string; vramMb: number; pricePerSecondCny: number }

// Persisted lifecycle event — mirrors the core_outbox_events rows the real
// timeline route reads (kind = `deployments.deployment.*`, cause = the derived
// human-readable detail). Only emitted kinds land here (created/ready/idle/
// scaled_to_zero/failed/deleted), never the transient state names.
type DeploymentEventRow = {
  kind: string
  code?: string
  cause?: string
  at: string
}

/** The promise a reserved endpoint was bought for (ADR-0052 / #47) — the
 *  LADDER RUNGS the platform priced, frozen on the row. Null on a row bought
 *  before the promise contract: the console renders a 历史包 badge instead of
 *  an invented promise. TWO ARMS (ADR-0084): a token promise carries the
 *  context axis, a speech promise (RTF, streams) has none. */
export type LlmDeclaredSpecRow = {
  speedTps: number
  contextLength: number
  peakConcurrency: number
}

export type SpeechDeclaredSpecRow = {
  speedRtf: number
  peakConcurrency: number
}

export type DeclaredSpecRow = LlmDeclaredSpecRow | SpeechDeclaredSpecRow

/** ADR-0041 duration tiers — the only purchasable reserved windows. */
export type ReservedDurationRow = 'day' | 'week' | 'month' | 'quarter'

/** One purchasable window: its all-inclusive price (CNY cents) and whether it
 *  can be bought right now. */
export type ReservedTierRow = {
  duration: ReservedDurationRow
  priceCents: number
  availability: 'available' | 'unavailable'
}

/** A quote the platform will sell (ADR-0052 ticket #47) — the mock's quote
 *  store. The handle is opaque, tenant-bound, expiring and single-use; it
 *  names the frozen arrangement, and the purchase reads the arrangement back
 *  from HERE — never from a client-stated plan. */
export type ReservedQuoteRow = {
  handle: string
  orgId: string
  modelId: string
  versionId: string
  /** The ladder rungs the platform priced (the promise). */
  declaredSpec: DeclaredSpecRow
  /** The four tiers, day → week → month → quarter. */
  tiers: ReservedTierRow[]
  /** The handle's expiry (ISO 8601). */
  expiresAt: string
  /** The purchase that spent it; null = unspent. The handle IS the
   *  idempotency key, so this row is the replay ledger. */
  consumedBy: { deploymentId: string; duration: ReservedDurationRow; name: string; paidCents: number } | null
  createdAt: string
}

export type ColdStartEstimateRow = {
  samples: number
  p90Ms: number | null
  observedMinMs: number | null
  observedMaxMs: number | null
  estimatedReadyAt: string | null
  provenance: 'measured' | 'derived' | 'heuristic' | 'quote'
}

export type DeploymentRow = {
  id: string
  orgId: string
  modelId: string
  versionId: string
  name: string
  state: DeploymentState
  /** The machine facts. ADR-0052 (#47) took them OFF THE WIRE: they stay in
   *  the row as fulfillment and billing evidence and are never published. */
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
  /** Idle-sweep pin (platform warm set). */
  keepWarm: boolean
  /** Track B reservation window end (ISO 8601) — null for paygo rows. */
  reservedUntil: string | null
  /** ADR-0052 (#47) — the promise this endpoint was bought for; null on a row
   *  bought before the promise contract (and on every metered row). */
  declaredSpec: DeclaredSpecRow | null
  /** The bought package term; null on metered rows and on legacy rows. */
  reservedDuration: ReservedDurationRow | null
  /** Internal: the quote this row was bought from — the tier table lives
   *  there, so preview ≡ bill holds inside the mock too. Never published. */
  reservedQuoteHandle: string | null
  /** gh #199 client-project attribution — null = unattributed. */
  projectId?: string | null
  /**
   * gh #278 — the slice's measured cold-start window. The mock stores it as the
   * backend would: a derived P90 (+ point ETA) at/above the 20-sample floor, a
   * measured min–max interval below it. `toWireDeployment` publishes it ONLY in
   * the warming states and null elsewhere — the machine never crosses the wire,
   * only the wait.
   */
  coldStartEstimate?: ColdStartEstimateRow | null
  /** Mirrors deployments.failure_* — absent entirely when the row carries none. */
  failure?: { code?: string; cause?: string; logTail?: string }
  events: DeploymentEventRow[]
  stateChangedAt: number
  createdAt: string
  updatedAt: string
}

export type DeploymentFailureFactRow = {
  deploymentId: string
  orgId: string
  failureCode: string | null
  failureMessage: string | null
  failedAt: string | null
  deletedAt: string | null
}

export type DatasetRow = {
  id: string
  orgId: string
  name: string
  format: 'jsonl' | 'csv' | 'parquet' | 'hf_dataset'
  schema: { fields?: Record<string, string> }
  rowCount: number
  manifestUri: string
  /** gh #199 client-project attribution — null = unattributed. */
  projectId?: string | null
  deletedAt?: string | null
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
  /** gh #199 client-project attribution — null = unattributed. */
  projectId?: string | null
  outputVersionId: string | null
  error?: string | null
  resumeCount: number
  oom: boolean
  progressStep: number // 0..PROGRESS_TOTAL
  /** Immutable locked resume price (CNY cents, ADR-0049) persisted at submit. */
  readonly lockedResumePriceCents: number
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
  /** The leg's OWN charge — what the wallet actually drew (#61). */
  chargedCny: number | null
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
  /** ADR-0050 decision 1: 'single' scored one version — no base leg, no comparison. */
  mode: 'paired' | 'single'
  candidate: { versionId: string; summary: EvalLegSummaryRow; examples: EvalExampleScoreRow[] }
  base?: { versionId: string; summary: EvalLegSummaryRow; examples: EvalExampleScoreRow[] }
  comparison?: { candidateAvgScore: number; baseAvgScore: number; delta: number; winner: 'candidate' | 'base' | 'tie' }
  passRateStats?: EvalPassRateStatsRow
}

/** Wilson score interval on a single leg's pass rate — the report's own spread. */
export type EvalPassRateStatsRow = {
  n: number
  requestedExamples: number
  passedCount: number
  interval: [number, number]
  measurement: string
}

export type EvalRunRow = {
  id: string
  orgId: string
  candidateVersionId: string
  /** NULL exactly when mode is 'single' — mirrors the backend column's CHECK. */
  baseVersionId: string | null
  mode: 'paired' | 'single'
  datasetId: string
  state: EvalRunState
  scorer: EvalScorerRow
  gpuType: string
  examplesCount: number
  candidateSummary: EvalLegSummaryRow | null
  baseSummary: EvalLegSummaryRow | null
  /** The ONE fee slot: what the run was charged (#61). NULL until charged. */
  chargedCny: number | null
  reportUri: string | null
  /** gh #199 client-project attribution — null = unattributed. */
  projectId?: string | null
  /** Mock stores the report inline (real backend: object storage behind reportUri). */
  report: EvalReportRow | null
  error: string | null
  stateChangedAt: number
  createdAt: string
  updatedAt: string
}

type BlobRow = { sha256: string; orgId: string; sizeBytes: number; refcount: number; createdAt: string }

// Multipart upload session (artifact-storage multipart/*). Parts are keyed
// `${uploadId}:${partNumber}` in mpuParts; both maps are cleared on complete/abort.
type MpuUploadRow = { uploadId: string; key: string; partSize: number; sizeBytes: number; orgId: string; createdAt: string }
type MpuPartRow = { partNumber: number; etag: string; size: number }

type UsageRecordRow = {
  periodStart: string
  periodEnd: string
  qty: number
  costCny: number
}

export type StorageUsageRow = {
  orgId: string
  periodStart: string
  periodEnd: string
  gbHours: number
  costCny: number
}

// inference_billing_lines mirror — one row per billed unit (ADR-0027). The
// tenant wire carries no providerId/source-cost; ids are zero-padded
// sequential so `id > cursor` keyset walks mirror ULID mint order. The CARD
// (gpuType/gpuCount) stays on the row as the metering basis (ADR-0052 §billing
// face): the tenant line names no card type and no card count.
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
  /** gh #199 order-checkout: set when the trade pays a contract order (the
   *  reconcile sweep settles the ORDER, never the wallet). null = wallet topup. */
  orderId?: string | null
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
  /** XOR with orderId — null when the invoice is for a contract order. */
  outTradeNo: string | null
  /** XOR with outTradeNo — null when the invoice is for a checkout trade. */
  orderId?: string | null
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
type ContractPaymentRow = {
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
  /** gh #199 — the client project a debit is attributable to; null on credits. */
  projectId?: string | null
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
type CreditGrantRow = {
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
type ReferralBindingRow = {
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
type NotificationRow = {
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

// audit_entries mirror — the framework's audit ledger, the wire shape
// GET /audit/entries serves. `id` is a ULID (the keyset cursor AND the sort
// key — newer rows sort higher); `actorId` is 'anonymous' for pre-session
// rows; `details` is the free-form jsonb payload (the mutation-audit rows
// carry {path, params, status, ms, traceId, requestId}).
export type AuditEntryRow = {
  id: string
  orgId: string
  actorId: string
  action: string
  resourceType: string | null
  resourceId: string | null
  details: Record<string, unknown> | null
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

// projects mirror (gh #199 slice 1) — the delivery workbench's client
// dimension: an org-owned attribution label (the end client never logs in).
// 'active' takes new attribution; 'archived' refuses it (409) but stays readable.
export type ProjectRow = {
  id: string
  orgId: string
  name: string
  /** The end client's label as it appears on deliverables — null = project name. */
  clientLabel: string | null
  status: 'active' | 'archived'
  createdAt: string
  updatedAt: string
}

// project_deliveries mirror — a packaged handover manifest. Items ref
// endpoints (deployments), reports (eval runs), versions and fine_tune
// adapters (model versions); export renders the white-label markdown.
export type ProjectDeliveryRow = {
  id: string
  orgId: string
  projectId: string
  title: string
  items: { kind: 'endpoint' | 'report' | 'version' | 'adapter'; refId: string }[]
  createdBy: string
  createdAt: string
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
  /** Durable failure facts outlive the deployment row after DELETE (gh #303). */
  deploymentFailureFacts: DeploymentFailureFactRow[]
  /** The reserved quote store (ADR-0052 / #47) — the handles the platform
   *  issued and the tiers they froze. The purchase reads the arrangement
   *  back from here. */
  reservedQuotes: ReservedQuoteRow[]
  datasets: DatasetRow[]
  jobs: TrainingJobRow[]
  evalRuns: EvalRunRow[]
  blobs: Map<string, BlobRow>
  mpuUploads: Map<string, MpuUploadRow>
  mpuParts: Map<string, MpuPartRow>
  usage: UsageRecordRow[]
  storageUsage: StorageUsageRow[]
  billingLines: InferenceBillingLineRow[]
  trades: TradeRow[]
  invoices: InvoiceRow[]
  contractOrders: ContractOrderRow[]
  contractPayments: ContractPaymentRow[]
  contractBalances: ContractBalanceRow[]
  contractBalanceEntries: ContractBalanceEntryRow[]
  creditGrants: CreditGrantRow[]
  referralBindings: ReferralBindingRow[]
  projects: ProjectRow[]
  projectDeliveries: ProjectDeliveryRow[]
  notifications: NotificationRow[]
  auditEntries: AuditEntryRow[]
  announcements: AnnouncementRow[]
  now: () => number
}

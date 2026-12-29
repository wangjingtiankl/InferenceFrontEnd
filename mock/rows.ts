import type { DeploymentState, EvalRunState, ModelState, ModelVersionState, TrainingState } from '../src/lib/states'
export type UserRow = {
  id: string
  email: string
  name: string
  password: string
  phone?: string
  createdAt: string
}

type PhoneOtpRow = {
  code: string
  sentAt: number
  expiresAt: number
  attempts: number
  consumed?: boolean
}

export type OrgRow = {
  id: string
  name: string
  slug: string
  createdAt: string
}

type OrgMember = { orgId: string; userId: string; role: 'owner' | 'admin' | 'member'; joinedAt?: string }

type SessionRow = { token: string; userId: string; expiresAt: number }

export type ApiKeyRow = {
  id: string
  orgId: string
  name: string
  prefix: string
  key: string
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
  detectedAt?: string | null
  lineageType: 'upload' | 'fine_tune'
  parentModelId?: string | null
  parentVersionId?: string | null
  sourceJobId?: string | null
  source?: 'upload' | 'hub'
  hubRef?: string | null
  msRepo?: string | null
  msRevision?: string | null
  createdAt: string
  updatedAt: string
}

export type GpuTypeRow = { id: string; vramMb: number; pricePerSecondCny: number }

export type DedicatedProfileRow = {
  id: string
  modelKey: string
  revision: string | null
  gpuType: string | null
  engine: 'vllm' | 'llama_cpp' | 'diffusers' | 'speech'
  quantization?: string
  kvDtype?: 'auto' | 'fp8'
  maxModelLen?: number
  maxNumSeqs?: number
  maxNumBatchedTokens?: number
  cpuOffloadGb?: number
  cpuOffloadParams?: string[]
  compileCacheDir?: string
  extra: Record<string, unknown>
  requireShelf: boolean
  verifiedSingleStreamTps?: number
  verifiedTtftMs?: number
  verifiedContextTokens?: number
  verifiedConcurrency?: number
  dedicatedTier?: string
  notes?: string
}

type DeploymentEventRow = {
  kind: string
  code?: string
  cause?: string
  at: string
}

type LlmDeclaredSpecRow = {
  speedTps: number
  contextLength: number
  peakConcurrency: number
}

type SpeechDeclaredSpecRow = {
  speedRtf: number
  peakConcurrency: number
}

export type DeclaredSpecRow = LlmDeclaredSpecRow | SpeechDeclaredSpecRow

export type ReservedDurationRow = 'day' | 'week' | 'month' | 'quarter'

export type ReservedTierRow = {
  duration: ReservedDurationRow
  priceCents: number
  availability: 'available' | 'unavailable'
}

export type ReservedQuoteRow = {
  handle: string
  orgId: string
  modelId: string
  versionId: string
  declaredSpec: DeclaredSpecRow
  tiers: ReservedTierRow[]
  expiresAt: string
  consumedBy: { deploymentId: string; duration: ReservedDurationRow; name: string; projectId: string | null; paidCents: number } | null
  createdAt: string
}

type ColdStartEstimateRow = {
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
  gpuType: string
  gpuCount: number
  tensorParallelSize?: number
  pipelineParallelSize?: number
  runtimeConfig?: Record<string, unknown>
  idleTimeoutSeconds: number
  endpointUrl: string | null
  billingMode: 'metered' | 'internal' | 'prepaid'
  keepWarm: boolean
  reservedUntil: string | null
  declaredSpec: DeclaredSpecRow | null
  reservedDuration: ReservedDurationRow | null
  reservedQuoteHandle: string | null
  projectId?: string | null
  coldStartEstimate?: ColdStartEstimateRow | null
  failure?: { code?: string; cause?: string; logTail?: string }
  pinState?: boolean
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
  projectId?: string | null
  deletedAt?: string | null
  createdAt: string
  updatedAt: string
}

export type TrainingQuoteRow = {
  priceCents: number
  chargedOn: 'job_completion' | 'reserved_window'
  paramRange: string
  parameterCountB: number
  datasetTokens: number
  tokensMethod: 'sampled' | 'heuristic'
  epochs: number
  expectedWallSeconds: number
  priceProvenance: 'quote'
  expectedWallProvenance: 'measured' | 'heuristic'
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
  projectId?: string | null
  outputVersionId: string | null
  error?: string | null
  resumeCount: number
  oom: boolean
  progressStep: number
  readonly lockedResumePriceCents: number
  quote?: TrainingQuoteRow | null
  stateChangedAt: number
  createdAt: string
  updatedAt: string
}


export type EvalScorerRow = {
  type: 'exact_match' | 'contains' | 'judge'
  caseSensitive: boolean
  trimWhitespace: boolean
  judgeVersionId?: string
  rubric?: string
}

export type EvalLegSummaryRow = {
  leg: 'candidate' | 'base'
  versionId: string
  gpuType: string
  gpuSeconds: number
  gpuCount: number
  costCny: number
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
  mode: 'paired' | 'single'
  candidate: { versionId: string; summary: EvalLegSummaryRow; examples: EvalExampleScoreRow[] }
  base?: { versionId: string; summary: EvalLegSummaryRow; examples: EvalExampleScoreRow[] }
  comparison?: { candidateAvgScore: number; baseAvgScore: number; delta: number; winner: 'candidate' | 'base' | 'tie' }
  passRateStats?: EvalPassRateStatsRow
}

type EvalPassRateStatsRow = {
  n: number
  requestedExamples: number
  passedCount: number
  interval: [number, number]
  measurement: string
}

export type EvalTierRow = {
  id: string
  label: string
  mode: 'paired' | 'single'
  examplesCount: number
  pointDelta?: number
  discordantRate?: number
  targetHalfWidth?: number
  baselineRate?: number
  alpha: number
  power: number
}

export type EvalQuoteRow = {
  priceCents: number
  chargedOn: 'run_completion' | 'reserved_window'
  tier: EvalTierRow
  samples: number
  expectedWallSeconds: number
}

export type EvalRunRow = {
  id: string
  orgId: string
  candidateVersionId: string
  baseVersionId: string | null
  mode: 'paired' | 'single'
  datasetId: string
  state: EvalRunState
  scorer: EvalScorerRow
  gpuType: string
  examplesCount: number
  candidateSummary: EvalLegSummaryRow | null
  baseSummary: EvalLegSummaryRow | null
  chargedCny: number | null
  resolutionTierId?: string | null
  quote?: EvalQuoteRow | null
  reportUri: string | null
  projectId?: string | null
  report: EvalReportRow | null
  error: string | null
  errorCode?: string | null
  stateChangedAt: number
  createdAt: string
  updatedAt: string
}

type BlobRow = { sha256: string; orgId: string; sizeBytes: number; refcount: number; createdAt: string }

type MpuUploadRow = { uploadId: string; key: string; partSize: number; sizeBytes: number; orgId: string; createdAt: string }
type MpuPartRow = { partNumber: number; etag: string; size: number }

type UsageRecordRow = {
  periodStart: string
  periodEnd: string
  qty: number
  costCny: number
}

export type StorageUsageRow = {
  id: string
  orgId: string
  periodStart: string
  storageBytes: number
  chargeCny: number
  createdAt: string
}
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

export type TradeRow = {
  outTradeNo: string
  orgId: string
  userId: string
  orderId?: string | null
  status: 'pending' | 'confirmed' | 'closed'
  amountCents: number
  createdAt: string
}

export type InvoiceRow = {
  id: string
  orgId: string
  userId: string
  outTradeNo: string | null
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

type ContractPaymentRow = {
  id: string
  orgId: string
  orderId: string
  amountCents: number
  reference: string
  receivedAt: string
  createdAt: string
}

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

export type ContractBalanceEntryRow = {
  id: string
  orgId: string
  balanceId: string
  direction: 'credit' | 'debit'
  kind?: 'topup' | 'order-payment' | 'grant'
  amountCents: number
  meterKey: string | null
  projectId?: string | null
  idempotencyKey: string
  createdAt: string
}

type CreditGrantRow = {
  id: string
  orgId: string
  amountCents: number
  reason: 'launch' | 'licence' | 'ops' | 'first-topup' | 'referral'
  sourceOrgId: string | null
  channel: string
  source: string | null
  issuedAt: string
  expiresAt: string | null
  state: 'active' | 'expired' | 'breakage'
}

type CreditGrantEntryRow = {
  id: string
  orgId: string
  grantId: string
  amountCents: number
  idempotencyKey: string
  createdAt: string
}

type ReferralBindingRow = {
  id: string
  orgId: string
  inviterOrgId: string
  channel: string
  source: string | null
  createdAt: string
}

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

export type ProjectRow = {
  id: string
  orgId: string
  name: string
  clientLabel: string | null
  status: 'active' | 'archived'
  createdAt: string
  updatedAt: string
}

type ProjectDeliveryRow = {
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
  dedicatedProfiles: DedicatedProfileRow[]
  deployments: DeploymentRow[]
  deploymentFailureFacts: DeploymentFailureFactRow[]
  reservedQuotes: ReservedQuoteRow[]
  datasets: DatasetRow[]
  jobs: TrainingJobRow[]
  evalRuns: EvalRunRow[]
  blobs: Map<string, BlobRow>
  blobContents: Map<string, string>
  mpuPartTexts: Map<string, string>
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
  creditGrantEntries: CreditGrantEntryRow[]
  referralBindings: ReferralBindingRow[]
  projects: ProjectRow[]
  projectDeliveries: ProjectDeliveryRow[]
  notifications: NotificationRow[]
  auditEntries: AuditEntryRow[]
  announcements: AnnouncementRow[]
  now: () => number
}

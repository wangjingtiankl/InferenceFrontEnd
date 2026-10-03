// Wire types derived from openapi.yaml components.schemas
// Keep in sync with F:/InferenceAndTrain/docs/openapi.yaml — regeneration source is Zod in service.ts.
// Lifecycle state unions live in @/lib/states.ts (single source for pages + mock).

// Relative (not '@') so mock/eval.test.ts → this file also resolves under
// tsconfig.node.json, which has no paths mapping.
import type { components } from './openapi'
import type { DeploymentState, EvalRunState, ModelState, ModelVersionState, TrainingState } from '../lib/states'

export type { DeploymentState, EvalRunState, ModelState, ModelVersionState, TrainingState }

// Types below alias the generated contract (src/types/openapi.d.ts) wherever a
// true counterpart exists. Where the generated schema is structurally looser
// than the console requires — optional fields the UI dereferences, `never`-valued
// Records, or missing ADR-0026/ADR-0027 fields — the hand-written shape is kept
// with a one-line divergence note.

// Hand-written: generated Error.details is `Record<string,never> | null` but
// lib/api.ts parseError passes `details: unknown` straight into ApiError.
export type ErrorEnvelope = {
  code: string // domain.CODE e.g. core.INVALID_ARGUMENT, model-registry.MODEL_NOT_FOUND
  message: string
  status: number
  details?: unknown
}

export type GatewayError = components['schemas']['GatewayError']

export type Model = components['schemas']['Model']

// Hand-written: generated DetectionResult marks every field optional (family?,
// confidence?) — DetectionCell in pages/ModelDetail requires `confidence`
// non-undefined for confidenceBadge(), and the null union is part of the wire.
export type DetectionResult = {
  family: 'llama' | 'mistral' | 'qwen' | 'gemma' | 'phi' | 'chatglm' | 'baichuan' | 'yi' | 'deepseek' | 'mixtral' | 'stablelm' | 'falcon' | 'internlm' | 'other'
  architecture?: string | null
  parameterCount?: number
  quantizationState?: { kind: 'none' | 'prequantized'; method?: string | null; bits?: number | null }
  confidence: 'high' | 'medium' | 'low' | 'very_low'
  warnings?: string[]
  compatibleRuntimes?: { runtime: string; priority: number }[]
  minVramMb?: number
  detectedVia?: number
} | null

// Hand-written: generated ModelVersion marks detectionResult/lineageType
// optional (+nullable) where the console requires them; the ADR-0026
// provenance fields (source/hubRef/stagedAt) do exist in the spec now.
export type ModelVersion = {
  id: string
  orgId: string
  modelId: string
  versionNumber: number
  tag?: string | null
  lifecycleState: ModelVersionState
  visibility: 'private' | 'public'
  manifestUri: string
  detectionResult: DetectionResult
  /** Wire is nullable (plain uploads carry no lineage) — spec: nullable enum. */
  lineageType: 'upload' | 'fine_tune' | 'quantize' | null
  parentModelId?: string | null
  parentVersionId?: string | null
  sourceJobId?: string | null
  /** Provenance (ADR-0026): 'hub' = imported from a model hub; defaults to 'upload'. */
  source?: 'upload' | 'hub'
  /** Hub identity for source='hub': `{repoId}@{revision}`; null/absent otherwise. */
  hubRef?: string | null
  /** Non-null = weight bytes fully staged in object storage ("pinned"); hub-sourced weights stay on the hub until then. */
  stagedAt?: string | null
  createdAt: string
  updatedAt: string
}

export type Deployment = components['schemas']['Deployment']

// GET /deployments/:deploymentId/timeline — bring-up/failure timeline (deployment
// row + persisted lifecycle events). `failure` mirrors the row's failure_* columns
// and is absent entirely when the row carries none.
// `state` shares the Deployment.state enum (= DeploymentState).
export type DeploymentTimeline = components['schemas']['DeploymentTimeline']

// The schema leaves the event item unnamed — derive it via indexed access.
export type DeploymentTimelineEvent = NonNullable<DeploymentTimeline['events']>[number]

// GET /billing/inference/lines — per-request / per-occupancy-cycle billing
// detail (issue 11 item 2, ADR-0027). Tenant-facing reconcile surface: no
// providerId / source-cost / per-second-rate fields cross the wire.
// Hand-written: the spec's inline response marks every field optional; the
// reconcile UI dereferences them (formatCount(l.billedGpuSeconds) in Billing).
export type InferenceBillingLine = {
  id: string
  /** Billed-unit kind: one request charge, one cycle cold+idle increment, one
  //  async media job (backend media phase-2), or one catalog token charge
  //  (ADR-0041 Track A). */
  kind: 'request' | 'occupancy_cycle' | 'media_job' | 'catalog_token'
  deploymentId: string
  /** Gateway-issued request id (kind='request' | 'catalog_token'). */
  requestId: string | null
  /** Deployment cycle id (kind='occupancy_cycle'). */
  cycleId: string | null
  /** Runtime-side media job id (kind='media_job'). */
  jobId: string | null
  /** Catalog entry billed (kind='catalog_token'); null for the GPU kinds. */
  modelKey: string | null
  gpuType: string
  gpuCount: number
  /** Metered GPU-seconds for this unit. */
  billedGpuSeconds: number
  /** Customer-facing billed amount (CNY). */
  costCny: number
  isColdStart: boolean
  /** Raw forward-pass seconds (kind='request'; the floor explains billed > raw). */
  forwardPassSeconds: number | null
  /** Prompt+completion tokens billed (kind='catalog_token'); null for the GPU kinds. */
  totalTokens: number | null
  /** Cycle breakdown (kind='occupancy_cycle'). */
  coldStartSeconds: number | null
  activeSeconds: number | null
  idleSeconds: number | null
  billedAt: string
}

export type InferenceBillingLinesPage = {
  lines: InferenceBillingLine[]
  /** Keyset cursor for the next page; null when this page is the last. */
  nextCursor: string | null
  /** First instant lines can exist — a window starting before it is PARTIAL. */
  linesAvailableFrom: string
  /** The billed_at upper bound this page walked; pass back as ?snapshotTime=. */
  snapshotTime: string
}

// GET /billing/eval/charges — one priced line item per settled eval run
// (backlog 14-S3). Totals only on the wire — never a per-unit rate, source
// cost, or provider identity.
export type EvalRunCharge = components['schemas']['EvalRunCharge']

export type DeploymentPlan = components['schemas']['DeploymentPlan']

// Hand-written: spec GpuType is the raw catalog spec ({id?, name?, vramGb?});
// this is the console's normalized catalog entry — peelGpuCatalog converts
// vramGb → vramMb (see lib/resources/gpu.ts).
export type GpuType = {
  id: string
  vramMb: number
}

export type Dataset = components['schemas']['Dataset']

export type TrainingJob = components['schemas']['TrainingJob']

// Eval run (frontend-contract.md §6.3/§7.6 — src/modules/eval/service.ts is the Zod source)
// Hand-written on purpose: refines the generated flat EvalScorerConfig (all judge
// fields optional) into the discriminated union the UI narrows on — string scorers
// carry the normalization knobs; judge adds judgeVersionId + rubric (the knobs ride
// along for shape parity on the wire but the judge ignores them).
export type EvalScorerConfig =
  | {
      type: 'exact_match' | 'contains'
      caseSensitive?: boolean
      trimWhitespace?: boolean
    }
  | {
      type: 'judge'
      caseSensitive?: boolean
      trimWhitespace?: boolean
      /** Model-registry version in the run's org serving as the LLM grader. */
      judgeVersionId: string
      /** Grading instruction passed verbatim into each judge prompt. */
      rubric: string
    }

// Hand-written: generated EvalLegSummary marks every field optional — the eval
// pages do arithmetic on avgScore/passRate (Eval.tsx, EvalDetail.tsx).
export type EvalLegSummary = {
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

// Hand-written: the generated EvalReport inlines these and marks every nested
// field optional — report rendering (EvalDetail) dereferences them unconditionally.
export type EvalExampleScore = {
  index: number
  input: string
  expected: string
  actual: string
  score: 0 | 1
  detail: string
}

export type EvalLegReport = {
  versionId: string
  summary: EvalLegSummary
  examples: EvalExampleScore[]
}

export type EvalReport = {
  runId: string
  datasetId: string
  scorer: EvalScorerConfig
  gpuType: string
  candidate: EvalLegReport
  base: EvalLegReport
  comparison: {
    candidateAvgScore: number
    baseAvgScore: number
    delta: number
    winner: 'candidate' | 'base' | 'tie'
  }
}

// Hand-written: embeds the refined EvalScorerConfig union (run.scorer.type
// narrowing is used in EvalDetail) and required `| null` summary fields the
// generated schema only has as optional.
export type EvalRun = {
  id: string
  orgId: string
  candidateVersionId: string
  baseVersionId: string
  datasetId: string
  state: EvalRunState
  scorer: EvalScorerConfig
  gpuType: string
  examplesCount: number
  candidateSummary: EvalLegSummary | null
  baseSummary: EvalLegSummary | null
  reportUri: string | null
  error: string | null
  createdAt: string
  updatedAt: string
}

// Hand-written: generated QuantizationOption marks every field optional — the
// QuantizePanel calls o.method.toUpperCase() and does math on estimatedVramMb.
export type QuantizationOption = {
  method: 'awq' | 'gptq' | 'gguf' | 'bitsandbytes_4bit' | 'fp8'
  bits: number
  estimatedVramMb: number
}

// Hub import (ADR-0026) — POST /hub-import/models + POST /hub-import/versions/:versionId/pin.
// Multi-part payloads the generic peeler would collapse to their lone 'model'/'version'
// singleton — see src/lib/resources/hubImport.ts for the documented resource-owned peel.
// Hand-written: generated HubImportResult marks every field optional; the import
// card dereferences result.model.id / result.version.source.
export type HubImportResult = {
  model: Model
  version: ModelVersion
  detection: DetectionResult
  hubRef: string
  stagedFiles: number
  hubFiles: number
  stagedBytes: number
  hubBytes: number
  durationMs: number
}

// Hand-written: the spec's inline pin response marks every field optional —
// the console dereferences them (res.version.id in hubImport).
export type HubPinResult = {
  alreadyPinned: boolean
  newlyStaged: { files: number; bytes: number }
  version: ModelVersion
  durationMs: number
}

// ---------------------------------------------------------------------------
// Framework wire shapes — @saaskit module payloads openapi.yaml deliberately
// only summarizes (orgs/members/api-keys); there is no spec counterpart to alias.
// ---------------------------------------------------------------------------

export type Org = { id: string; name: string; slug: string; role?: string }
export type User = { id: string; email: string; name?: string }

// Org members (framework @saaskit/module-org — /orgs/:orgId/members, see lib/resources/members.ts)
export type OrgMemberRole = 'owner' | 'admin' | 'member'
export type OrgMemberUser = { id: string; name: string | null; email: string; avatarUrl: string | null }
export type OrgMember = { userId: string; role: OrgMemberRole; joinedAt: string; user: OrgMemberUser | null }
export type OrgSummary = { org: Org; memberCount: number; myRole: OrgMemberRole | null }

// Wire parity with @saaskit/module-api-keys: list rows carry keyPrefix (no
// `prefix` alias); create answers exactly {key, keyId, keyPrefix} — plaintext once.
export type ApiKey = { id: string; name: string; keyPrefix: string; scopes: string[]; createdAt: string }
export type CreatedApiKey = { key: string; keyId: string; keyPrefix: string }

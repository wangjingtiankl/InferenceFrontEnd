// Wire types derived from openapi.yaml components.schemas
// Keep in sync with F:/InferenceAndTrain/docs/openapi.yaml — regeneration source is Zod in service.ts.
// Lifecycle state unions live in @/lib/states.ts (single source for pages + mock).

// Relative (not '@') so mock/eval.test.ts → this file also resolves under
// tsconfig.node.json, which has no paths mapping.
import type { DeploymentState, EvalRunState, ModelState, ModelVersionState, TrainingState } from '../lib/states'

export type { DeploymentState, EvalRunState, ModelState, ModelVersionState, TrainingState }

export type ErrorEnvelope = {
  code: string // domain.CODE e.g. core.INVALID_ARGUMENT, model-registry.MODEL_NOT_FOUND
  message: string
  status: number
  details?: unknown
}

export type GatewayError = {
  error: {
    type: 'invalid_request_error' | 'authentication_error' | 'not_found_error' | 'overloaded_error' | 'rate_limit_error' | 'api_error'
    message: string
    code: string
    param: string | null
    retry_after?: number | null
  }
}

export type Model = {
  id: string
  orgId: string
  name: string
  description?: string | null
  defaultVersionId: string | null
  lifecycleState: ModelState
  createdAt: string
  updatedAt: string
}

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
  lineageType: 'upload' | 'fine_tune' | 'quantize'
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

export type Deployment = {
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
  createdAt: string
  updatedAt: string
}

// GET /deployments/:deploymentId/timeline — bring-up/failure timeline (deployment
// row + persisted lifecycle events). `failure` mirrors the row's failure_* columns
// and is absent entirely when the row carries none.
export type DeploymentTimelineEvent = {
  /** Persisted event type, e.g. `deployments.deployment.created`. */
  kind: string
  code?: string
  cause?: string
  at: string
}

export type DeploymentTimeline = {
  state: DeploymentState
  createdAt: string
  updatedAt: string
  failure?: { code?: string; cause?: string; logTail?: string }
  events: DeploymentTimelineEvent[]
}

// GET /billing/inference/lines — per-request / per-occupancy-cycle billing
// detail (issue 11 item 2, ADR-0027). Tenant-facing reconcile surface: no
// providerId / source-cost / per-second-rate fields cross the wire.
export type InferenceBillingLine = {
  id: string
  /** Billed-unit kind: one request charge or one cycle cold+idle increment. */
  kind: 'request' | 'occupancy_cycle'
  deploymentId: string
  /** Gateway-issued request id (kind='request'). */
  requestId: string | null
  /** Deployment cycle id (kind='occupancy_cycle'). */
  cycleId: string | null
  gpuType: string
  gpuCount: number
  /** Metered GPU-seconds for this unit. */
  billedGpuSeconds: number
  /** Customer-facing billed amount (CNY). */
  costCny: number
  isColdStart: boolean
  /** Raw forward-pass seconds (kind='request'; the floor explains billed > raw). */
  forwardPassSeconds: number | null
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
export type EvalRunCharge = {
  id: string
  orgId: string
  runId: string
  gpuType: string
  /** Total GPU-seconds billed across the run's legs. */
  gpuSeconds: number
  /** The run's total billed price (CNY). */
  costCny: number
  /** Settlement timestamp (ISO 8601). */
  createdAt: string
}

export type DeploymentPlan = {
  gpuType: string
  gpuCount: number
  tensorParallelSize: number
  pipelineParallelSize: number
  vramBreakdown?: Record<string, unknown>
  runtimeConfig?: Record<string, unknown>
  // Tenant wire carries the plan-unit figure only (issue 11 — no per-unit rates).
  costPreview?: { hourlyCostCny?: number }
}

export type GpuType = {
  id: string
  vramMb: number
}

export type Dataset = {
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

export type TrainingJob = {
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
  createdAt: string
  updatedAt: string
}

// Eval run (frontend-contract.md §6.3/§7.6 — src/modules/eval/service.ts is the Zod source)
// Discriminated union mirrors backend evalScorerSchema: string scorers carry
// the normalization knobs; judge adds judgeVersionId + rubric (the knobs ride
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

export type QuantizationOption = {
  method: 'awq' | 'gptq' | 'gguf' | 'bitsandbytes_4bit' | 'fp8'
  bits: number
  estimatedVramMb: number
}

// Hub import (ADR-0026) — POST /hub-import/models + POST /hub-import/versions/:versionId/pin.
// Multi-part payloads the generic peeler would collapse to their lone 'model'/'version'
// singleton — see src/lib/resources/hubImport.ts for the documented resource-owned peel.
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

export type HubPinResult = {
  alreadyPinned: boolean
  newlyStaged: { files: number; bytes: number }
  version: ModelVersion
  durationMs: number
}

export type Org = { id: string; name: string; slug: string; role?: string }
export type User = { id: string; email: string; name?: string }

// Org members (framework @saaskit/module-org — /orgs/:orgId/members, see lib/resources/members.ts)
export type OrgMemberRole = 'owner' | 'admin' | 'member'
export type OrgMemberUser = { id: string; name: string | null; email: string; avatarUrl: string | null }
export type OrgMember = { userId: string; role: OrgMemberRole; joinedAt: string; user: OrgMemberUser | null }
export type OrgSummary = { org: Org; memberCount: number; myRole: OrgMemberRole | null }

export type ApiKey = { id: string; name: string; prefix: string; scopes: string[]; createdAt: string }
export type CreatedApiKey = ApiKey & { key: string } // plaintext only on create

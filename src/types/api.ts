// Wire types derived from openapi.yaml components.schemas
// Keep in sync with F:/InferenceAndTrain/docs/openapi.yaml — regeneration source is Zod in service.ts.
// Lifecycle state unions live in @/lib/states.ts (single source for pages + mock).

// Relative (not '@') so mock/eval.test.ts → this file also resolves under
// tsconfig.node.json, which has no paths mapping.
import type { components, paths } from './openapi'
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
  lineageType: 'upload' | 'fine_tune' | null
  parentModelId?: string | null
  parentVersionId?: string | null
  sourceJobId?: string | null
  /** Provenance (ADR-0026): 'hub' = imported from a model hub; defaults to 'upload'. */
  source?: 'upload' | 'hub'
  /** Hub identity for source='hub': `{repoId}@{revision}`; null/absent otherwise. */
  hubRef?: string | null
  /** Legacy ADR-0026 field, always null since ADR-0051 retired pin-to-storage — hub weights stay hub-referenced, never staged. Kept because the wire still carries it. */
  stagedAt?: string | null
  createdAt: string
  updatedAt: string
}

// The promised usage a reserved endpoint was bought for (ADR-0052 / #47).
// The buyer declared it; the platform priced it; the row froze it.
export type DeclaredSpec = {
  speedTps: number
  contextLength: number
  peakConcurrency: number
}

// ADR-0052 / #47 — the tenant-facing deployment entity is a PURCHASE PROMISE,
// not a set of machine facts. The row lost gpuType / gpuCount / TP / PP /
// runtimeConfig / idleTimeoutSeconds and gained the declared spec it was sold
// against plus the reserved window.
//
// Hand-refined: the generated schema is the source of truth for the KEPT
// fields; the machine fields are dropped and the two promise fields are added
// here, both NULLABLE — a row bought before #47 carries neither and the
// console renders it as a 历史包 badge rather than inventing a promise for it.
type GenDeployment = components['schemas']['Deployment']
export type Deployment = Omit<
  GenDeployment,
  | 'gpuType'
  | 'gpuCount'
  | 'tensorParallelSize'
  | 'pipelineParallelSize'
  | 'runtimeConfig'
  | 'idleTimeoutSeconds'
  | 'declaredSpec'
  | 'reservedDuration'
> & {
  /** Null on a row bought before #47. */
  declaredSpec?: DeclaredSpec | null
  /** Null on a row bought before #47. */
  reservedDuration?: 'day' | 'week' | 'month' | 'quarter' | null
}

// GET /deployments/:deploymentId/timeline — bring-up/failure timeline (deployment
// row + persisted lifecycle events). `failure` mirrors the row's failure_* columns
// and is absent entirely when the row carries none.
// `state` shares the Deployment.state enum (= DeploymentState).
export type DeploymentTimeline = components['schemas']['DeploymentTimeline']

// GET /billing/inference/lines — per-request / per-occupancy-cycle billing
// detail (issue 11 item 2, ADR-0027). Tenant-facing reconcile surface: no
// providerId / source-cost / per-second-rate fields cross the wire.
// Hand-refined: the spec's inline response marks every field optional; the
// reconcile UI dereferences them (formatCount(l.billedGpuSeconds) in Billing).
type GenInferenceLinesPage = paths['/api/billing/inference/lines']['get']['responses'][200]['content']['application/json']
export type InferenceBillingLine = Omit<Required<NonNullable<GenInferenceLinesPage['lines']>[number]>, 'grantSources'> & {
  /** Grant legs this charge retired, labelled by source programme
   *  (ADR-0037 decision 6). Empty when the charge drew no grant. */
  grantSources: { reason: string; cents: number }[]
}

export type InferenceBillingLinesPage = Omit<Required<GenInferenceLinesPage>, 'lines'> & { lines: InferenceBillingLine[] }

// GET /billing/eval/charges — one priced line item per settled eval run
// (backlog 14-S3). Totals only on the wire — never a per-unit rate, source
// cost, or provider identity.
export type EvalRunCharge = components['schemas']['EvalRunCharge']

export type DeploymentPlan = components['schemas']['DeploymentPlan']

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

// Hand-refined: generated EvalLegSummary marks every field optional — the eval
// pages do arithmetic on avgScore/passRate (Eval.tsx, EvalDetail.tsx). The
// gpuCount/readyAtMs/provisionSeconds/loadSeconds quartet stays optional: a
// metered leg may report no formation and no window (ADR-0050 applying
// ADR-0036 2.4), and Required<> over it would promise timings that are absent.
type GenEvalLegSummary = components['schemas']['EvalLegSummary']
type EvalSummaryArithmetic = 'leg' | 'versionId' | 'gpuType' | 'gpuSeconds' | 'costCny' | 'avgScore' | 'passRate' | 'passedCount' | 'totalCount'
export type EvalLegSummary = Omit<GenEvalLegSummary, EvalSummaryArithmetic> & Required<Pick<GenEvalLegSummary, EvalSummaryArithmetic>>

// Hand-refined: the generated EvalReport inlines these all-optional — report
// rendering (EvalDetail) dereferences them unconditionally. `truncated` stays
// optional: reports stored before eval.maxOutputTokens, and executors that
// report no truncation, omit it.
type GenEvalReport = components['schemas']['EvalReport']
type GenEvalExampleScore = NonNullable<NonNullable<GenEvalReport['candidate']>['examples']>[number]
export type EvalExampleScore = Required<Omit<GenEvalExampleScore, 'truncated'>> & Pick<GenEvalExampleScore, 'truncated'>

export type EvalLegReport = {
  versionId: string
  summary: EvalLegSummary
  examples: EvalExampleScore[]
}

// ADR-0050 decision 1: a 'single' run scored one version, so `base` and
// `comparison` are absent from its report — the answer is a pass rate with its
// spread (`passRateStats`), not a winner. `comparison`/`passRateStats` arrive
// through the generated type already optional.
export type EvalReport = Omit<GenEvalReport, 'candidate' | 'base' | 'scorer'> & {
  scorer: EvalScorerConfig
  candidate: EvalLegReport
  base?: EvalLegReport
}

// Hand-written: embeds the refined EvalScorerConfig union (run.scorer.type
// narrowing is used in EvalDetail) and required `| null` summary fields the
// generated schema only has as optional.
export type EvalRun = {
  id: string
  orgId: string
  candidateVersionId: string
  /** NULL exactly when mode is 'single' — the backend CHECK enforces the equivalence. */
  baseVersionId: string | null
  mode: 'paired' | 'single'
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

// Hub import (ADR-0026) — POST /hub-import/models is the module's only route
// since ADR-0051 retired pin-to-storage (weights stay hub-referenced).
// Multi-part payloads the generic peeler would collapse to their lone 'model'/'version'
// singleton — see src/lib/resources/hubImport.ts for the documented resource-owned peel.
// Hand-refined: generated HubImportResult marks every field optional; the import
// card dereferences result.model.id / result.version.source — version/detection
// take the console's refined shapes, not the schema's.
export type HubImportResult = Omit<Required<components['schemas']['HubImportResult']>, 'version' | 'detection'> & {
  version: ModelVersion
  detection: DetectionResult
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

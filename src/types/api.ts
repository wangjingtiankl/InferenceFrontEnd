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

// Hand-written: the wire schema is nested (`{ error: { code, message, details? } }`)
// while this is the flat shape classifyErrorBody hands ApiError after unwrapping —
// status comes from the HTTP response, details passes through as unknown.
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
// provenance fields (source/hubRef) do exist in the spec now.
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
  /**
   * 事实自己的日期（gh #249）—— 事实本身是哪天定的：继承来的那份带着 base 的日期，
   * 重解析盖上它自己那次的日期；legacy 行与没有事实的行是 null。
   */
  detectedAt?: string | null
  /** Wire is nullable (plain uploads carry no lineage) — spec: nullable enum. */
  lineageType: 'upload' | 'fine_tune' | null
  parentModelId?: string | null
  parentVersionId?: string | null
  sourceJobId?: string | null
  /** Provenance (ADR-0026): 'hub' = imported from a model hub; defaults to 'upload'. */
  source?: 'upload' | 'hub'
  /** Hub identity for source='hub': `{repoId}@{revision}`; null/absent otherwise. */
  hubRef?: string | null
  createdAt: string
  updatedAt: string
}

// The promised usage a reserved endpoint was bought for (ADR-0052 / #47).
// The buyer declared it; the platform priced it; the row froze it.
//
// TWO ARMS (ADR-0084): a token endpoint freezes (speed, context,
// concurrency); a speech endpoint freezes (RTF, concurrency) — no context
// axis exists on that arm. Field presence is the discriminant, exactly as on
// the quote wire.
export type LlmDeclaredSpec = {
  speedTps: number
  contextLength: number
  peakConcurrency: number
}

export type SpeechDeclaredSpec = {
  speedRtf: number
  peakConcurrency: number
}

export type DeclaredSpec = LlmDeclaredSpec | SpeechDeclaredSpec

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

// GET /deployments/:deploymentId/failure — durable code/message that survives
// the deployment row's hard-delete. The container log tail is never included.
export type DeploymentFailure = components['schemas']['DeploymentFailure']

// GET /billing/inference/lines — per-request / per-occupancy-cycle billing
// detail (issue 11 item 2, ADR-0027). Tenant-facing reconcile surface: no
// providerId / source-cost / per-second-rate fields cross the wire, and the
// CARD does not either (ADR-0052 §billing face — no card type, no card count).
// Hand-refined: the spec's inline response marks every field optional.
// ADR-0060: the wire carries the MONEY only — the metered card-seconds are
// the platform's internal cost ledger and never cross it — and `costCny` is
// null for a unit the tenant was never charged for (a purchased window
// covers it).
type GenInferenceLinesPage = paths['/api/billing/inference/lines']['get']['responses'][200]['content']['application/json']
export type InferenceBillingLine = Omit<Required<NonNullable<GenInferenceLinesPage['lines']>[number]>, 'grantSources'> & {
  /** Grant legs this charge retired, labelled by source programme
   *  (ADR-0037 decision 6). Empty when the charge drew no grant. */
  grantSources: { reason: string; cents: number }[]
}

export type InferenceBillingLinesPage = Omit<Required<GenInferenceLinesPage>, 'lines'> & { lines: InferenceBillingLine[] }

// GET /billing/eval/charges — one priced line item per settled eval run
// (backlog 14-S3). Totals only on the wire — never a per-unit rate, source
// cost, or provider identity. `id` is NULL for a run that FAILED after some of
// its legs had already drawn: what it paid is a ledger accrual, not a line
// item (#62).
export type EvalRunCharge = components['schemas']['EvalRunCharge']

// A purchasable resolution tier as the tenant reads it — the CLAIM and the
// sample it needs, never the card, the cap, the fan-out or the rate they are
// priced from (#58).
export type EvalTierView = components['schemas']['EvalTierView']

// The locked price of one run as the tenant reads it: what it costs and what
// it buys (#58). The price's BASIS — card, formation, cap, rate — is the
// platform's own record and does not travel.
//
// Hand-refined: the generated schema drops `nullable` on a `$ref` (the
// generator cannot see the sibling keyword), so `tier`'s nullability — a quote
// stored before the claim was frozen beside the price — is restored by hand.
type GenEvalQuote = components['schemas']['EvalQuote']
export type EvalQuoteView = Omit<GenEvalQuote, 'tier'> & { tier: EvalTierView | null }

// One leg that was charged, and what it cost (#62). The money left the wallet,
// so the receipt names which legs paid for it.
export type EvalSettledLeg = components['schemas']['EvalSettledLeg']

// The org's eval totals over the window — the money and the counts, never the
// card-seconds behind them (#58).
export type EvalUsage = components['schemas']['EvalUsage']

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

// One leg's result as the tenant reads it: what it scored and what it was
// charged (#58). The card, the card-seconds and the leg's own bring-up timings
// are the platform's internal record — the leg's money is the only cost on the
// wire.
//
// The leg's own CHARGE is nullable on purpose (#61): a run that bought a
// resolution tier is charged once, at the run level, so its legs carry no fee
// of their own — a per-leg number beside it could disagree with what was paid.
export type EvalLegSummary = components['schemas']['EvalLegSummary']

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
//
// The tenant's run is a PROMISE and a PRICE, not a set of machine facts (#58):
// the card it ran on does not travel. `chargedCny` is the ONE fee slot — what
// was actually paid (#61) — NULL while the run is queued or running, because
// nothing has been charged for it yet.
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
  examplesCount: number
  candidateSummary: EvalLegSummary | null
  baseSummary: EvalLegSummary | null
  reportUri: string | null
  error: string | null
  /** The client project the run is attributable to; null = unattributed. */
  projectId: string | null
  /** The resolution tier bought, or null for a measured-billing run. */
  resolutionTierId: string | null
  /** The locked price as the tenant reads it — the amount and the claim, never the basis. */
  quote: EvalQuoteView | null
  /** What the customer was charged (CNY); null until the money is charged. */
  chargedCny: number | null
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

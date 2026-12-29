
import type { components, paths } from './openapi'
import type { DeploymentState, EvalRunState, ModelVersionState } from '../lib/states'

export type { DeploymentState }


export type ErrorEnvelope = {
  code: string
  message: string
  status: number
  details?: unknown
}

export type GatewayError = components['schemas']['GatewayError']

export type Model = components['schemas']['Model']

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
  quantization?: string | null
  detectedAt?: string | null
  lineageType: 'upload' | 'fine_tune' | null
  parentModelId?: string | null
  parentVersionId?: string | null
  sourceJobId?: string | null
  source?: 'upload' | 'hub'
  hubRef?: string | null
  createdAt: string
  updatedAt: string
}

type LlmDeclaredSpec = {
  speedTps: number
  contextLength: number
  peakConcurrency: number
}

type SpeechDeclaredSpec = {
  speedRtf: number
  peakConcurrency: number
}

export type DeclaredSpec = LlmDeclaredSpec | SpeechDeclaredSpec

export type ColdStartPhase = 'provisioning' | 'downloading' | 'downloading_weights' | 'loading_engine'

export type ColdStartSourceClass = 'local_cache' | 'internal_fast' | 'network'

export type ColdStartProgress = {
  phase: ColdStartPhase
  bytesDone: number
  bytesTotal: number | null
  bytesPerSec: number | null
  sourceClass: ColdStartSourceClass | null
  updatedAt: string
}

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
  | 'coldStartProgress'
> & {
  declaredSpec?: DeclaredSpec | null
  reservedDuration?: 'day' | 'week' | 'month' | 'quarter' | null
  coldStartProgress?: ColdStartProgress | null
}

export type DeploymentTimeline = components['schemas']['DeploymentTimeline']

export type DeploymentFailure = components['schemas']['DeploymentFailure']

type GenInferenceLinesPage = paths['/api/billing/inference/lines']['get']['responses'][200]['content']['application/json']
export type InferenceBillingLine = Omit<Required<NonNullable<GenInferenceLinesPage['lines']>[number]>, 'grantSources'> & {
  grantSources: { reason: string; cents: number }[]
}

export type InferenceBillingLinesPage = Omit<Required<GenInferenceLinesPage>, 'lines'> & { lines: InferenceBillingLine[] }

export type EvalRunCharge = components['schemas']['EvalRunCharge']

type EvalTierView = components['schemas']['EvalTierView']

type GenEvalQuote = components['schemas']['EvalQuote']
type EvalQuoteView = Omit<GenEvalQuote, 'tier'> & { tier: EvalTierView | null }

export type EvalSettledLeg = components['schemas']['EvalSettledLeg']

export type DeploymentPlan = components['schemas']['DeploymentPlan']

export type GpuCatalog = components['schemas']['GpuCatalog']

export type DedicatedProfilePublicSummary = components['schemas']['DedicatedProfilePublicSummary']
export type DedicatedProfileInput = components['schemas']['DedicatedProfileInput']
export type DedicatedProfilePatch = components['schemas']['DedicatedProfilePatch']
export type DedicatedProfile = components['schemas']['DedicatedProfile']
export type DedicatedProfilePlanSummary = components['schemas']['DedicatedProfilePlanSummary']

export type Dataset = components['schemas']['Dataset']

export type TrainingJob = components['schemas']['TrainingJob']

type EvalScorerConfig =
  | {
      type: 'exact_match' | 'contains'
      caseSensitive?: boolean
      trimWhitespace?: boolean
    }
  | {
      type: 'judge'
      caseSensitive?: boolean
      trimWhitespace?: boolean
      judgeVersionId: string
      rubric: string
    }

type EvalLegSummary = components['schemas']['EvalLegSummary']

type GenEvalReport = components['schemas']['EvalReport']
type GenEvalExampleScore = NonNullable<NonNullable<GenEvalReport['candidate']>['examples']>[number]
export type EvalExampleScore = Required<Omit<GenEvalExampleScore, 'truncated'>> & Pick<GenEvalExampleScore, 'truncated'>

export type EvalLegReport = {
  versionId: string
  summary: EvalLegSummary
  examples: EvalExampleScore[]
}

export type EvalReport = Omit<GenEvalReport, 'candidate' | 'base' | 'scorer'> & {
  scorer: EvalScorerConfig
  candidate: EvalLegReport
  base?: EvalLegReport
}

export type EvalRun = {
  id: string
  orgId: string
  candidateVersionId: string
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
  errorCode: string | null
  projectId: string | null
  resolutionTierId: string | null
  quote: EvalQuoteView | null
  chargedCny: number | null
  createdAt: string
  updatedAt: string
}

export type HubVariantSummary = components['schemas']['HubVariantSummary']

export type HubImportResult = Omit<Required<components['schemas']['HubImportResult']>, 'version' | 'detection'> & {
  version: ModelVersion
  detection: DetectionResult
}


export type Org = { id: string; name: string; slug: string; role?: string }
export type User = { id: string; email: string; name?: string }

export type OrgMemberRole = 'owner' | 'admin' | 'member'
type OrgMemberUser = { id: string; name: string | null; email: string; avatarUrl: string | null }
export type OrgMember = { userId: string; role: OrgMemberRole; joinedAt: string; user: OrgMemberUser | null }
export type OrgSummary = { org: Org; memberCount: number; myRole: OrgMemberRole | null }

export type ApiKey = { id: string; name: string; keyPrefix: string; scopes: string[]; createdAt: string }
export type CreatedApiKey = { key: string; keyId: string; keyPrefix: string }

// Deterministic demo seed — mirrors the prod narrative in docs/deploy.md §Run modes:
// org "acme", user test@example.com / Test1234!, model qwen-test (available),
// ready deployment "qwen-test" (warm), plus entities to exercise every state.
//
// The demo user ALSO carries a verified phone (+86 13900139000): phone OTP is
// the only UI login path (email forms are dormant behind ENABLE_EMAIL_*), and
// user-scoped seeds (notifications inbox) must stay reachable through it.
// 13800138000 stays UNREGISTERED on purpose — mock/phone.test.ts uses it for
// the 404 USER_NOT_FOUND path.

import {
  createDb,
  GPU_CATALOG,
  TIMINGS,
  type Db,
  type DeploymentRow,
  type InferenceBillingLineRow,
  type TrainingJobRow,
  type EvalRunRow,
} from './db'
import { buildEvalReport } from './machines'

export const DEMO = {
  email: 'test@example.com',
  password: 'Test1234!',
  phone: '13900139000',
  phoneE164: '+8613900139000',
  orgName: 'acme',
  apiKey: 'sk-demo-0123456789abcdef0123456789abcdef',
  deploymentName: 'qwen-test',
} as const

export function seedDb(now: () => number = Date.now): Db {
  const db = createDb(now)
  const t = now()
  const iso = (ms: number) => new Date(ms).toISOString()
  const t0 = t - 14 * 864e5

  db.users.push({
    id: 'usr_test000000000000000000',
    email: DEMO.email,
    name: 'Test User',
    password: DEMO.password,
    phone: DEMO.phoneE164, // phone-OTP login lands on the SAME account — all seeds reachable
    createdAt: iso(t0),
  })
  db.orgs.push({ id: 'org_acme000000000000000000', name: DEMO.orgName, slug: 'acme', createdAt: iso(t0) })
  db.memberships.push({ orgId: 'org_acme000000000000000000', userId: 'usr_test000000000000000000', role: 'owner', joinedAt: iso(t0) })
  // A phantom inviter org with a uuid-shaped id — the referral code IS the
  // inviter's org id (ADR-0042), and referral-bind validates the code as a
  // uuid, so a plain `org_*` row could never resolve. Demo flow: open
  // /?ref=<this id> signed out, sign in, watch the bind toast.
  db.orgs.push({ id: 'f47ac10b-58cc-4372-a567-0e02b2c3d479', name: 'Inviter Demo Org', slug: 'inviter-demo', createdAt: iso(t0) })
  // Second org member so the /members page has a non-owner row to manage
  // (role change / remove) in mock-mode dev; no session until they sign in.
  db.users.push({
    id: 'usr_member000000000000000',
    email: 'alice@example.com',
    name: 'Alice Member',
    password: DEMO.password,
    createdAt: iso(t0 + 864e5),
  })
  db.memberships.push({ orgId: 'org_acme000000000000000000', userId: 'usr_member000000000000000', role: 'member', joinedAt: iso(t0 + 864e5) })

  db.apiKeys.push({
    id: 'key_demo0000000000000000000',
    orgId: 'org_acme000000000000000000',
    name: 'prod-demo',
    prefix: 'sk-demo',
    key: DEMO.apiKey,
    scopes: ['inference'],
    createdAt: iso(t0 + 864e5),
  })

  // ── Models & versions ──
  db.models.push({
    id: 'mdl_qwentest000000000000000',
    orgId: 'org_acme000000000000000000',
    name: 'qwen-test',
    description: 'Qwen3.8-0.6B-Instruct demo model (seeded)',
    defaultVersionId: 'ver_qwenv10000000000000000',
    lifecycleState: 'active',
    createdAt: iso(t0 + 2 * 864e5),
    updatedAt: iso(t0 + 2 * 864e5),
  })
  db.versions.push({
    id: 'ver_qwenv10000000000000000',
    orgId: 'org_acme000000000000000000',
    modelId: 'mdl_qwentest000000000000000',
    versionNumber: 1,
    tag: 'instruct',
    lifecycleState: 'available',
    visibility: 'private',
    manifestUri: 'models/org_acme000000000000000000/mdl_qwentest000000000000000/1/manifest.json',
    detectionResult: {
      family: 'qwen',
      architecture: 'Qwen3ForCausalLM',
      parameterCount: 0.6,
      confidence: 'high',
      warnings: [],
      compatibleRuntimes: [
        { runtime: 'vllm', priority: 1 },
        { runtime: 'sglang', priority: 2 },
        { runtime: 'tgi', priority: 3 },
      ],
      minVramMb: 2048,
      detectedVia: 2,
    },
    lineageType: 'upload',
    createdAt: iso(t0 + 2 * 864e5),
    updatedAt: iso(t0 + 2 * 864e5),
  })
  // Second version left in `validating` so the versions poll (validating→available) is observable.
  db.versions.push({
    id: 'ver_qwenv20000000000000000',
    orgId: 'org_acme000000000000000000',
    modelId: 'mdl_qwentest000000000000000',
    versionNumber: 2,
    tag: 'instruct-awq',
    lifecycleState: 'validating',
    visibility: 'private',
    manifestUri: 'models/org_acme000000000000000000/mdl_qwentest000000000000000/2/manifest.json',
    detectionResult: null,
    lineageType: 'upload',
    createdAt: iso(t - 60_000),
    updatedAt: iso(t - 60_000),
  })

  db.models.push({
    id: 'mdl_llamademo0000000000000',
    orgId: 'org_acme000000000000000000',
    name: 'llama-demo',
    description: 'Llama-4-8B-Instruct demo model (seeded)',
    defaultVersionId: 'ver_llamav100000000000000',
    lifecycleState: 'active',
    createdAt: iso(t0 + 3 * 864e5),
    updatedAt: iso(t0 + 3 * 864e5),
  })
  db.versions.push({
    id: 'ver_llamav100000000000000',
    orgId: 'org_acme000000000000000000',
    modelId: 'mdl_llamademo0000000000000',
    versionNumber: 1,
    tag: '8b-instruct',
    lifecycleState: 'available',
    visibility: 'private',
    manifestUri: 'models/org_acme000000000000000000/mdl_llamademo0000000000000/1/manifest.json',
    detectionResult: {
      family: 'llama',
      architecture: 'Llama4ForCausalLM',
      parameterCount: 8,
      confidence: 'high',
      warnings: ['minVram estimated from FP16 weights'],
      compatibleRuntimes: [
        { runtime: 'vllm', priority: 1 },
        { runtime: 'tgi', priority: 2 },
      ],
      minVramMb: 17408,
      detectedVia: 1,
    },
    lineageType: 'upload',
    createdAt: iso(t0 + 3 * 864e5),
    updatedAt: iso(t0 + 3 * 864e5),
  })

  // Hub-sourced model (ADR-0026) — one version already pinned to storage, one still
  // hub-referenced, so both ModelDetail hub states (badge/pin CTA vs pinned) render.
  db.models.push({
    id: 'mdl_hubqwen00000000000000',
    orgId: 'org_acme000000000000000000',
    name: 'qwen3.8-hub',
    description: 'Qwen/Qwen3.8-0.6B-Instruct imported from ModelScope (seeded)',
    defaultVersionId: 'ver_hubv1pinned00000000',
    lifecycleState: 'active',
    createdAt: iso(t0 + 4 * 864e5),
    updatedAt: iso(t0 + 4 * 864e5),
  })
  db.versions.push(
    {
      id: 'ver_hubv1pinned00000000',
      orgId: 'org_acme000000000000000000',
      modelId: 'mdl_hubqwen00000000000000',
      versionNumber: 1,
      tag: 'instruct',
      lifecycleState: 'available',
      visibility: 'private',
      manifestUri: 'models/org_acme000000000000000000/mdl_hubqwen00000000000000/1/manifest.json',
      detectionResult: {
        family: 'qwen',
        architecture: 'Qwen3ForCausalLM',
        parameterCount: 0.6,
        confidence: 'high',
        warnings: [],
        compatibleRuntimes: [
          { runtime: 'vllm', priority: 1 },
          { runtime: 'sglang', priority: 2 },
        ],
        minVramMb: 2048,
        detectedVia: 2,
      },
      lineageType: 'upload',
      source: 'hub',
      hubRef: 'Qwen/Qwen3.8-0.6B-Instruct@master',
      stagedAt: iso(t0 + 4 * 864e5 + 3600_000),
      createdAt: iso(t0 + 4 * 864e5),
      updatedAt: iso(t0 + 4 * 864e5 + 3600_000),
    },
    {
      id: 'ver_hubv2unpinned000000',
      orgId: 'org_acme000000000000000000',
      modelId: 'mdl_hubqwen00000000000000',
      versionNumber: 2,
      tag: 'instruct-bf16',
      lifecycleState: 'available',
      visibility: 'private',
      manifestUri: 'models/org_acme000000000000000000/mdl_hubqwen00000000000000/2/manifest.json',
      detectionResult: null,
      lineageType: 'upload',
      source: 'hub',
      hubRef: 'Qwen/Qwen3.8-0.6B-Instruct@master',
      stagedAt: null,
      createdAt: iso(t - 120_000),
      updatedAt: iso(t - 120_000),
    },
  )

  // ── Deployments ──
  const deployments: DeploymentRow[] = [
    {
      id: 'dep_qwentest0000000000000',
      orgId: 'org_acme000000000000000000',
      modelId: 'mdl_qwentest000000000000000',
      versionId: 'ver_qwenv10000000000000000',
      name: 'qwen-test',
      state: 'ready',
      gpuType: 'A100-80G',
      gpuCount: 1,
      tensorParallelSize: 1,
      pipelineParallelSize: 1,
      runtimeConfig: { runtime: 'vllm', maxModelLen: 8192, gpuMemoryUtilization: 0.9 },
      idleTimeoutSeconds: 300,
      endpointUrl: 'https://mock-gateway.local/deployments/dep_qwentest0000000000000',
      billingMode: 'metered',
      keepWarm: true, // the demo's warm deployment — streams immediately
      reservedUntil: null,
      events: [
        { kind: 'deployments.deployment.created', cause: 'model mdl_qwentest000000000000000 (ver_qwenv10000000000000000)', at: iso(t - 10 * 864e5) },
        { kind: 'deployments.deployment.ready', cause: 'https://mock-gateway.local/deployments/dep_qwentest0000000000000', at: iso(t - 10 * 864e5 + 90_000) },
      ],
      stateChangedAt: t - 5000, // freshly ready — stays streamable for the demo session (idleAfterMs window)
      createdAt: iso(t - 10 * 864e5),
      updatedAt: iso(t - 10 * 864e5),
    },
    {
      // scaled_to_zero — inference on it triggers the 503 cold_start flow (§4.3)
      id: 'dep_llamacold000000000000',
      orgId: 'org_acme000000000000000000',
      modelId: 'mdl_llamademo0000000000000',
      versionId: 'ver_llamav100000000000000',
      name: 'llama-cold',
      state: 'scaled_to_zero',
      gpuType: 'A100-40G',
      gpuCount: 1,
      tensorParallelSize: 1,
      pipelineParallelSize: 1,
      runtimeConfig: { runtime: 'vllm', maxModelLen: 4096 },
      idleTimeoutSeconds: 120,
      endpointUrl: null,
      billingMode: 'metered',
      keepWarm: false, // scales to zero — that's the cold-start demo
      reservedUntil: null,
      events: [
        { kind: 'deployments.deployment.created', cause: 'model mdl_llamademo0000000000000 (ver_llamav100000000000000)', at: iso(t - 2 * 864e5) },
        { kind: 'deployments.deployment.ready', cause: 'https://mock-gateway.local/deployments/dep_llamacold000000000000', at: iso(t - 2 * 864e5 + 80_000) },
        { kind: 'deployments.deployment.idle', at: iso(t - 2 * 864e5 + 700_000) },
        { kind: 'deployments.deployment.scaled_to_zero', at: iso(t - 3600_000) },
      ],
      stateChangedAt: t - 3600_000,
      createdAt: iso(t - 2 * 864e5),
      updatedAt: iso(t - 3600_000),
    },
    {
      // failed terminal state — UI shows the "create replacement" CTA path
      id: 'dep_faileddemo00000000000',
      orgId: 'org_acme000000000000000000',
      modelId: 'mdl_llamademo0000000000000',
      versionId: 'ver_llamav100000000000000',
      name: 'failed-demo',
      state: 'failed',
      gpuType: 'L20-48G',
      gpuCount: 2,
      runtimeConfig: { runtime: 'vllm' },
      idleTimeoutSeconds: 300,
      endpointUrl: null,
      billingMode: 'metered',
      keepWarm: false,
      reservedUntil: null,
      failure: {
        code: 'deployment-lifecycle.RUNTIME_LOAD_FAILED',
        cause: 'Model load timed out for deployment dep_faileddemo00000000000',
        logTail: '[nodeagent] pulling layers…\n[nodeagent] load model weights: 0%\n[nodeagent] deadline exceeded waiting for runtime ready',
      },
      events: [
        { kind: 'deployments.deployment.created', cause: 'model mdl_llamademo0000000000000 (ver_llamav100000000000000)', at: iso(t - 864e5 - 600_000) },
        { kind: 'deployments.deployment.failed', cause: 'Model load timed out for deployment dep_faileddemo00000000000', at: iso(t - 864e5) },
      ],
      stateChangedAt: t - 864e5,
      createdAt: iso(t - 864e5 - 600_000),
      updatedAt: iso(t - 864e5),
    },
    {
      // ADR-0045 dead-link terminal failure — the hub version's ModelScope repo
      // is gone; the detail page renders the remediation copy, never a retry.
      id: 'dep_deadlink000000000000',
      orgId: 'org_acme000000000000000000',
      modelId: 'mdl_hubqwen00000000000000',
      versionId: 'ver_hubv1pinned00000000',
      name: 'hub-dead-link',
      state: 'failed',
      gpuType: 'A100-40G',
      gpuCount: 1,
      runtimeConfig: { runtime: 'vllm' },
      idleTimeoutSeconds: 300,
      endpointUrl: null,
      billingMode: 'metered',
      keepWarm: false,
      reservedUntil: null,
      failure: {
        code: 'deployment-lifecycle.UPSTREAM_MODEL_UNREACHABLE',
        cause: 'ModelScope repo Qwen/Qwen3.8-0.6B-Instruct@master is no longer reachable (HTTP 404)',
        logTail: '[nodeagent] resolving hub repo…\n[nodeagent] upstream 404 — repo deleted or renamed',
      },
      events: [
        { kind: 'deployments.deployment.created', cause: 'model mdl_hubqwen00000000000000 (ver_hubv1pinned00000000)', at: iso(t - 3 * 3600_000) },
        { kind: 'deployments.deployment.failed', cause: 'ModelScope repo Qwen/Qwen3.8-0.6B-Instruct@master is no longer reachable (HTTP 404)', at: iso(t - 2 * 3600_000) },
      ],
      stateChangedAt: t - 2 * 3600_000,
      createdAt: iso(t - 3 * 3600_000),
      updatedAt: iso(t - 2 * 3600_000),
    },
  ]
  db.deployments.push(...deployments)

  // ── Datasets ──
  db.datasets.push(
    {
      id: 'ds_sftdemo000000000000000',
      orgId: 'org_acme000000000000000000',
      name: 'sft-demo-chat',
      format: 'jsonl',
      schema: { fields: { input: 'text', output: 'text' } },
      rowCount: 1200,
      manifestUri: 's3://mock-bucket/datasets/sft-demo-chat/manifest.json',
      createdAt: iso(t - 5 * 864e5),
      updatedAt: iso(t - 5 * 864e5),
    },
    {
      id: 'ds_dpopairs00000000000000',
      orgId: 'org_acme000000000000000000',
      name: 'dpo-preference-pairs',
      format: 'jsonl',
      schema: { fields: { prompt: 'text', chosen: 'text', rejected: 'text' } },
      rowCount: 860,
      manifestUri: 's3://mock-bucket/datasets/dpo-preference-pairs/manifest.json',
      createdAt: iso(t - 4 * 864e5),
      updatedAt: iso(t - 4 * 864e5),
    },
  )

  // ── Training jobs ──
  const jobs: TrainingJobRow[] = [
    {
      id: 'job_completed000000000000',
      orgId: 'org_acme000000000000000000',
      baseModelId: 'mdl_llamademo0000000000000',
      baseVersionId: 'ver_llamav100000000000000',
      datasetId: 'ds_sftdemo000000000000000',
      method: 'lora',
      hyperparameters: { epochs: 3, lr: 3e-4, batchSize: 8 },
      gpuType: 'A100-80G',
      gpuCount: 1,
      state: 'completed',
      spec: { framework: 'torchtune', maxSteps: 500 },
      outputVersionId: 'ver_llamav2ft0000000000000',
      resumeCount: 0,
      oom: false,
      progressStep: 500,
      stateChangedAt: t - 3 * 864e5,
      createdAt: iso(t - 3 * 864e5 - 600_000),
      updatedAt: iso(t - 3 * 864e5),
    },
    {
      id: 'job_running00000000000000',
      orgId: 'org_acme000000000000000000',
      baseModelId: 'mdl_qwentest000000000000000',
      baseVersionId: 'ver_qwenv10000000000000000',
      datasetId: 'ds_sftdemo000000000000000',
      method: 'sft',
      hyperparameters: { epochs: 2, lr: 1e-4, batchSize: 16 },
      gpuType: 'L20-48G',
      gpuCount: 1,
      state: 'provisioning',
      spec: { framework: 'torchtune', maxSteps: 500 },
      outputVersionId: null,
      resumeCount: 0,
      oom: false,
      progressStep: 0,
      stateChangedAt: t - 4_000, // flows queued→…→running shortly after boot; completes in ~1min
      createdAt: iso(t - 60_000),
      updatedAt: iso(t - 4_000),
    },
    {
      id: 'job_failed000000000000000',
      orgId: 'org_acme000000000000000000',
      baseModelId: 'mdl_llamademo0000000000000',
      baseVersionId: 'ver_llamav100000000000000',
      datasetId: 'ds_dpopairs00000000000000',
      method: 'dpo',
      hyperparameters: { epochs: 1, beta: 0.1 },
      gpuType: '4090-24G',
      gpuCount: 1,
      state: 'failed',
      spec: { framework: 'torchtune' },
      outputVersionId: null,
      error: 'torch.cuda.OutOfMemoryError: CUDA out of memory. Tried to allocate 2.00 GiB',
      resumeCount: 0,
      oom: true, // OOM → non-recoverable, resume must 409 (§6.2)
      progressStep: 180,
      stateChangedAt: t - 2 * 864e5,
      createdAt: iso(t - 2 * 864e5 - 600_000),
      updatedAt: iso(t - 2 * 864e5),
    },
    {
      // Pre-ADR-0045 history: the form offers lora/qlora only, but past rows may
      // carry out-of-scope methods — the list renders their labels verbatim.
      id: 'job_fullft00000000000000',
      orgId: 'org_acme000000000000000000',
      baseModelId: 'mdl_qwentest000000000000000',
      baseVersionId: 'ver_qwenv10000000000000000',
      datasetId: 'ds_sftdemo000000000000000',
      method: 'full_ft',
      hyperparameters: { epochs: 1, lr: 2e-5, batchSize: 4 },
      gpuType: 'A100-80G',
      gpuCount: 2,
      state: 'completed',
      spec: { framework: 'torchtune', maxSteps: 500 },
      outputVersionId: null,
      resumeCount: 0,
      oom: false,
      progressStep: 500,
      stateChangedAt: t - 4 * 864e5,
      createdAt: iso(t - 4 * 864e5 - 600_000),
      updatedAt: iso(t - 4 * 864e5),
    },
  ]
  db.jobs.push(...jobs)

  // Derived fine-tune version produced by the completed job
  db.versions.push({
    id: 'ver_llamav2ft0000000000000',
    orgId: 'org_acme000000000000000000',
    modelId: 'mdl_llamademo0000000000000',
    versionNumber: 2,
    tag: 'lora-ft',
    lifecycleState: 'available',
    visibility: 'private',
    manifestUri: 'models/org_acme000000000000000000/mdl_llamademo0000000000000/2/manifest.json',
    detectionResult: db.versions[1]!.detectionResult,
    lineageType: 'fine_tune',
    parentModelId: 'mdl_llamademo0000000000000',
    parentVersionId: 'ver_llamav100000000000000',
    sourceJobId: 'job_completed000000000000',
    createdAt: iso(t - 3 * 864e5),
    updatedAt: iso(t - 3 * 864e5),
  })

  // ── Eval runs (§6.3): one completed (fine-tune vs base, full report), one failed ──
  const evalCompleted: EvalRunRow = {
    id: 'evr_passdemo00000000000',
    orgId: 'org_acme000000000000000000',
    candidateVersionId: 'ver_llamav2ft0000000000000',
    baseVersionId: 'ver_llamav100000000000000',
    datasetId: 'ds_sftdemo000000000000000',
    state: 'completed',
    scorer: { type: 'contains', caseSensitive: false, trimWhitespace: true },
    gpuType: 'A100-80G',
    examplesCount: 200, // min(1200 rows, eval.maxExamples=200)
    candidateSummary: null,
    baseSummary: null,
    reportUri: null,
    report: null,
    error: null,
    stateChangedAt: t - 2 * 864e5,
    createdAt: iso(t - 2 * 864e5 - 60_000),
    updatedAt: iso(t - 2 * 864e5),
  }
  evalCompleted.report = buildEvalReport(db, evalCompleted, t - 2 * 864e5)
  evalCompleted.candidateSummary = evalCompleted.report.candidate.summary
  evalCompleted.baseSummary = evalCompleted.report.base.summary
  evalCompleted.reportUri = `models/${evalCompleted.orgId}/eval-runs/${evalCompleted.id}/report.json`
  db.evalRuns.push(evalCompleted)

  // A judge-scored completed run (issue 14) — same legs as the contains run so
  // the demo shows both scorer types on the same comparison; newest row.
  const evalJudge: EvalRunRow = {
    id: 'evr_judgedemo00000000000',
    orgId: 'org_acme000000000000000000',
    candidateVersionId: 'ver_llamav2ft0000000000000',
    baseVersionId: 'ver_llamav100000000000000',
    datasetId: 'ds_sftdemo000000000000000',
    state: 'completed',
    scorer: {
      type: 'judge',
      caseSensitive: false,
      trimWhitespace: true,
      judgeVersionId: 'ver_qwenv10000000000000000',
      rubric: 'PASS if the answer is factually consistent with the reference answer; FAIL otherwise',
    },
    gpuType: 'A100-80G',
    examplesCount: 60,
    candidateSummary: null,
    baseSummary: null,
    reportUri: null,
    report: null,
    error: null,
    stateChangedAt: t - 12 * 3600_000,
    createdAt: iso(t - 12 * 3600_000 - 60_000),
    updatedAt: iso(t - 12 * 3600_000),
  }
  evalJudge.report = buildEvalReport(db, evalJudge, t - 12 * 3600_000)
  evalJudge.candidateSummary = evalJudge.report.candidate.summary
  evalJudge.baseSummary = evalJudge.report.base.summary
  evalJudge.reportUri = `models/${evalJudge.orgId}/eval-runs/${evalJudge.id}/report.json`
  db.evalRuns.push(evalJudge)

  db.evalRuns.push({
    id: 'evr_faileddemo00000000000',
    orgId: 'org_acme000000000000000000',
    candidateVersionId: 'ver_qwenv10000000000000000',
    baseVersionId: 'ver_llamav100000000000000',
    datasetId: 'ds_dpopairs00000000000000',
    state: 'failed',
    scorer: { type: 'exact_match', caseSensitive: false, trimWhitespace: true },
    gpuType: 'A100-80G',
    examplesCount: 120,
    candidateSummary: null,
    baseSummary: null,
    reportUri: null,
    report: null,
    error: 'candidate leg failed at the runtime layer: provisioning timeout — no GPU capacity (mock seed)',
    stateChangedAt: t - 864e5,
    createdAt: iso(t - 864e5 - 60_000),
    updatedAt: iso(t - 864e5),
  })

  // ── Billing usage: 7 days of hourly inference rollups (deterministic) ──
  const hours = 7 * 24
  for (let i = hours; i >= 0; i--) {
    const start = t - i * 3600_000
    const wave = Math.sin((i % 24) / 24 * Math.PI * 2)
    const qty = Math.round(4200 + 2600 * wave + (i % 5) * 130)
    db.usage.push({
      periodStart: new Date(start).toISOString(),
      periodEnd: new Date(start + 3600_000).toISOString(),
      qty,
      costCny: Number(((qty / 1000) * 0.02).toFixed(4)),
    })
  }

  // ── Inference billing lines: per-unit detail behind /billing/inference/lines ──
  // One row per billed unit (ADR-0027), pushed in chronological order so the
  // zero-padded ids sort like the real ULID keyset. qwen-test carries the dense
  // feed; llama-cold's stops where it scaled to zero; failed-demo only billed
  // while it lived (~1–2 days ago).
  let lineSeq = 0
  const pushLine = (row: Omit<InferenceBillingLineRow, 'id'>) => {
    lineSeq += 1
    db.billingLines.push({ id: `line_${String(lineSeq).padStart(6, '0')}`, ...row })
  }
  const rateFor = (gpuType: string) => db.gpuTypes.find((g) => g.id === gpuType)?.pricePerSecondCny ?? 0.0061
  const pushRequestLine = (dep: DeploymentRow, at: number, seedN: number) => {
    const rate = rateFor(dep.gpuType)
    const forward = 4 + (seedN % 9) // 4–12s raw forward pass
    const billed = Math.max(10, Math.ceil(forward)) * dep.gpuCount // 10s floor, ×gpuCount
    pushLine({
      orgId: dep.orgId,
      kind: 'request',
      deploymentId: dep.id,
      requestId: `req_${dep.id.slice(4, 16)}_${String(seedN).padStart(4, '0')}`,
      cycleId: null,
      gpuType: dep.gpuType,
      gpuCount: dep.gpuCount,
      billedGpuSeconds: billed,
      costCny: Number((billed * rate).toFixed(4)),
      isColdStart: seedN % 17 === 0,
      forwardPassSeconds: forward,
      coldStartSeconds: null,
      activeSeconds: null,
      idleSeconds: null,
      grantSources: [],
      billedAt: iso(at),
    })
  }
  const pushCycleLine = (dep: DeploymentRow, at: number, cold: number, idle: number) => {
    const rate = rateFor(dep.gpuType)
    const billed = Math.round((cold + idle) * dep.gpuCount * 100) / 100
    pushLine({
      orgId: dep.orgId,
      kind: 'occupancy_cycle',
      deploymentId: dep.id,
      requestId: null,
      cycleId: `cyc_${dep.id.slice(4, 16)}_${Math.floor(at / 3600_000)}`,
      gpuType: dep.gpuType,
      gpuCount: dep.gpuCount,
      billedGpuSeconds: billed,
      costCny: Number((billed * rate).toFixed(4)),
      isColdStart: cold > 0,
      forwardPassSeconds: null,
      coldStartSeconds: cold,
      activeSeconds: 300,
      idleSeconds: idle,
      grantSources: [],
      billedAt: iso(at),
    })
  }
  const qwenDep = db.deployments.find((d) => d.id === 'dep_qwentest0000000000000')!
  const coldDep = db.deployments.find((d) => d.id === 'dep_llamacold000000000000')!
  const failDep = db.deployments.find((d) => d.id === 'dep_faileddemo00000000000')!
  for (let h = 168; h >= 0; h--) {
    const at = t - h * 3600_000 + 45_000
    if (h % 2 === 0) pushRequestLine(qwenDep, at, h)
    if (h % 24 === 0) pushCycleLine(qwenDep, at + 120_000, h === 168 ? 240 : 0, 600)
    if (h > 36 && h % 3 === 0) pushRequestLine(coldDep, at, h * 3)
    if (h > 36 && h % 24 === 0) pushCycleLine(coldDep, at + 60_000, 0, 300)
    if (h <= 48 && h > 24 && h % 4 === 0) pushRequestLine(failDep, at, h * 5)
  }
  // One line retired fully by an ops grant — exercises the per-line grant
  // attribution cell (org_credit_grant_entries mirror, integer CNY cents).
  const firstLine = db.billingLines[0]
  firstLine.grantSources = [{ reason: 'ops', cents: Math.round(firstLine.costCny * 100) }]

  // ── Billing trades + invoice ledger (invoicing module demo) ──
  // Three trades so every POST /billing/invoice-requests error path is demoable:
  // …4001 confirmed (request succeeds), …4002 pending (400 TRADE_NOT_CONFIRMED),
  // …4003 confirmed but already invoiced (409 — seeded 'requested' ledger row).
  // Any other out_trade_no answers 404 TRADE_NOT_FOUND (same code as a foreign-org
  // trade — no existence leak, mirrors invoicing.requestInvoice).
  db.trades.push(
    {
      outTradeNo: '2026090922001485701414001',
      orgId: 'org_acme000000000000000000',
      userId: 'usr_test000000000000000000',
      status: 'confirmed',
      amountCents: 9900,
      createdAt: iso(t - 2 * 864e5),
    },
    {
      outTradeNo: '2026090922001485701414002',
      orgId: 'org_acme000000000000000000',
      userId: 'usr_test000000000000000000',
      status: 'pending',
      amountCents: 9900,
      createdAt: iso(t - 3600_000),
    },
    {
      outTradeNo: '2026090922001485701414003',
      orgId: 'org_acme000000000000000000',
      userId: 'usr_test000000000000000000',
      status: 'confirmed',
      amountCents: 9900,
      createdAt: iso(t - 5 * 864e5),
    },
  )
  // One seeded 'requested' row so the Billing 发票 table renders out of the box;
  // amountCents/invoiceNumber stay null until the (human) back office issues.
  db.invoices.push({
    id: 'inv_requested000000000000',
    orgId: 'org_acme000000000000000000',
    userId: 'usr_test000000000000000000',
    outTradeNo: '2026090922001485701414003',
    titleType: 'company',
    title: '杭州某某科技有限公司',
    taxId: '91330106MA2H1ABC7X',
    amountCents: null,
    invoiceNumber: null,
    status: 'requested',
    createdAt: iso(t - 864e5),
    updatedAt: iso(t - 864e5),
    issuedAt: null,
  })

  // ── Contract settlement (ADR-0030 demo): one order per visible state ──
  // prepay settled (synthetic 'prepay-confirm' receipt + balance credit), a
  // confirmed terms order awaiting receipts, a draft negotiable, and one
  // OVERDUE terms order (created 40d ago on a 30-day interval → overdue badge).
  const ORG = 'org_acme000000000000000000'
  db.contractOrders.push(
    {
      id: 'ord_prepaysettled0000000',
      orgId: ORG,
      amountCents: 5_000_000, // ¥50,000 prepay — settled at confirm
      settlementPeriodDays: null,
      titleType: 'company',
      title: '杭州某某科技有限公司',
      taxId: '91330106MA2H1ABC7X',
      state: 'settled',
      createdAt: iso(t - 20 * 864e5),
      updatedAt: iso(t - 20 * 864e5),
    },
    {
      id: 'ord_termsconfirmed000000',
      orgId: ORG,
      amountCents: 12_000_000, // ¥120,000 on 30-day settlement terms
      settlementPeriodDays: 30,
      titleType: 'company',
      title: '杭州某某科技有限公司',
      taxId: '91330106MA2H1ABC7X',
      state: 'confirmed',
      createdAt: iso(t - 10 * 864e5),
      updatedAt: iso(t - 10 * 864e5),
    },
    {
      id: 'ord_termspastdue000000',
      orgId: ORG,
      amountCents: 8_000_000,
      settlementPeriodDays: 30,
      titleType: 'company',
      title: '杭州某某科技有限公司',
      taxId: '91330106MA2H1ABC7X',
      state: 'confirmed',
      createdAt: iso(t - 40 * 864e5), // past the 30-day interval → overdue
      updatedAt: iso(t - 40 * 864e5),
    },
    {
      id: 'ord_draftnegotiating00000',
      orgId: ORG,
      amountCents: 3_000_000,
      settlementPeriodDays: null,
      titleType: 'personal',
      title: '张三',
      taxId: null,
      state: 'draft',
      createdAt: iso(t - 2 * 864e5),
      updatedAt: iso(t - 2 * 864e5),
    },
  )
  // Receipts: the prepay order's synthetic full receipt + one partial receipt
  // against the confirmed terms order. Both drive the pooled balance below.
  db.contractPayments.push(
    {
      id: 'pay_prepayconfirm000000',
      orgId: ORG,
      orderId: 'ord_prepaysettled0000000',
      amountCents: 5_000_000,
      reference: 'prepay-confirm',
      receivedAt: iso(t - 20 * 864e5),
      createdAt: iso(t - 20 * 864e5),
    },
    {
      id: 'pay_termspartial0000000',
      orgId: ORG,
      orderId: 'ord_termsconfirmed000000',
      amountCents: 4_000_000,
      reference: 'bank-20260915-001',
      receivedAt: iso(t - 5 * 864e5),
      createdAt: iso(t - 5 * 864e5),
    },
  )
  db.contractBalances.push({
    id: 'bal_acme00000000000000',
    orgId: ORG,
    balanceCents: 8_875_000, // 9M credits − 125K inference drawdown
    remainderMillicents: 0,
    expiresAt: null,
    state: 'active',
    createdAt: iso(t - 20 * 864e5),
    updatedAt: iso(t - 5 * 864e5),
  })
  db.contractBalanceEntries.push(
    {
      id: 'ent_prepaycredit000000',
      orgId: ORG,
      balanceId: 'bal_acme00000000000000',
      direction: 'credit',
      kind: 'order-payment', // receipt, not a wallet top-up — the ledger labels it 回款
      amountCents: 5_000_000,
      meterKey: null,
      idempotencyKey: 'order-payment:ord_prepaysettled0000000:prepay-confirm',
      createdAt: iso(t - 20 * 864e5),
    },
    {
      id: 'ent_termscredit000000',
      orgId: ORG,
      balanceId: 'bal_acme00000000000000',
      direction: 'credit',
      kind: 'order-payment',
      amountCents: 4_000_000,
      meterKey: null,
      idempotencyKey: 'order-payment:ord_termsconfirmed000000:bank-20260915-001',
      createdAt: iso(t - 5 * 864e5),
    },
    {
      id: 'ent_inferencedebit0000',
      orgId: ORG,
      balanceId: 'bal_acme00000000000000',
      direction: 'debit',
      amountCents: 125_000,
      meterKey: 'inference_gpu_seconds',
      idempotencyKey: 'inference:org_acme:dep_qwentest:demo-001',
      // Inside the wallet's 24h burn window — keeps the runway figure visible.
      createdAt: iso(t - 12 * 3600e3),
    },
  )

  // ── Notifications (framework surface; the console's
  //    /notifications inbox reads notifications) ──
  // One row carries an ACTION (`data.actionUrl`, the backend pool reminder's
  // shape: console-relative, pre-filled top-up); the others carry none, so
  // mock mode exercises both the linked and the copy-only rendering.
  db.notifications.push(
    {
      id: 'ntf_poolreminder0000000',
      orgId: 'org_acme000000000000000000',
      userId: 'usr_test000000000000000000',
      eventType: 'billing.pool_reminder',
      sourceModule: 'contract-settlement',
      sourceId: 'pool-reminder:1',
      category: 'system',
      priority: 'high',
      title: 'Top up ¥19.00 to cover the next billing cycle',
      body:
        'Your drawable pool is ¥5.00 — prepaid balance ¥2.00 plus promotional grant ¥3.00 — which is ' +
        '¥19.00 short of the ¥24.00 your running deployments need for the next billing cycle. ' +
        'Prepaid balance is your money: it is spendable down to zero and refundable. At zero, new cycles ' +
        'are refused and running deployments stop consuming — nothing is deleted, and a top-up resumes service.',
      data: { actionUrl: '/billing?topup=19.00', crossingSeq: 1, shortfallCents: 1900, requiredCents: 2400 },
      actorId: null,
      locale: null,
      readAt: null,
      archivedAt: null,
      expiresAt: null,
      createdAt: iso(t - 3600_000),
    },
    {
      id: 'ntf_deploy000000000000000',
      orgId: 'org_acme000000000000000000',
      userId: 'usr_test000000000000000000',
      eventType: 'deployment.ready',
      sourceModule: 'deployment-lifecycle',
      sourceId: 'deployment-ready:qwen-test',
      category: 'transactional',
      priority: 'normal',
      title: 'Deployment ready',
      body: 'qwen-test is ready on A100-80G×1 (mock seed).',
      data: null,
      actorId: null,
      locale: null,
      readAt: iso(t - 1800_000),
      archivedAt: null,
      expiresAt: null,
      createdAt: iso(t - 3600_000),
    },
    {
      id: 'ntf_billing00000000000000',
      orgId: 'org_acme000000000000000000',
      userId: 'usr_test000000000000000000',
      eventType: 'billing.usage_milestone',
      sourceModule: 'inference-billing',
      sourceId: null,
      category: 'transactional',
      priority: 'normal',
      title: 'Usage milestone',
      body: 'Inference usage exceeded 500k tokens this week (mock seed).',
      data: null,
      actorId: null,
      locale: null,
      readAt: null,
      archivedAt: null,
      expiresAt: null,
      createdAt: iso(t - 7200_000),
    },
  )

  // ── Announcements board (platform-level; the public GET serves live rows
  //    pinned-first). Three seeds exercise the surface branches: a pinned
  //    activity with a CTA, a plain announcement, and a SCHEDULED row that
  //    stays invisible on the public board until its window opens. ──
  db.announcements.push(
    {
      id: 'ann_launchpromo000000000',
      kind: 'activity',
      pinned: true,
      titleZh: '新用户礼遇：首充等额赠送（上限 ¥50）',
      bodyZh: '首次充值等额加送（90 天有效），可用于任意 GPU 计费；邀请好友首充，双方各得 ¥20。',
      titleEn: 'First top-up matched up to ¥50',
      bodyEn: 'Your first top-up earns equal grant credit (valid 90 days) — spendable on any GPU meter. Refer a friend: ¥20 each.',
      actionUrl: '/billing?topup=19.00',
      startsAt: iso(t - 7 * 864e5),
      endsAt: null,
      createdBy: 'usr_test000000000000000000',
      createdAt: iso(t - 2 * 864e5),
      updatedAt: iso(t - 2 * 864e5),
    },
    {
      id: 'ann_maintenance00000000',
      kind: 'announcement',
      pinned: false,
      titleZh: '例行维护完成：推理网关延迟优化已上线',
      bodyZh: '上周六的网关升级已完成，冷启动 P50 从 8.2s 降至 5.1s。',
      titleEn: null,
      bodyEn: null,
      actionUrl: null,
      startsAt: null,
      endsAt: null,
      createdBy: 'usr_test000000000000000000',
      createdAt: iso(t - 864e5),
      updatedAt: iso(t - 864e5),
    },
    {
      id: 'ann_scheduled000000000',
      kind: 'announcement',
      pinned: false,
      titleZh: '计划维护：下周六 02:00–04:00 存储升级',
      bodyZh: '对象存储集群滚动升级，期间上传可能短暂失败。',
      titleEn: null,
      bodyEn: null,
      actionUrl: null,
      // Window opens in a week — invisible on the public board until then.
      startsAt: iso(t + 7 * 864e5),
      endsAt: iso(t + 7 * 864e5 + 3 * 3600e3),
      createdBy: 'usr_test000000000000000000',
      createdAt: iso(t - 3600e3),
      updatedAt: iso(t - 3600e3),
    },
  )

  // No /audit or /webhooks seeds — neither route exists on the real backend
  // (the framework's audit module ships no HTTP surface; webhook CRUD lives at
  // /observability/sla-webhook), so the mock serves neither.

  void GPU_CATALOG
  void TIMINGS
  return db
}

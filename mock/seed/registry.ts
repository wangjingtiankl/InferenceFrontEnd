// Registry seeds — models & versions (incl. hub-sourced), deployments, datasets.
// Split from seed.ts (#37).

import type { DeploymentRow } from '../rows'
import type { SeedCtx } from './ctx'

type FailedDeploymentFixtureInput = {
  id: string
  orgId: string
  modelId: string
  versionId: string
  name: string
  gpuType: string
  gpuCount: number
  createdAtMs: number
  failedAtMs: number
  failure: { code: string; cause: string; logTail: string }
}

/** Build a terminal failed deployment fixture directly (independent of DELETE,
 *  which hard-deletes rows like the backend). */
function createFailedDeploymentFixture(
  iso: (ms: number) => string,
  input: FailedDeploymentFixtureInput,
): DeploymentRow {
  const createdAt = iso(input.createdAtMs)
  const failedAt = iso(input.failedAtMs)
  return {
    id: input.id,
    orgId: input.orgId,
    modelId: input.modelId,
    versionId: input.versionId,
    name: input.name,
    state: 'failed',
    gpuType: input.gpuType,
    gpuCount: input.gpuCount,
    runtimeConfig: { runtime: 'vllm' },
    idleTimeoutSeconds: 300,
    endpointUrl: null,
    billingMode: 'metered',
    keepWarm: false,
    reservedUntil: null,
    declaredSpec: null,
    reservedDuration: null,
    reservedQuoteHandle: null,
    failure: input.failure,
    events: [
      { kind: 'deployments.deployment.created', cause: `model ${input.modelId} (${input.versionId})`, at: createdAt },
      { kind: 'deployments.deployment.failed', cause: input.failure.cause, at: failedAt },
    ],
    stateChangedAt: input.failedAtMs,
    createdAt,
    updatedAt: failedAt,
  }
}

export function seedRegistry(ctx: SeedCtx): void {
  const { db, t, t0, iso } = ctx
  // ── Models & versions ──
  db.models.push({
    id: 'mdl_qwentest000000000000000',
    orgId: '11111111-1111-4111-8111-111111111111',
    name: 'qwen-test',
    description: 'Qwen3.8-0.6B-Instruct demo model (seeded)',
    defaultVersionId: 'ver_qwenv10000000000000000',
    lifecycleState: 'active',
    createdAt: iso(t0 + 2 * 864e5),
    updatedAt: iso(t0 + 2 * 864e5),
  })
  db.versions.push({
    id: 'ver_qwenv10000000000000000',
    orgId: '11111111-1111-4111-8111-111111111111',
    modelId: 'mdl_qwentest000000000000000',
    versionNumber: 1,
    tag: 'instruct',
    lifecycleState: 'available',
    visibility: 'private',
    manifestUri: 'models/11111111-1111-4111-8111-111111111111/mdl_qwentest000000000000000/1/manifest.json',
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
    detectedAt: iso(t0 + 2 * 864e5),
    createdAt: iso(t0 + 2 * 864e5),
    updatedAt: iso(t0 + 2 * 864e5),
  })
  // Second version left in `validating` so the versions poll (validating→available) is observable.
  db.versions.push({
    id: 'ver_qwenv20000000000000000',
    orgId: '11111111-1111-4111-8111-111111111111',
    modelId: 'mdl_qwentest000000000000000',
    versionNumber: 2,
    tag: 'instruct-awq',
    lifecycleState: 'validating',
    visibility: 'private',
    manifestUri: 'models/11111111-1111-4111-8111-111111111111/mdl_qwentest000000000000000/2/manifest.json',
    detectionResult: null,
    lineageType: 'upload',
    detectedAt: null,
    createdAt: iso(t - 60_000),
    updatedAt: iso(t - 60_000),
  })

  db.models.push({
    id: 'mdl_llamademo0000000000000',
    orgId: '11111111-1111-4111-8111-111111111111',
    name: 'llama-demo',
    description: 'Llama-4-8B-Instruct demo model (seeded)',
    defaultVersionId: 'ver_llamav100000000000000',
    lifecycleState: 'active',
    createdAt: iso(t0 + 3 * 864e5),
    updatedAt: iso(t0 + 3 * 864e5),
  })
  db.versions.push({
    id: 'ver_llamav100000000000000',
    orgId: '11111111-1111-4111-8111-111111111111',
    modelId: 'mdl_llamademo0000000000000',
    versionNumber: 1,
    tag: '8b-instruct',
    lifecycleState: 'available',
    visibility: 'private',
    manifestUri: 'models/11111111-1111-4111-8111-111111111111/mdl_llamademo0000000000000/1/manifest.json',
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
    detectedAt: iso(t0 + 3 * 864e5),
    createdAt: iso(t0 + 3 * 864e5),
    updatedAt: iso(t0 + 3 * 864e5),
  })

  // Hub-sourced model (ADR-0026) — two hub-referenced versions (ADR-0051: the
  // weights stay on the hub, we keep no copy). v1 is the model's default (the
  // deployment runs it); v2 is the base a training job starts from — which
  // proves gh #198: a hub base trains with no staging step.
  db.models.push({
    id: 'mdl_hubqwen00000000000000',
    orgId: '11111111-1111-4111-8111-111111111111',
    name: 'qwen3.8-hub',
    description: 'Qwen/Qwen3.8-0.6B-Instruct imported from ModelScope (seeded)',
    defaultVersionId: 'ver_hubv1default00000000',
    lifecycleState: 'active',
    createdAt: iso(t0 + 4 * 864e5),
    updatedAt: iso(t0 + 4 * 864e5),
  })
  db.versions.push(
    {
      id: 'ver_hubv1default00000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      modelId: 'mdl_hubqwen00000000000000',
      versionNumber: 1,
      tag: 'instruct',
      lifecycleState: 'available',
      visibility: 'private',
      manifestUri: 'models/11111111-1111-4111-8111-111111111111/mdl_hubqwen00000000000000/1/manifest.json',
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
      detectedAt: iso(t0 + 4 * 864e5),
      source: 'hub',
      hubRef: 'Qwen/Qwen3.8-0.6B-Instruct@master',
      createdAt: iso(t0 + 4 * 864e5),
      updatedAt: iso(t0 + 4 * 864e5 + 3600_000),
    },
    {
      id: 'ver_hubv2trainbase000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      modelId: 'mdl_hubqwen00000000000000',
      versionNumber: 2,
      tag: 'instruct-bf16',
      lifecycleState: 'available',
      visibility: 'private',
      manifestUri: 'models/11111111-1111-4111-8111-111111111111/mdl_hubqwen00000000000000/2/manifest.json',
      // The hub import runs the SAME detection pipeline as an upload, so the row
      // carries a parameter count — "unstaged" is about the WEIGHTS' storage
      // (no platform copy), not about detection. A base with no usable parameter
      // count is a 400 (training-lifecycle.BASE_MODEL_OUT_OF_SCOPE), so this
      // row has to be detected for the gh #198 demo to be the backend's shape.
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
      detectedAt: iso(t - 120_000),
      source: 'hub',
      hubRef: 'Qwen/Qwen3.8-0.6B-Instruct@master',
      createdAt: iso(t - 120_000),
      updatedAt: iso(t - 120_000),
    },
  )

  // Speech models (ADR-0084) — the reserved face's second arm. The ARM is
  // the version's detected family; the mock never learns it from a request.
  // The ASR model is measured (architecture set), so its menu publishes the
  // RTF × concurrency matrix and the quote sells. The TTS model has NO
  // measured checkpoint — today's CosyVoice arm: an EMPTY menu with a
  // speech-shaped refusal packet.
  db.models.push(
    {
      id: 'mdl_speechasr00000000000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      name: 'sensevoice-demo',
      description: 'SenseVoiceSmall speech-recognition demo model (seeded)',
      defaultVersionId: 'ver_speechasrv100000000000',
      lifecycleState: 'active',
      createdAt: iso(t0 + 5 * 864e5),
      updatedAt: iso(t0 + 5 * 864e5),
    },
    {
      id: 'mdl_speechtts00000000000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      name: 'cosyvoice-demo',
      description: 'CosyVoice2 text-to-speech demo model (seeded, not yet measured)',
      defaultVersionId: 'ver_speechttsv100000000000',
      lifecycleState: 'active',
      createdAt: iso(t0 + 5 * 864e5),
      updatedAt: iso(t0 + 5 * 864e5),
    },
  )
  db.versions.push(
    {
      id: 'ver_speechasrv100000000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      modelId: 'mdl_speechasr00000000000000',
      versionNumber: 1,
      tag: 'small',
      lifecycleState: 'available',
      visibility: 'private',
      manifestUri: 'models/11111111-1111-4111-8111-111111111111/mdl_speechasr00000000000000/1/manifest.json',
      detectionResult: {
        family: 'sensevoice',
        architecture: 'SenseVoiceSmall',
        parameterCount: 0.23,
        confidence: 'high',
        warnings: [],
        compatibleRuntimes: [{ runtime: 'speech', priority: 1 }],
        detectedVia: 2,
      },
      lineageType: 'upload',
      detectedAt: iso(t0 + 5 * 864e5),
      createdAt: iso(t0 + 5 * 864e5),
      updatedAt: iso(t0 + 5 * 864e5),
    },
    {
      id: 'ver_speechttsv100000000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      modelId: 'mdl_speechtts00000000000000',
      versionNumber: 1,
      tag: 'v2',
      lifecycleState: 'available',
      visibility: 'private',
      manifestUri: 'models/11111111-1111-4111-8111-111111111111/mdl_speechtts00000000000000/1/manifest.json',
      // Detected as a speech family, but nothing has been measured for it —
      // the empty-menu refusal packet is the platform's honest answer.
      detectionResult: {
        family: 'cosyvoice',
        architecture: null,
        confidence: 'low',
        warnings: [],
        compatibleRuntimes: [{ runtime: 'speech', priority: 1 }],
        detectedVia: 2,
      },
      lineageType: 'upload',
      detectedAt: iso(t0 + 5 * 864e5),
      createdAt: iso(t0 + 5 * 864e5),
      updatedAt: iso(t0 + 5 * 864e5),
    },
  )

  // ── Deployments ──
  const deployments: DeploymentRow[] = [
    {
      id: 'dep_qwentest0000000000000',
      orgId: '11111111-1111-4111-8111-111111111111',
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
      // ADR-0052 (#47) — the seeded rows predate the promise contract: they
      // promise nothing, and the console renders a 历史包 badge for a package
      // row rather than an invented promise.
      declaredSpec: null,
      reservedDuration: null,
      reservedQuoteHandle: null,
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
      orgId: '11111111-1111-4111-8111-111111111111',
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
      declaredSpec: null,
      reservedDuration: null,
      reservedQuoteHandle: null,
      // gh #278 — this row's card slice sits BELOW the 20-sample floor: the read
      // publishes the observed min–max interval and NO percentile, NO ETA. Waking
      // it (inference → cold_starting) shows this measured branch on the detail.
      coldStartEstimate: { samples: 8, p90Ms: null, observedMinMs: 9000, observedMaxMs: 26000, estimatedReadyAt: null, provenance: 'measured' },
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
      // gh #278 bring-up demo — a warming row whose card slice is AT/above the
      // 20-sample floor, so the read publishes the derived P90 (+ live ETA).
      // Pinned explicitly via pinState so tick() keeps it observable in
      // `provisioning` while stateChangedAt stays a valid past instant.
      id: 'dep_warmdemo0000000000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      modelId: 'mdl_qwentest000000000000000',
      versionId: 'ver_qwenv10000000000000000',
      name: 'warming-demo',
      state: 'provisioning',
      gpuType: 'A100-80G',
      gpuCount: 1,
      idleTimeoutSeconds: 300,
      endpointUrl: null,
      billingMode: 'metered',
      keepWarm: false,
      reservedUntil: null,
      declaredSpec: null,
      reservedDuration: null,
      reservedQuoteHandle: null,
      coldStartEstimate: { samples: 137, p90Ms: 45000, observedMinMs: 12000, observedMaxMs: 60000, estimatedReadyAt: null, provenance: 'derived' },
      pinState: true,
      events: [
        { kind: 'deployments.deployment.created', cause: 'model mdl_qwentest000000000000000 (ver_qwenv10000000000000000)', at: iso(t - 60_000) },
      ],
      stateChangedAt: t - 10_000,
      createdAt: iso(t - 60_000),
      updatedAt: iso(t - 10_000),
    },
    {
      // gh #278 — the measured branch, pinned alongside the derived one so BOTH
      // cold-start shapes are demoable without racing the 4s wake window. This
      // slice is BELOW the 20-sample floor: interval + sample count, NO P90 and
      // NO ETA (the console shows 「暂不给出就绪时间」).
      id: 'dep_warmmeasured000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      modelId: 'mdl_llamademo0000000000000',
      versionId: 'ver_llamav100000000000000',
      name: 'warming-sparse',
      state: 'loading',
      gpuType: 'A100-40G',
      gpuCount: 1,
      idleTimeoutSeconds: 300,
      endpointUrl: null,
      billingMode: 'metered',
      keepWarm: false,
      reservedUntil: null,
      declaredSpec: null,
      reservedDuration: null,
      reservedQuoteHandle: null,
      coldStartEstimate: { samples: 8, p90Ms: null, observedMinMs: 9000, observedMaxMs: 26000, estimatedReadyAt: null, provenance: 'measured' },
      pinState: true,
      events: [
        { kind: 'deployments.deployment.created', cause: 'model mdl_llamademo000000000000000 (ver_llamav100000000000000)', at: iso(t - 90_000) },
      ],
      stateChangedAt: t - 15_000,
      createdAt: iso(t - 90_000),
      updatedAt: iso(t - 15_000),
    },
    // failed terminal state — UI shows the "create replacement" CTA path
    createFailedDeploymentFixture(iso, {
      id: 'dep_faileddemo00000000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      modelId: 'mdl_llamademo0000000000000',
      versionId: 'ver_llamav100000000000000',
      name: 'failed-demo',
      gpuType: 'L20-48G',
      gpuCount: 2,
      createdAtMs: t - 864e5 - 600_000,
      failedAtMs: t - 864e5,
      failure: {
        code: 'deployment-lifecycle.RUNTIME_LOAD_FAILED',
        cause: 'Model load timed out for deployment dep_faileddemo00000000000',
        logTail: '[nodeagent] pulling layers…\n[nodeagent] load model weights: 0%\n[nodeagent] deadline exceeded waiting for runtime ready',
      },
    }),
    // ADR-0045 dead-link terminal failure — the hub version's ModelScope repo
    // is gone; the detail page renders the remediation copy, never a retry.
    createFailedDeploymentFixture(iso, {
      id: 'dep_deadlink000000000000',
      orgId: '11111111-1111-4111-8111-111111111111',
      modelId: 'mdl_hubqwen00000000000000',
      versionId: 'ver_hubv1default00000000',
      name: 'hub-dead-link',
      gpuType: 'A100-40G',
      gpuCount: 1,
      createdAtMs: t - 3 * 3600_000,
      failedAtMs: t - 2 * 3600_000,
      failure: {
        code: 'deployment-lifecycle.UPSTREAM_MODEL_UNREACHABLE',
        cause: 'ModelScope repo Qwen/Qwen3.8-0.6B-Instruct@master is no longer reachable (HTTP 404)',
        logTail: '[nodeagent] resolving hub repo…\n[nodeagent] upstream 404 — repo deleted or renamed',
      },
    }),
  ]
  db.deployments.push(...deployments)

  // ── Datasets ──
  db.datasets.push(
    {
      id: 'ds_sftdemo000000000000000',
      orgId: '11111111-1111-4111-8111-111111111111',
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
      orgId: '11111111-1111-4111-8111-111111111111',
      name: 'dpo-preference-pairs',
      format: 'jsonl',
      schema: { fields: { prompt: 'text', chosen: 'text', rejected: 'text' } },
      rowCount: 860,
      manifestUri: 's3://mock-bucket/datasets/dpo-preference-pairs/manifest.json',
      createdAt: iso(t - 4 * 864e5),
      updatedAt: iso(t - 4 * 864e5),
    },
  )
}

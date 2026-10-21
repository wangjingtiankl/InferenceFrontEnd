// Observability — usage summary, deployment/job status, capabilities.
// Split from handlers/mlops.ts (#37).

import { ok, type Route } from '../../router'
import { notFoundInOrg, resolveOrg } from '../util'
import { inferenceGpuSeconds, meteredUsage, storageCostCny, trainingGpuSeconds, windowFrom } from './meters'

export const mlopsObservabilityRoutes: Route[] = [
  // ── Observability ──
  {
    // Real wire shape: {usage: {inference, training, storage: UsageBreakdown},
    // advancedAccess: {granted}} — per-domain aggregate + feature gate, no record
    // list. The envelope peel keeps both keys; observability reads them verbatim.
    method: 'GET',
    pattern: '/observability/usage',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const { start, end } = windowFrom(ctx)
      ok(ctx, 200, {
        usage: {
          inference: meteredUsage(inferenceGpuSeconds(ctx, org.orgId, start, end), start, end, 'gpu-second'),
          training: meteredUsage(trainingGpuSeconds(ctx, org.orgId, start, end), start, end, 'gpu-second'),
          storage: meteredUsage(storageCostCny(ctx, start, end), start, end, 'cny'),
        },
        advancedAccess: { granted: true },
      })
    },
  },
  {
    method: 'GET',
    pattern: '/observability/deployments/:deploymentId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const d = ctx.db.deployments.find((x) => x.id === ctx.params.deploymentId && x.orgId === org.orgId)
      if (!d) return void notFoundInOrg(ctx, 'observability.DEPLOYMENT_NOT_FOUND', 'Deployment')
      const health = d.state === 'ready' ? 'healthy' : d.state === 'idle' ? 'idle' : d.state === 'scaled_to_zero' ? 'stopped' : d.state === 'failed' ? 'unhealthy' : 'starting'
      ok(ctx, 200, {
        deployment: {
          deploymentId: d.id,
          orgId: d.orgId,
          modelId: d.modelId,
          versionId: d.versionId,
          name: d.name,
          state: d.state,
          health,
          gpuType: d.gpuType,
          gpuCount: d.gpuCount,
          tensorParallelSize: d.tensorParallelSize ?? 1,
          pipelineParallelSize: d.pipelineParallelSize ?? 1,
          idleTimeoutSeconds: d.idleTimeoutSeconds,
          endpointUrl: d.endpointUrl,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        },
      })
    },
  },
  {
    method: 'GET',
    pattern: '/observability/training/:jobId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const job = ctx.db.jobs.find((j) => j.id === ctx.params.jobId && j.orgId === org.orgId)
      if (!job) return void notFoundInOrg(ctx, 'observability.JOB_NOT_FOUND', 'Job')
      ok(ctx, 200, {
        job: {
          jobId: job.id,
          orgId: job.orgId,
          baseModelId: job.baseModelId,
          baseVersionId: job.baseVersionId,
          datasetId: job.datasetId,
          method: job.method,
          // ADR-0052 §the training face: the progress read names no card.
          state: job.state,
          outputVersionId: job.outputVersionId,
          error: job.error ?? null,
          createdAt: job.createdAt,
          updatedAt: job.updatedAt,
          progress: { state: job.state, elapsedSeconds: Math.round((ctx.db.now() - job.stateChangedAt) / 1000) },
        },
      })
    },
  },
  {
    method: 'GET',
    pattern: '/observability/capabilities',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      // The in-process mock presents a fully-configured backend (B-01 would
      // report mock:true only when a real provider slot fell back). Mirrors
      // the backend's resolved per-slot provider truth.
      ok(ctx, 200, {
        capabilities: {
          storage: { providers: ['s3'], mock: false },
          gpu: { providerCount: 2, mock: false },
          serving: { providers: ['vllm'], mock: false },
          training: { providers: ['llama_factory'], mock: false },
          payment: { providers: ['alipay'], mock: false },
        },
      })
    },
  },
]

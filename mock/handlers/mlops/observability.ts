
import { ok, type Route } from '../../router'
import { notFoundInOrg, resolveOrg } from '../util'
import { inferenceChargedCny, inferenceRequestCount, meteredUsage, storageCostCny, storageMeteredUsage, trainingChargedCny, trainingJobCount, windowFrom } from './meters'

export const mlopsObservabilityRoutes: Route[] = [
  {
    method: 'GET',
    pattern: '/observability/usage',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const { start, end } = windowFrom(ctx)
      ok(ctx, 200, {
        usage: {
          inference: meteredUsage(inferenceChargedCny(ctx, org.orgId, start, end), start, end, 'cny', inferenceRequestCount(ctx, org.orgId, start, end)),
          training: meteredUsage(trainingChargedCny(ctx, org.orgId, start, end), start, end, 'cny', trainingJobCount(ctx, org.orgId, start, end)),
          storage: storageMeteredUsage(storageCostCny(ctx, org.orgId, start, end), start, end, 'cny', null),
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
]

// Pool / Queue / Dispatch — read-only ops surfaces. Split from
// handlers/registry.ts (#37).

import { ok, type Route } from '../../router'
import { resolveOrg } from '../util'

export const registryOpsRoutes: Route[] = [
  // ── Pool / Queue / Dispatch (read-only ops) ──
  {
    method: 'GET',
    pattern: '/pool/state',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      const nodes = ctx.db.deployments
        .filter((d) => d.state === 'ready')
        .slice(0, 4)
        .map((d, i) => ({
          nodeId: `mock-node-${i + 1}`,
          providerId: 'mock',
          gpuType: d.gpuType,
          gpuCount: d.gpuCount,
          endpoint: `mock-node-${i + 1}.internal:8080`,
          state: 'ready',
          preemptible: false,
        }))
      ok(ctx, 200, {
        state: { nodes, deploymentRequestCounts: {}, warmNodes: nodes.slice(0, 1) },
        pool: {
          // `pool` alias — the console unwraps `.pool` when present
          warm: { targetSize: 2, currentSize: nodes.length, gpuType: 'A100-80G' },
          directives: [
            { gpuType: 'A100-80G', minIdle: 1, maxIdle: 2, enabled: true },
            { gpuType: 'L20-48G', minIdle: 0, maxIdle: 1, enabled: true },
          ],
          reclaimAfterSeconds: 900,
        },
      })
    },
  },


  {
    method: 'GET',
    pattern: '/queue/state',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      ok(ctx, 200, {
        policyId: 'fifo-default',
        entries: [],
        length: 0,
        queue: { depth: 0, oldestEnqueuedAt: null, order: [], policy: 'fifo', maxConcurrency: 5 },
      })
    },
  },
  {
    method: 'GET',
    pattern: '/dispatch/runtimes',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      ok(ctx, 200, {
        runtimes: [
          { runtimeId: 'vllm', activeLoads: ctx.db.deployments.filter((d) => d.state === 'ready').length, version: '0.6.3', healthy: true },
          { runtimeId: 'sglang', activeLoads: 0, version: '0.3.6', healthy: true },
        ],
      })
    },
  },
  {
    method: 'GET',
    pattern: '/dispatch/runtimes/:runtimeId/health',
    handler: (ctx) => {
      ok(ctx, 200, { runtimeId: ctx.params.runtimeId, activeLoads: 0, healthy: true })
    },
  },
  {
    method: 'GET',
    pattern: '/dispatch/frameworks',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      ok(ctx, 200, {
        frameworks: [
          { frameworkId: 'llama_factory', activeJobs: ctx.db.jobs.filter((j) => !['completed', 'cancelled', 'failed'].includes(j.state)).length, healthy: true },
        ],
      })
    },
  },
  {
    method: 'GET',
    pattern: '/dispatch/frameworks/:frameworkId/health',
    handler: (ctx) => {
      ok(ctx, 200, { frameworkId: ctx.params.frameworkId, activeJobs: 0, healthy: true })
    },
  },
]

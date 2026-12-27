import { ok, type Route } from '../../router'
import { resolveOrg } from '../util'
import type { DedicatedCatalogEntry } from '../../../src/lib/resources/dedicatedCatalog'

export const DEDICATED_CATALOG_SAMPLE: DedicatedCatalogEntry[] = [
  {
    modelKey: 'deepseek-ai/deepseek-r1-distill-qwen-7b',
    revision: 'rostercommit0001',
    sources: ['hot-shelf'],
    requireShelf: false,
    onShelf: true,
    shelfDcCount: 2,
  },
  {
    modelKey: 'meta-llama/llama-3.1-8b-instruct',
    revision: 'rostercommit0002',
    sources: ['hot-shelf'],
    requireShelf: false,
    onShelf: false,
    shelfDcCount: 0,
  },
  {
    modelKey: 'qwen/qwen2.5-14b-instruct',
    revision: 'profilecommit001',
    sources: ['dedicated', 'hot-shelf'],
    requireShelf: true,
    onShelf: true,
    shelfDcCount: 1,
    engine: 'vllm',
    quantization: 'awq',
    maxModelLen: 131072,
    badge: 'dedicated',
    verifiedSingleStreamTps: 41.2,
  },
  {
    modelKey: 'qwen/qwen2.5-7b-instruct',
    revision: 'profilecommit002',
    sources: ['dedicated'],
    requireShelf: true,
    onShelf: false,
    shelfDcCount: 0,
    engine: 'vllm',
    quantization: 'awq',
    maxModelLen: 131072,
    badge: 'dedicated',
    dedicatedTier: 'sample-tier',
    verifiedSingleStreamTps: 58.4,
    verifiedTtftMs: 320,
    verifiedContextTokens: 131072,
    verifiedConcurrency: 8,
  },
]

export const registryDedicatedCatalogRoutes: Route[] = [
  {
    method: 'GET',
    pattern: '/dedicated-models',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      ok(ctx, 200, { models: DEDICATED_CATALOG_SAMPLE })
    },
  },
]

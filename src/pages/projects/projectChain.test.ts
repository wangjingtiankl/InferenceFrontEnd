import { describe, it, expect } from 'vitest'
import {
  deriveProjectChain,
  deriveVersionHistory,
  deriveDirectDeployments,
  deriveDatasetRefs,
  type ProjectChainInput,
} from './projectChain'
import type { Deployment, EvalRun, TrainingJob } from '@/types/api'

const empty: ProjectChainInput = {
  trainingTotal: 0,
  trainingCompleted: 0,
  trainingActive: 0,
  evalTotal: 0,
  evalCompleted: 0,
  evalActive: 0,
  deployTotal: 0,
  deployReady: 0,
}

describe('deriveProjectChain', () => {
  it('fresh project starts at the dataset step', () => {
    const chain = deriveProjectChain(empty)
    expect(chain.next).toBe('dataset')
    expect(chain.training).toBe('todo')
    expect(chain.eval).toBe('todo')
    expect(chain.serve).toBe('todo')
  })

  it('running training keeps next at training', () => {
    const chain = deriveProjectChain({ ...empty, trainingTotal: 1, trainingActive: 1 })
    expect(chain.training).toBe('active')
    expect(chain.next).toBe('training')
  })

  it('completed training moves next to eval', () => {
    const chain = deriveProjectChain({ ...empty, trainingTotal: 1, trainingCompleted: 1 })
    expect(chain.training).toBe('done')
    expect(chain.next).toBe('eval')
  })

  it('completed eval moves next to go-live even while another training runs', () => {
    const chain = deriveProjectChain({
      ...empty,
      trainingTotal: 2,
      trainingCompleted: 1,
      trainingActive: 1,
      evalTotal: 1,
      evalCompleted: 1,
    })
    expect(chain.eval).toBe('done')
    expect(chain.next).toBe('serve')
  })

  it('keeps an unavailable service in review even after evaluation', () => {
    const chain = deriveProjectChain({ ...empty, evalCompleted: 1, deployTotal: 1, deployReady: 0 })
    expect(chain.serve).toBe('active')
    expect(chain.next).toBe('inspect')
  })

  it('ready deployment marks serve done', () => {
    const chain = deriveProjectChain({ ...empty, deployTotal: 1, deployReady: 1 })
    expect(chain.serve).toBe('done')
  })

  it('failed-only eval is active, not done', () => {
    const chain = deriveProjectChain({ ...empty, evalTotal: 1 })
    expect(chain.eval).toBe('active')
  })
})

function job(partial: Partial<TrainingJob>): TrainingJob {
  return {
    id: 'job-1',
    orgId: 'org-1',
    baseModelId: 'm-base',
    baseVersionId: 'ver-base',
    datasetId: 'ds-1',
    method: 'lora',
    state: 'completed',
    spec: {},
    resume: { count: 0, limit: 3, resumedFrom: null },
    createdAt: '2026-10-02T00:00:00Z',
    updatedAt: '2026-10-02T00:00:00Z',
    ...partial,
  } as TrainingJob
}

function run(partial: Partial<EvalRun>): EvalRun {
  return {
    id: 'run-1',
    orgId: 'org-1',
    candidateVersionId: 'ver-out-1',
    baseVersionId: 'ver-base',
    mode: 'paired',
    datasetId: 'ds-1',
    state: 'completed',
    scorer: { type: 'exact' },
    examplesCount: 10,
    createdAt: '2026-10-03T00:00:00Z',
    updatedAt: '2026-10-03T00:00:00Z',
    ...partial,
  } as EvalRun
}

function dep(partial: Partial<Deployment>): Deployment {
  return {
    id: 'dep-1',
    orgId: 'org-1',
    modelId: 'm-1',
    versionId: 'ver-out-1',
    name: 'svc',
    state: 'ready',
    coldStartEstimate: null,
    coldStartProgress: null,
    startupClass: null,
    declaredSpec: null,
    reservedDuration: null,
    createdAt: '2026-10-04T00:00:00Z',
    updatedAt: '2026-10-04T00:00:00Z',
    ...partial,
  } as Deployment
}

describe('deriveVersionHistory', () => {
  it('binds evals and deployments only by the exact output version id', () => {
    const rows = deriveVersionHistory(
      [job({ id: 'job-1', outputVersionId: 'ver-out-1', quote: { priceCents: 2400 } as never })],
      [
        run({ id: 'run-hit', candidateVersionId: 'ver-out-1', chargedCny: 6 }),
        run({ id: 'run-miss', candidateVersionId: 'ver-out-2', chargedCny: 99 }),
      ],
      [
        dep({ id: 'dep-hit', versionId: 'ver-out-1' }),
        dep({ id: 'dep-miss', versionId: 'ver-base' }),
      ],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]!.evals.map((r) => r.id)).toEqual(['run-hit'])
    expect(rows[0]!.deployments.map((d) => d.id)).toEqual(['dep-hit'])
    expect(rows[0]!.trainingCents).toBe(2400)
    expect(rows[0]!.evalChargedCny).toBe(6)
  })

  it('skips jobs without an output version and sorts newest first', () => {
    const rows = deriveVersionHistory(
      [
        job({ id: 'job-old', outputVersionId: 'ver-out-1', createdAt: '2026-10-01T00:00:00Z' }),
        job({ id: 'job-running', outputVersionId: null, state: 'running' }),
        job({ id: 'job-new', outputVersionId: 'ver-out-2', createdAt: '2026-10-05T00:00:00Z' }),
      ],
      [],
      [],
    )
    expect(rows.map((r) => r.job.id)).toEqual(['job-new', 'job-old'])
    expect(rows[0]!.trainingCents).toBeNull()
    expect(rows[0]!.evalChargedCny).toBeNull()
  })

  it('direct deployments are those whose version no project job produced', () => {
    const direct = deriveDirectDeployments(
      [job({ outputVersionId: 'ver-out-1' })],
      [dep({ id: 'dep-tuned', versionId: 'ver-out-1' }), dep({ id: 'dep-base', versionId: 'ver-base' })],
    )
    expect(direct.map((d) => d.id)).toEqual(['dep-base'])
  })
})

describe('deriveDatasetRefs', () => {
  it('unions training and eval dataset references with per-kind counts', () => {
    const refs = deriveDatasetRefs(
      [job({ datasetId: 'ds-1' }), job({ id: 'job-2', datasetId: 'ds-1' }), job({ id: 'job-3', datasetId: 'ds-2' })],
      [run({ datasetId: 'ds-1' }), run({ id: 'run-2', datasetId: 'ds-3' })],
    )
    expect(refs).toEqual([
      { datasetId: 'ds-1', trainingUses: 2, evalUses: 1 },
      { datasetId: 'ds-2', trainingUses: 1, evalUses: 0 },
      { datasetId: 'ds-3', trainingUses: 0, evalUses: 1 },
    ])
  })

  it('empty when nothing references a dataset', () => {
    expect(deriveDatasetRefs([], [])).toEqual([])
  })
})

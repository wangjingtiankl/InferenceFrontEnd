import { describe, expect, it } from 'vitest'
import { deriveNextStep, latest } from './nextStep'

const job = { id: 'train-1', createdAt: '2026-11-01', baseVersionId: 'base-1', state: 'completed' } as const
const run = { id: 'run-1', createdAt: '2026-11-02', state: 'completed' } as const
const service = { id: 'service-1', name: 'support+v2', createdAt: '2026-11-03', state: 'ready', reservedDuration: null } as const

describe('dashboard next step', () => {
  it('leaves an empty organization to the first training guide', () => {
    expect(deriveNextStep()).toBeUndefined()
  })

  it.each(['failed', 'cancelled', 'running', 'completed'] as const)('opens %s training without a usable output', state => {
    expect(deriveNextStep({ ...job, state })?.to).toBe('/training/train-1')
  })

  it('preselects both versions for a new evaluation only after completion', () => {
    const output = { ...job, outputVersionId: 'tuned+1' }
    expect(deriveNextStep(output)?.to).toBe('/eval?new=1&candidateVersionId=tuned%2B1&baseVersionId=base-1')
    const attributed = { ...output, projectId: 'project&1' }
    expect(deriveNextStep(attributed)?.to).toContain('&projectId=project%261')
    expect(deriveNextStep({ ...output, state: 'failed' })?.to).toBe('/training/train-1')
  })

  it('opens a completed report for review without assuming a win', () => {
    expect(deriveNextStep(job, run)).toEqual({ kind: 'review', to: '/eval/run-1' })
  })

  it.each(['running', 'failed'] as const)('opens a %s evaluation without suggesting deployment', state => {
    expect(deriveNextStep(job, { ...run, state })).toEqual({ kind: 'run', to: '/eval/run-1' })
  })

  it('offers the playground only for eligible services', () => {
    expect(deriveNextStep(job, run, service)?.to).toBe('/playground?deployment=support%2Bv2')
    expect(deriveNextStep(job, run, { ...service, state: 'failed' })?.to).toBe('/deployments/service-1')
    expect(deriveNextStep(job, run, { ...service, reservedUntil: '2000-01-01T00:00:00Z' })?.to).toBe('/deployments/service-1')
  })

  it('prioritizes newer work even when an older service is live and the list is unordered', () => {
    const current = { ...job, id: 'train-2', createdAt: '2026-11-04', state: 'running' } as const
    expect(deriveNextStep(latest<typeof job | typeof current>([job, current, job]), run, service)?.to).toBe('/training/train-2')
  })
})

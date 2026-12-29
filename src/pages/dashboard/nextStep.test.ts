import { describe, it, expect } from 'vitest'
import { deriveNextStep, isReturningOrg, type DashboardCounts } from './nextStep'

const zero: DashboardCounts = {
  models: 0,
  versionedModels: 0,
  datasets: 0,
  jobs: 0,
  evalRuns: 0,
  deployments: 0,
}

describe('deriveNextStep', () => {
  it('empty org starts with a dataset', () => {
    expect(deriveNextStep(zero)).toBe('dataset')
    expect(isReturningOrg(zero)).toBe(false)
  })

  it('imported model without a usable version goes to the model library', () => {
    expect(deriveNextStep({ ...zero, models: 2 })).toBe('models')
  })

  it('usable version but no dataset offers direct base deployment', () => {
    expect(deriveNextStep({ ...zero, models: 1, versionedModels: 1 })).toBe('deployBase')
  })

  it('dataset without jobs goes to training', () => {
    expect(deriveNextStep({ ...zero, datasets: 1, versionedModels: 1 })).toBe('training')
  })

  it('jobs without evals go to eval', () => {
    expect(deriveNextStep({ ...zero, datasets: 1, jobs: 1 })).toBe('eval')
  })

  it('evals without deployments go live', () => {
    expect(deriveNextStep({ ...zero, jobs: 1, evalRuns: 1 })).toBe('deployTuned')
  })

  it('live deployments go to the playground', () => {
    expect(deriveNextStep({ ...zero, evalRuns: 1, deployments: 1 })).toBe('playground')
  })

  it('earlier steps never mask a later-stage org', () => {
    expect(deriveNextStep({ ...zero, datasets: 3, jobs: 2, evalRuns: 1, deployments: 4 })).toBe(
      'playground',
    )
    expect(isReturningOrg({ ...zero, datasets: 1 })).toBe(true)
  })
})

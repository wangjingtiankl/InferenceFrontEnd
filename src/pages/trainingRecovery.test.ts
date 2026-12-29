import { describe, expect, it } from 'vitest'
import { classifyTrainingFailure } from './trainingRecovery'

describe('classifyTrainingFailure', () => {
  it('treats out-of-memory as configuration work', () => {
    expect(classifyTrainingFailure('torch.cuda.OutOfMemoryError: CUDA out of memory')).toBe('config')
  })

  it('treats quota and balance failures as configuration work', () => {
    expect(classifyTrainingFailure('training-lifecycle.QUOTA_EXCEEDED')).toBe('config')
    expect(classifyTrainingFailure('insufficient balance')).toBe('config')
  })

  it('treats capacity shortage as wait-and-retry', () => {
    expect(classifyTrainingFailure('no available resource in pool')).toBe('wait')
  })

  it('treats timeouts as retryable', () => {
    expect(classifyTrainingFailure('upstream request timeout')).toBe('retry')
  })

  it('falls back to generic for unknown or missing errors', () => {
    expect(classifyTrainingFailure('something odd happened')).toBe('generic')
    expect(classifyTrainingFailure(null)).toBe('generic')
    expect(classifyTrainingFailure(undefined)).toBe('generic')
  })
})

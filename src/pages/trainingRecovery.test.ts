import { describe, expect, it } from 'vitest'
import { classifyTrainingFailure } from './trainingRecovery'

describe('classifyTrainingFailure', () => {
  it('separates out-of-memory from quota failures', () => {
    expect(classifyTrainingFailure('torch.cuda.OutOfMemoryError: CUDA out of memory')).toBe('oom')
  })

  it('treats quota and balance failures as their own kind', () => {
    expect(classifyTrainingFailure('training-lifecycle.QUOTA_EXCEEDED')).toBe('quota')
    expect(classifyTrainingFailure('insufficient balance')).toBe('quota')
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

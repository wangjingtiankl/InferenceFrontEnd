import { describe, expect, it, vi } from 'vitest'
import { findTrainableBase, type VersionLike } from './baseReadiness'

const eligible = [{ lifecycleState: 'available', detectionResult: { parameterCount: 7 } }]
const pendingOnly = [{ lifecycleState: 'pending', detectionResult: { parameterCount: 7 } }]
const oversize = [{ lifecycleState: 'available', detectionResult: { parameterCount: 80 } }]
const noDetection = [{ lifecycleState: 'available', detectionResult: null }]

describe('findTrainableBase', () => {
  it('finds eligibility at the sixth model and stops there', async () => {
    const fetchVersions = vi.fn(async (modelId: string) => (modelId === 'm6' ? eligible : pendingOnly))
    const result = await findTrainableBase(['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7'], fetchVersions)
    expect(result).toBe(true)
    expect(fetchVersions).toHaveBeenCalledTimes(6)
    expect(fetchVersions).toHaveBeenLastCalledWith('m6')
  })

  it('returns false when no model has an available trainable version', async () => {
    const byModel: Record<string, VersionLike[]> = {
      m1: pendingOnly,
      m2: oversize,
      m3: noDetection,
      m4: [],
    }
    const fetchVersions = vi.fn(async (modelId: string) => byModel[modelId] ?? [])
    const result = await findTrainableBase(['m1', 'm2', 'm3', 'm4'], fetchVersions)
    expect(result).toBe(false)
    expect(fetchVersions).toHaveBeenCalledTimes(4)
  })

  it('propagates load failure instead of reporting none', async () => {
    const fetchVersions = vi.fn(async (modelId: string) => {
      if (modelId === 'm2') throw new Error('versions unavailable')
      return pendingOnly
    })
    await expect(findTrainableBase(['m1', 'm2', 'm3'], fetchVersions)).rejects.toThrow('versions unavailable')
    expect(fetchVersions).toHaveBeenCalledTimes(2)
  })

  it('returns false without fetching when there are no versioned models', async () => {
    const fetchVersions = vi.fn(async () => eligible)
    await expect(findTrainableBase([], fetchVersions)).resolves.toBe(false)
    expect(fetchVersions).not.toHaveBeenCalled()
  })

  it('stops at the first eligible model', async () => {
    const fetchVersions = vi.fn(async () => eligible)
    await expect(findTrainableBase(['m1', 'm2'], fetchVersions)).resolves.toBe(true)
    expect(fetchVersions).toHaveBeenCalledTimes(1)
  })
})

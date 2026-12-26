import { describe, expect, it } from 'vitest'
import { resolveVersionDisplay, versionSuffix } from './modelDisplay'
import type { Model, ModelVersion } from '@/types/api'

function model(overrides: Partial<Model> = {}): Model {
  return {
    id: 'mdl-1',
    orgId: 'org-1',
    name: 'Llama Demo',
    defaultVersionId: 'ver-default',
    lifecycleState: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  } as Model
}

function version(overrides: Partial<ModelVersion> = {}): ModelVersion {
  return {
    id: 'ver-2',
    orgId: 'org-1',
    modelId: 'mdl-1',
    versionNumber: 2,
    tag: 'sft-v1',
    lifecycleState: 'available',
    visibility: 'private',
    manifestUri: 'mock://ver-2',
    detectionResult: null,
    lineageType: 'fine_tune',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  } as ModelVersion
}

describe('versionSuffix', () => {
  it('renders version number and tag', () => {
    expect(versionSuffix({ versionNumber: 3, tag: 'rc1' })).toBe(' · #3 · rc1')
    expect(versionSuffix({ versionNumber: 3, tag: null })).toBe(' · #3')
    expect(versionSuffix({ versionNumber: 3, tag: undefined })).toBe(' · #3')
    expect(versionSuffix(null)).toBe('')
  })
})

describe('resolveVersionDisplay', () => {
  it('resolves a default version to the model name without a versions lookup', () => {
    expect(resolveVersionDisplay([model()], new Map(), 'ver-default')).toBe('Llama Demo')
  })

  it('adds the version suffix when the version row is known', () => {
    const versions = new Map([['mdl-1', [version({ id: 'ver-default', versionNumber: 1, tag: null })]]])
    expect(resolveVersionDisplay([model()], versions, 'ver-default')).toBe('Llama Demo · #1')
  })

  it('resolves a non-default version through the cached versions map', () => {
    const versions = new Map([['mdl-1', [version()]]])
    expect(resolveVersionDisplay([model()], versions, 'ver-2')).toBe('Llama Demo · #2 · sft-v1')
  })

  it('falls back to the model id when the model row is missing but the version is known', () => {
    const versions = new Map([['mdl-gone', [version({ modelId: 'mdl-gone' })]]])
    expect(resolveVersionDisplay([], versions, 'ver-2')).toBe('mdl-gone · #2 · sft-v1')
  })

  it('returns null for unknown or blank version ids so callers fall back to the short id', () => {
    expect(resolveVersionDisplay([model()], new Map(), 'ver-unknown')).toBeNull()
    expect(resolveVersionDisplay([model()], new Map(), '')).toBeNull()
    expect(resolveVersionDisplay([model()], new Map(), null)).toBeNull()
    expect(resolveVersionDisplay([model()], new Map(), undefined)).toBeNull()
  })
})

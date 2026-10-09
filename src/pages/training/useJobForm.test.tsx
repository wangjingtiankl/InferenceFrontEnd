// useJobForm — ADR-0045 training-scope narrowing: the method picker offers
// LoRA/QLoRA only (lora default), and base-version options admit only
// `available` versions whose detection states a parameterCount ≤14 (wire unit
// is BILLIONS — a 15B base hides, a hub-imported detected base selects).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, makeQueryClient, seedOrg, resetOrg, flush } from '@/test/testkit'
import { useJobForm } from './useJobForm'
import { METHOD_ORDER, isTrainableBase } from './constants'
import type * as ModelsResource from '@/lib/resources/models'
import type { ModelVersion } from '@/types/api'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}))

vi.mock('@/lib/resources/datasets', () => ({
  datasetsKeys: { list: (orgId: string | null) => ['datasets', orgId, 'list'] as const },
  fetchDatasets: vi.fn(async () => ({ datasets: [], total: 0 })),
}))
vi.mock('@/lib/resources/gpu', () => ({
  gpuKeys: { catalog: (orgId: string | null) => ['gpu', orgId, 'catalog'] as const },
  fetchGpuCatalogEntries: vi.fn(async () => []),
}))

const versions: ModelVersion[] = [
  {
    id: 'v_ok', orgId: 'org-1', modelId: 'm1', versionNumber: 1, lifecycleState: 'available',
    visibility: 'private', manifestUri: 'm/1', lineageType: 'upload', source: 'hub', hubRef: 'Qwen/Qwen3-0.6B@master',
    detectionResult: { family: 'qwen', parameterCount: 0.6, confidence: 'high' },
    createdAt: '', updatedAt: '',
  },
  {
    // 15B — one over the ADR-0045 ceiling (wire unit billions)
    id: 'v_big', orgId: 'org-1', modelId: 'm1', versionNumber: 2, lifecycleState: 'available',
    visibility: 'private', manifestUri: 'm/2', lineageType: 'upload',
    detectionResult: { family: 'llama', parameterCount: 15, confidence: 'high' },
    createdAt: '', updatedAt: '',
  },
  {
    // available but never detected — hidden, never guessed
    id: 'v_nodetect', orgId: 'org-1', modelId: 'm1', versionNumber: 3, lifecycleState: 'available',
    visibility: 'private', manifestUri: 'm/3', lineageType: 'upload', detectionResult: null,
    createdAt: '', updatedAt: '',
  },
  {
    // exactly at the 14B boundary — admitted
    id: 'v_boundary', orgId: 'org-1', modelId: 'm1', versionNumber: 4, lifecycleState: 'available',
    visibility: 'private', manifestUri: 'm/4', lineageType: 'upload',
    detectionResult: { family: 'qwen', parameterCount: 14, confidence: 'medium' },
    createdAt: '', updatedAt: '',
  },
  {
    // detected and in-scope but still validating — not a base until available
    id: 'v_validating', orgId: 'org-1', modelId: 'm1', versionNumber: 5, lifecycleState: 'validating',
    visibility: 'private', manifestUri: 'm/5', lineageType: 'upload',
    detectionResult: { family: 'qwen', parameterCount: 7, confidence: 'high' },
    createdAt: '', updatedAt: '',
  },
]

vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof ModelsResource>()
  return { ...actual, fetchModels: vi.fn(async () => ({ models: [{ id: 'm1', name: 'hub-model' }], total: 1 })), fetchModelVersions: vi.fn(async () => versions) }
})

function setup() {
  const qc = makeQueryClient()
  return renderHook(
    () => useJobForm(),
    (node: ReactElement) => (
      <QueryClientProvider client={qc}>
        <MemoryRouter>{node}</MemoryRouter>
      </QueryClientProvider>
    ),
  )
}

describe('useJobForm ADR-0045 narrowing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    resetOrg()
    seedOrg()
  })

  it('picker data is lora/qlora only and lora is the default method', () => {
    const { result } = setup()
    expect(METHOD_ORDER).toEqual(['lora', 'qlora'])
    expect(result.current.method).toBe('lora')
  })

  it('base options admit only available + detected ≤14B; the raw available count stays visible', async () => {
    const { result } = setup()
    act(() => {
      result.current.setBaseModelId('m1')
    })
    await flush()

    expect(result.current.availableVersionCount).toBe(4)
    expect(result.current.versionOptions.map((v) => v.id)).toEqual(['v_ok', 'v_boundary'])
    // the hub-imported, detected base is selectable
    expect(result.current.versionOptions[0]?.source).toBe('hub')
  })

  it('isTrainableBase hides missing/absent detection rather than guessing', () => {
    expect(isTrainableBase(null)).toBe(false)
    expect(isTrainableBase(undefined)).toBe(false)
    expect(isTrainableBase({})).toBe(false)
    expect(isTrainableBase({ parameterCount: 0 })).toBe(false)
    expect(isTrainableBase({ parameterCount: 14 })).toBe(true)
  })
})

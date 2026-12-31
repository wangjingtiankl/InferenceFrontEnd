import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, makeQueryClient, seedOrg, resetOrg, flush, flushTask } from '@/test/testkit'
import { useJobForm } from './useJobForm'
import { METHOD_ORDER, isLargeTrainableBase, isTrainableBase, quantizationConflict } from './constants'
import type * as ModelsResource from '@/lib/resources/models'
import { fetchTrainingEstimate } from '@/lib/resources/billing'
import { fetchTrainingQuote } from '@/lib/resources/training'
import type { ModelVersion } from '@/types/api'
import { useOrg } from '@/stores/org'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}))

vi.mock('@/lib/resources/datasets', () => ({
  datasetsKeys: { list: (orgId: string | null) => ['datasets', orgId, 'list'] as const },
  fetchDatasets: vi.fn(async () => ({ datasets: [{ id: 'd1', name: 'dataset-1', rowCount: 1200 }], total: 1 })),
}))

const mocks = vi.hoisted(() => ({ estimate: vi.fn(), quote: vi.fn() }))
vi.mock('@/lib/resources/billing', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return { ...actual, fetchTrainingEstimate: mocks.estimate }
})
vi.mock('@/lib/resources/training', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return { ...actual, fetchTrainingQuote: mocks.quote }
})
const versions: ModelVersion[] = [
  {
    id: 'v_ok', orgId: 'org-1', modelId: 'm1', versionNumber: 1, lifecycleState: 'available',
    visibility: 'private', manifestUri: 'm/1', lineageType: 'upload', source: 'hub', hubRef: 'Qwen/Qwen3-0.6B@master',
    detectionResult: { family: 'qwen', parameterCount: 0.6, confidence: 'high' }, quantization: null,
    createdAt: '', updatedAt: '',
  },
  {
    id: 'v_big', orgId: 'org-1', modelId: 'm1', versionNumber: 2, lifecycleState: 'available',
    visibility: 'private', manifestUri: 'm/2', lineageType: 'upload',
    detectionResult: { family: 'llama', parameterCount: 40.5, confidence: 'high' }, quantization: null,
    createdAt: '', updatedAt: '',
  },
  {
    id: 'v_nodetect', orgId: 'org-1', modelId: 'm1', versionNumber: 3, lifecycleState: 'available',
    visibility: 'private', manifestUri: 'm/3', lineageType: 'upload', detectionResult: null, quantization: null,
    createdAt: '', updatedAt: '',
  },
  {
    id: 'v_boundary', orgId: 'org-1', modelId: 'm1', versionNumber: 4, lifecycleState: 'available',
    visibility: 'private', manifestUri: 'm/4', lineageType: 'upload',
    detectionResult: { family: 'qwen', parameterCount: 40, confidence: 'medium' }, quantization: null,
    createdAt: '', updatedAt: '',
  },
  {
    id: 'v_validating', orgId: 'org-1', modelId: 'm1', versionNumber: 5, lifecycleState: 'validating',
    visibility: 'private', manifestUri: 'm/5', lineageType: 'upload',
    detectionResult: { family: 'qwen', parameterCount: 7, confidence: 'high' }, quantization: null,
    createdAt: '', updatedAt: '',
  },
]

vi.mock('@/lib/resources/projects', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return { ...actual, fetchProjects: vi.fn(async () => [{ id: 'prj_ok', name: 'Acme', status: 'active' }]) }
})

vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof ModelsResource>()
  return { ...actual, fetchModels: vi.fn(async () => ({ models: [{ id: 'm1', name: 'hub-model' }], total: 1 })), fetchModelVersions: vi.fn(async () => versions) }
})

function setup(entries: string[] = ['/']) {
  const qc = makeQueryClient()
  return renderHook(
    () => useJobForm(),
    (node: ReactElement) => (
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={entries}>{node}</MemoryRouter>
      </QueryClientProvider>
    ),
  )
}

describe('useJobForm ADR-0557 narrowing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    resetOrg()
    seedOrg()
  })

  it('preselects a valid ?projectId= and drops one outside the active org', async () => {
    const valid = setup(['/?projectId=prj_ok'])
    await flush()
    expect(valid.result.current.projectId).toBe('prj_ok')
    valid.unmount()

    const invalid = setup(['/?projectId=prj_nope'])
    await vi.waitFor(() => {
      expect(invalid.result.current.projectId).toBe('')
    })
  })

  it('accepts a linked training version only when it is available and trainable', async () => {
    const valid = setup(['/?modelId=m1&versionId=v_ok'])
    await vi.waitFor(() => expect(valid.result.current.baseVersionId).toBe('v_ok'))
    valid.unmount()
    const invalid = setup(['/?modelId=m1&versionId=v_validating&datasetId=d1'])
    await vi.waitFor(() => expect(invalid.result.current.versionsQ.isSuccess).toBe(true))
    expect(invalid.result.current.baseVersionId).toBe('')
    expect(invalid.result.current.quoteInput).toBeNull()
    invalid.unmount()
  })

  it('org switch clears the project and org-scoped selections', async () => {
    const { result } = setup(['/?projectId=prj_ok&datasetId=d1&modelId=m1'])
    await flush()
    expect(result.current.projectId).toBe('prj_ok')
    expect(result.current.datasetId).toBe('d1')
    expect(result.current.baseModelId).toBe('m1')

    act(() => {
      useOrg.getState().switchOrg('org-2')
    })
    await flush()
    expect(result.current.projectId).toBe('')
    expect(result.current.datasetId).toBe('')
    expect(result.current.baseModelId).toBe('')
  })

  it('picker data is lora/qlora only and lora is the default method', () => {
    const { result } = setup()
    expect(METHOD_ORDER).toEqual(['lora', 'qlora'])
    expect(result.current.method).toBe('lora')
  })

  it('base options admit only available + detected ≤40B; the raw available count stays visible', async () => {
    const { result } = setup()
    act(() => {
      result.current.setBaseModelId('m1')
    })
    await flush()

    expect(result.current.availableVersionCount).toBe(4)
    expect(result.current.versionOptions.map((v) => v.id)).toEqual(['v_ok', 'v_boundary'])
    expect(result.current.versionOptions[0]?.source).toBe('hub')
  })

  it('isTrainableBase hides missing/absent detection rather than guessing', () => {
    expect(isTrainableBase(null)).toBe(false)
    expect(isTrainableBase(undefined)).toBe(false)
    expect(isTrainableBase({})).toBe(false)
    expect(isTrainableBase({ parameterCount: 0 })).toBe(false)
    expect(isTrainableBase({ parameterCount: 40 })).toBe(true)
    expect(isTrainableBase({ parameterCount: 40.5 })).toBe(false)
    expect(isTrainableBase({ parameterCount: Number.NaN })).toBe(false)
    expect(isTrainableBase({ parameterCount: Number.POSITIVE_INFINITY })).toBe(false)
  })

  it('quantizationConflict flags fp8+qlora and prequantized formats only when the field is present', () => {
    expect(quantizationConflict({ quantization: 'fp8' }, 'qlora')).toBe('fp8-qlora')
    expect(quantizationConflict({ quantization: 'FP8' }, 'lora')).toBeNull()
    expect(quantizationConflict({ quantization: 'awq' }, 'lora')).toBe('prequantized')
    expect(quantizationConflict({ quantization: 'GGUF' }, 'qlora')).toBe('prequantized')
    expect(quantizationConflict({ quantization: 'gptq' }, 'lora')).toBe('prequantized')
    expect(quantizationConflict({ quantization: 'int4' }, 'lora')).toBe('prequantized')
    expect(quantizationConflict({ quantization: 'int8' }, 'qlora')).toBe('prequantized')
    expect(quantizationConflict({ detectionResult: { quantization: 'int4' } }, 'lora')).toBe('prequantized')
    expect(quantizationConflict({ quantization: 'fp8_e4m3' }, 'qlora')).toBe('fp8-qlora')
    expect(quantizationConflict({ quantization: 'fp8_e4m3' }, 'lora')).toBeNull()
    expect(quantizationConflict({ quantization: 'gptq-int4' }, 'lora')).toBe('prequantized')
    expect(quantizationConflict({ quantization: 'Q4_K_M' }, 'lora')).toBe('prequantized')
    expect(quantizationConflict({ quantization: 'q4_k_m' }, 'qlora')).toBe('prequantized')
    expect(quantizationConflict({ quantization: 'Q5_K_S' }, 'lora')).toBe('prequantized')
    expect(quantizationConflict({ quantization: 'Q6_K' }, 'lora')).toBe('prequantized')
    expect(quantizationConflict({ quantization: 'Q8_0' }, 'lora')).toBe('prequantized')
    expect(quantizationConflict({ quantization: 'IQ4_XS' }, 'lora')).toBe('prequantized')
    expect(quantizationConflict({ modelFormat: 'gguf' }, 'lora')).toBe('prequantized')
    expect(quantizationConflict({ detectionResult: { modelFormat: 'GGUF' } }, 'qlora')).toBe('prequantized')
    expect(quantizationConflict({ kind: 'gguf' }, 'lora')).toBe('prequantized')
    expect(quantizationConflict({ quantization: '', detectionResult: { quantization: 'int4' } }, 'lora')).toBe('prequantized')
    expect(quantizationConflict({ quantization: 4, detectionResult: { quantization: 'awq' } }, 'lora')).toBe('prequantized')
    expect(quantizationConflict({ quantization: 'bf16' }, 'qlora')).toBeNull()
    for (const plain of ['bf16', 'fp16', 'f16', 'f32', 'fp32', '']) {
      expect(quantizationConflict({ quantization: plain }, 'lora')).toBeNull()
      expect(quantizationConflict({ quantization: plain }, 'qlora')).toBeNull()
    }
    expect(quantizationConflict({ modelFormat: 'safetensors', quantization: 'bf16' }, 'qlora')).toBeNull()
    expect(quantizationConflict({}, 'qlora')).toBeNull()
    expect(quantizationConflict(undefined, 'qlora')).toBeNull()
    expect(quantizationConflict(null, 'lora')).toBeNull()
  })

  it('quantizationConflict fail-closes >16B bases to strict FP8 + lora on the real ModelVersion wire', () => {
    expect(isLargeTrainableBase({ detectionResult: { parameterCount: 27 } })).toBe(true)
    expect(isLargeTrainableBase({ detectionResult: { parameterCount: 16 } })).toBe(false)
    expect(isLargeTrainableBase({ detectionResult: { parameterCount: 40.5 } })).toBe(false)
    expect(isLargeTrainableBase({ quantization: 'bf16' })).toBe(false)
    const large = (quantization: string | null) => ({ quantization, detectionResult: { parameterCount: 27 } })
    for (const bits of ['bf16', 'fp16', 'f16', 'f32', 'fp32', 'BF16']) {
      expect(quantizationConflict(large(bits), 'lora')).toBe('large-16bit')
      expect(quantizationConflict(large(bits), 'qlora')).toBe('large-16bit')
    }
    expect(quantizationConflict(large(null), 'lora')).toBe('large-16bit')
    expect(quantizationConflict(large(null), 'qlora')).toBe('large-16bit')
    expect(quantizationConflict(large('unknown'), 'lora')).toBe('large-16bit')
    expect(quantizationConflict(large('unknown'), 'qlora')).toBe('large-16bit')
    expect(quantizationConflict(large('unquantized'), 'lora')).toBe('large-16bit')
    expect(quantizationConflict({ detectionResult: { parameterCount: 40 } }, 'lora')).toBe('large-16bit')
    expect(quantizationConflict(large('fp8'), 'lora')).toBeNull()
    expect(quantizationConflict(large('fp8'), 'qlora')).toBe('fp8-qlora')
    expect(quantizationConflict(large('fp8_e4m3'), 'lora')).toBeNull()
    expect(quantizationConflict(large('modelopt_fp8'), 'lora')).toBeNull()
    expect(quantizationConflict(large('fp8_gguf'), 'lora')).toBe('prequantized')
    expect(quantizationConflict(large('gptq_fp8'), 'lora')).toBe('prequantized')
    expect(quantizationConflict(large('xfp8x'), 'lora')).toBe('large-16bit')
    expect(quantizationConflict(large('xfp8x'), 'qlora')).toBe('large-16bit')
    expect(quantizationConflict({ detectionResult: { parameterCount: 27, quantization: 'bf16' } }, 'lora')).toBe('large-16bit')
    expect(quantizationConflict({ quantization: 'unknown', detectionResult: { parameterCount: 27, quantization: 'fp8' } }, 'lora')).toBeNull()
    expect(quantizationConflict({ quantization: 'none', detectionResult: { parameterCount: 27, quantization: 'fp8' } }, 'qlora')).toBe('fp8-qlora')
    expect(quantizationConflict({ quantization: null, detectionResult: { parameterCount: 27, quantization: 'bf16' } }, 'lora')).toBe('large-16bit')
    for (const pc of [16, 14, 0.6]) {
      for (const method of ['lora', 'qlora']) {
        expect(quantizationConflict({ quantization: 'bf16', detectionResult: { parameterCount: pc } }, method)).toBeNull()
        expect(quantizationConflict({ quantization: null, detectionResult: { parameterCount: pc } }, method)).toBeNull()
      }
    }
    expect(quantizationConflict({ quantization: 'fp8', detectionResult: { parameterCount: 16 } }, 'qlora')).toBe('fp8-qlora')
    expect(quantizationConflict({ quantization: 'bf16', detectionResult: { parameterCount: 40.5 } }, 'lora')).toBeNull()
    expect(quantizationConflict({ quantization: 'bf16' }, 'lora')).toBeNull()
    expect(quantizationConflict({ quantization: 'bf16' }, 'qlora')).toBeNull()
    expect(quantizationConflict({ quantization: null }, 'qlora')).toBeNull()
  })

  it('prices the selected job shape without sending machine facts', async () => {
    mocks.estimate.mockResolvedValue({ priceCents: 12345, confidence: 'heuristic', priceProvenance: 'heuristic' })
    mocks.quote.mockResolvedValue({ priceCents: 12345, chargedOn: 'job_completion', paramRange: '0.6B', parameterCountB: 0.6, datasetTokens: 1843200, tokensMethod: 'heuristic', epochs: 3, expectedWallSeconds: 3600, priceProvenance: 'quote', expectedWallProvenance: 'heuristic' })
    const hook = setup()
    const { result } = hook
    act(() => {
      result.current.setBaseModelId('m1')
      result.current.setBaseVersionId('v_ok')
      result.current.setDatasetId('d1')
    })
    await flush()
    await flushTask()

    expect(fetchTrainingEstimate).toHaveBeenCalledWith('org-1', {
      modelSizeB: 0.6,
      datasetRows: 1200,
      method: 'lora',
      epochs: 3,
      quantization: null,
    })
    expect(result.current.estimateQ.data?.priceCents).toBe(12345)
    expect(fetchTrainingQuote).toHaveBeenCalledWith('org-1', { baseModelId: 'm1', baseVersionId: 'v_ok', datasetId: 'd1', method: 'lora' })
    expect(result.current.quoteQ.data?.priceCents).toBe(12345)
    const payload = vi.mocked(fetchTrainingEstimate).mock.calls.at(-1)?.[1] as Record<string, unknown>
    expect(payload).not.toHaveProperty('gpuType')
    expect(payload).not.toHaveProperty('gpuCount')
    hook.unmount()
  })

  it('does not price a blocked >16B job shape', async () => {
    const { result } = setup()
    act(() => {
      result.current.setBaseModelId('m1')
      result.current.setBaseVersionId('v_boundary')
      result.current.setDatasetId('d1')
    })
    await flush()
    await flushTask()

    expect(fetchTrainingEstimate).not.toHaveBeenCalled()
    expect(result.current.estimateQ.data).toBeUndefined()
    expect(fetchTrainingQuote).not.toHaveBeenCalled()
    expect(result.current.quoteQ.data).toBeUndefined()
  })

  it('does not price an incomplete job shape', async () => {
    const { result } = setup()
    act(() => {
      result.current.setBaseModelId('m1')
      result.current.setDatasetId('d1')
    })
    await flush()
    await flushTask()

    expect(fetchTrainingEstimate).not.toHaveBeenCalled()
    expect(result.current.estimateQ.data).toBeUndefined()
    expect(fetchTrainingQuote).not.toHaveBeenCalled()
    expect(result.current.quoteQ.data).toBeUndefined()
  })
})

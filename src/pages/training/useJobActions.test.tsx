// useJobActions — submit/cancel/resume mutations behind one interface.
// Asserts the error contract the form views depend on: err/errCode set on
// failure, OOM suffix only on ApiError resume failures, quota/base-not-staged
// classifiers, and gpuCount coercion.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { ApiError } from '@/lib/api'
import { trainingKeys, createTrainingJob, resumeTrainingJob } from '@/lib/resources/training'
import { renderHook, makeQueryClient, withQueryClient, seedOrg, resetOrg } from '../testkit'
import { useJobActions } from './useJobActions'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}))

const mocks = vi.hoisted(() => ({ toast: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: mocks.toast }) }))

vi.mock('@/lib/resources/training', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/training')>()
  return {
    ...actual,
    createTrainingJob: vi.fn(),
    cancelTrainingJob: vi.fn(),
    resumeTrainingJob: vi.fn(),
  }
})

const INPUT = { baseModelId: 'm1', baseVersionId: 'v1', datasetId: 'd1', method: 'sft' as const, gpuType: 'A100-80G', gpuCount: 2 }

type JobActionsInput = Parameters<typeof useJobActions>[0]

function setup(input: Partial<JobActionsInput> = {}) {
  const merged: JobActionsInput = { ...INPUT, ...input }
  const qc = makeQueryClient()
  const inv = vi.spyOn(qc, 'invalidateQueries')
  const hook = renderHook(() => useJobActions(merged), withQueryClient(qc))
  return { qc, inv, ...hook }
}

describe('useJobActions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetOrg()
    seedOrg()
  })

  it('submit coerces gpuCount and invalidates the training domain on success', async () => {
    vi.mocked(createTrainingJob).mockResolvedValue({ id: 'j1' } as never)
    const { result, inv } = setup({ ...INPUT, gpuCount: '' })

    await act(async () => {
      await result.current.submit.mutateAsync()
    })

    expect(createTrainingJob).toHaveBeenCalledWith('org-1', expect.objectContaining({ gpuCount: 1 }))
    expect(inv).toHaveBeenCalledWith({ queryKey: trainingKeys.all('org-1') })
    expect(result.current.err).toBeNull()
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'success', title: 'training.toast.submittedTitle' }))
  })

  it('submit clamps gpuCount above the 32 ceiling', async () => {
    vi.mocked(createTrainingJob).mockResolvedValue({ id: 'j1' } as never)
    const { result } = setup({ ...INPUT, gpuCount: 999 })

    await act(async () => {
      await result.current.submit.mutateAsync()
    })

    expect(createTrainingJob).toHaveBeenCalledWith('org-1', expect.objectContaining({ gpuCount: 32 }))
  })

  it('submit ApiError surfaces code:message and trips the quota classifier', async () => {
    vi.mocked(createTrainingJob).mockRejectedValue(new ApiError({ code: 'QUOTA_EXCEEDED', message: 'over cap', status: 403 }))
    const { result } = setup()

    await act(async () => {
      await result.current.submit.mutateAsync().catch(() => {})
    })

    expect(result.current.err).toBe('QUOTA_EXCEEDED: over cap')
    expect(result.current.errCode).toBe('QUOTA_EXCEEDED')
    expect(result.current.isQuotaError).toBe(true)
    expect(result.current.isBaseNotStaged).toBe(false)
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'error', title: 'training.toast.submitFailed' }))
  })

  it('resume ApiError appends the OOM hint and trips the base-not-staged classifier', async () => {
    vi.mocked(resumeTrainingJob).mockRejectedValue(new ApiError({ code: 'training-lifecycle.BASE_VERSION_NOT_STAGED', message: 'pin first', status: 409 }))
    const { result } = setup()

    await act(async () => {
      await result.current.resume.mutateAsync('j1').catch(() => {})
    })

    expect(result.current.err).toBe('training-lifecycle.BASE_VERSION_NOT_STAGED: pin first — training.toast.oomDesc')
    expect(result.current.errCode).toBe('training-lifecycle.BASE_VERSION_NOT_STAGED')
    expect(result.current.isBaseNotStaged).toBe(true)
  })

  it('resume non-ApiError gets the generic message without the OOM suffix', async () => {
    vi.mocked(resumeTrainingJob).mockRejectedValue(new Error('network down'))
    const { result } = setup()

    await act(async () => {
      await result.current.resume.mutateAsync('j1').catch(() => {})
    })

    expect(result.current.err).toBe('network down')
    expect(result.current.errCode).toBeNull()
  })
})

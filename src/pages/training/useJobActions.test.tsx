import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { ApiError } from '@/lib/api'
import type * as TrainingResource from '@/lib/resources/training'
import { trainingKeys, createTrainingJob, cancelTrainingJob, resumeTrainingJob } from '@/lib/resources/training'
import { renderHook, makeQueryClient, withQueryClient, seedOrg, resetOrg } from '@/test/testkit'
import { useJobActions, type JobSubmitPayload } from './useJobActions'

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  copy: {
    'trainingDetail.oomNonRecoverable': 'OOM copy (QUOTA_EXCEEDED-shaped wording)',
    'trainingDetail.resumeLimitReached': 'resume-limit copy',
    'trainingDetail.noCheckpoint': 'no-checkpoint copy',
    'trainingDetail.staleState': 'stale-state copy',
  } as Record<string, string>,
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => mocks.copy[k] ?? k }),
}))

vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: mocks.toast }) }))

vi.mock('@/lib/resources/training', async (importOriginal) => {
  const actual = await importOriginal<typeof TrainingResource>()
  return {
    ...actual,
    createTrainingJob: vi.fn(),
    cancelTrainingJob: vi.fn(),
    resumeTrainingJob: vi.fn(),
  }
})

const PAYLOAD: JobSubmitPayload = { baseModelId: 'm1', baseVersionId: 'v1', datasetId: 'd1', method: 'lora' }

function setup() {
  const qc = makeQueryClient()
  const inv = vi.spyOn(qc, 'invalidateQueries')
  const hook = renderHook(() => useJobActions(), withQueryClient(qc))
  return { qc, inv, ...hook }
}

describe('useJobActions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetOrg()
    seedOrg()
  })

  it('submit sends the job and no card, and invalidates the training domain on success', async () => {
    vi.mocked(createTrainingJob).mockResolvedValue({ id: 'j1' } as never)
    const { result, inv } = setup()

    await act(async () => {
      await result.current.submit.mutateAsync(PAYLOAD)
    })

    const sent = vi.mocked(createTrainingJob).mock.calls[0]?.[1] as Record<string, unknown>
    expect(sent).toMatchObject({ baseModelId: 'm1', baseVersionId: 'v1', datasetId: 'd1', method: 'lora' })
    expect(sent).not.toHaveProperty('gpuType')
    expect(sent).not.toHaveProperty('gpuCount')
    expect(inv).toHaveBeenCalledWith({ queryKey: trainingKeys.all('org-1') })
    expect(result.current.submitErr).toBeNull()
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'success', title: 'training.toast.submittedTitle' }))
  })

  it('submit ApiError surfaces code:message and trips the quota classifier', async () => {
    vi.mocked(createTrainingJob).mockRejectedValue(new ApiError({ code: 'QUOTA_EXCEEDED', message: 'over cap', status: 403 }))
    const { result } = setup()

    await act(async () => {
      await result.current.submit.mutateAsync(PAYLOAD).catch(() => {})
    })

    expect(result.current.submitErr).toBe('QUOTA_EXCEEDED: over cap')
    expect(result.current.submitIsQuotaError).toBe(true)
    expect(result.current.submitIsUpstreamUnreachable).toBe(false)
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'error', title: 'training.toast.submitFailed' }))
  })

  it('submit quota wording in the raw message trips the classifier with no code', async () => {
    vi.mocked(createTrainingJob).mockRejectedValue(new Error('NO_CAPACITY for this gpuType'))
    const { result } = setup()

    await act(async () => {
      await result.current.submit.mutateAsync(PAYLOAD).catch(() => {})
    })

    expect(result.current.submitErr).toBe('NO_CAPACITY for this gpuType')
    expect(result.current.submitIsQuotaError).toBe(true)
    expect(result.current.submitIsUpstreamUnreachable).toBe(false)
  })

  it('an unrelated cancel leaves a failed submission and its hint in place', async () => {
    vi.mocked(createTrainingJob).mockRejectedValue(new ApiError({ code: 'QUOTA_EXCEEDED', message: 'over cap', status: 403 }))
    vi.mocked(cancelTrainingJob).mockResolvedValue(undefined)
    const { result } = setup()

    await act(async () => {
      await result.current.submit.mutateAsync(PAYLOAD).catch(() => {})
    })

    await act(async () => {
      await result.current.cancel.mutateAsync('j2')
    })

    expect(cancelTrainingJob).toHaveBeenCalledWith('org-1', 'j2')
    expect(result.current.submitErr).toBe('QUOTA_EXCEEDED: over cap')
    expect(result.current.submitIsQuotaError).toBe(true)
    expect(result.current.submitIsUpstreamUnreachable).toBe(false)
    expect(result.current.err).toBeNull()
  })

  it('resume renders a dead hub base as its own answer, with no OOM wording', async () => {
    vi.mocked(resumeTrainingJob).mockRejectedValue(new ApiError({ code: 'training-lifecycle.UPSTREAM_MODEL_UNREACHABLE', message: 'link dead', status: 422 }))
    const { result } = setup()

    await act(async () => {
      await result.current.resume.mutateAsync('j1').catch(() => {})
    })

    expect(resumeTrainingJob).toHaveBeenCalledWith('org-1', 'j1')
    expect(result.current.err).toBe('training-lifecycle.UPSTREAM_MODEL_UNREACHABLE: link dead')
    expect(result.current.isUpstreamUnreachable).toBe(true)
    expect(result.current.isQuotaError).toBe(false)
  })

  it('resume OOM verdict (409 NON_RECOVERABLE_FAILURE) renders the non-recoverable copy', async () => {
    vi.mocked(resumeTrainingJob).mockRejectedValue(
      new ApiError({ code: 'training-lifecycle.NON_RECOVERABLE_FAILURE', message: 'CUDA out of memory', status: 409 }),
    )
    const { result } = setup()

    await act(async () => {
      await result.current.resume.mutateAsync('j1').catch(() => {})
    })

    expect(result.current.err).toBe(mocks.copy['trainingDetail.oomNonRecoverable'])
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ variant: 'error', title: 'training.toast.resumeFailed', description: mocks.copy['trainingDetail.oomNonRecoverable'] }),
    )
  })

  it('resume past the published budget (409 RESUME_LIMIT_EXCEEDED) renders the limit copy', async () => {
    vi.mocked(resumeTrainingJob).mockRejectedValue(
      new ApiError({ code: 'training-lifecycle.RESUME_LIMIT_EXCEEDED', message: '3 resumes spent', status: 409 }),
    )
    const { result } = setup()

    await act(async () => {
      await result.current.resume.mutateAsync('j1').catch(() => {})
    })

    expect(result.current.err).toBe(mocks.copy['trainingDetail.resumeLimitReached'])
    expect(result.current.err).not.toBe(mocks.copy['trainingDetail.oomNonRecoverable'])
  })

  it('resume with nothing saved (404 CHECKPOINT_NOT_FOUND) renders the checkpoint copy', async () => {
    vi.mocked(resumeTrainingJob).mockRejectedValue(
      new ApiError({ code: 'training-lifecycle.CHECKPOINT_NOT_FOUND', message: 'no checkpoint', status: 404 }),
    )
    const { result } = setup()

    await act(async () => {
      await result.current.resume.mutateAsync('j1').catch(() => {})
    })

    expect(result.current.err).toBe(mocks.copy['trainingDetail.noCheckpoint'])
  })

  it('resume on a job that moved (409 INVALID_STATE_TRANSITION) renders the stale-state copy', async () => {
    vi.mocked(resumeTrainingJob).mockRejectedValue(
      new ApiError({ code: 'training-lifecycle.INVALID_STATE_TRANSITION', message: 'state is running', status: 409 }),
    )
    const { result } = setup()

    await act(async () => {
      await result.current.resume.mutateAsync('j1').catch(() => {})
    })

    expect(result.current.err).toBe(mocks.copy['trainingDetail.staleState'])
  })

  it('resume non-ApiError gets the generic message without the OOM suffix', async () => {
    vi.mocked(resumeTrainingJob).mockRejectedValue(new Error('network down'))
    const { result } = setup()

    await act(async () => {
      await result.current.resume.mutateAsync('j1').catch(() => {})
    })

    expect(result.current.err).toBe('network down')
  })

  describe('detail-page call shape (TrainingDetail)', () => {
    it('cancel failure surfaces code:message and the cancel toast', async () => {
      vi.mocked(cancelTrainingJob).mockRejectedValue(new ApiError({ code: 'training-lifecycle.CANCEL_REJECTED', message: 'already terminal', status: 409 }))
      const { result } = setup()

      await act(async () => {
        await result.current.cancel.mutateAsync('j1').catch(() => {})
      })

      expect(cancelTrainingJob).toHaveBeenCalledWith('org-1', 'j1')
      expect(result.current.err).toBe('training-lifecycle.CANCEL_REJECTED: already terminal')
      expect(result.current.isQuotaError).toBe(false)
      expect(result.current.isUpstreamUnreachable).toBe(false)
      expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'error', title: 'training.toast.cancelFailed', description: 'training-lifecycle.CANCEL_REJECTED: already terminal' }))
    })

    it('resume quota failure trips the quota classifier and says nothing about resources', async () => {
      vi.mocked(resumeTrainingJob).mockRejectedValue(new ApiError({ code: 'QUOTA_EXCEEDED', message: 'over cap', status: 403 }))
      const { result } = setup()

      await act(async () => {
        await result.current.resume.mutateAsync('j2').catch(() => {})
      })

      expect(result.current.err).toBe('QUOTA_EXCEEDED: over cap')
      expect(result.current.err).not.toContain(mocks.copy['trainingDetail.oomNonRecoverable'])
      expect(result.current.isQuotaError).toBe(true)
      expect(result.current.isUpstreamUnreachable).toBe(false)
      expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'error', title: 'training.toast.resumeFailed', description: 'QUOTA_EXCEEDED: over cap' }))
    })

    it('a later action success clears the failure state', async () => {
      vi.mocked(resumeTrainingJob).mockRejectedValue(new Error('network down'))
      vi.mocked(cancelTrainingJob).mockResolvedValue(undefined)
      const { result, inv } = setup()

      await act(async () => {
        await result.current.resume.mutateAsync('j1').catch(() => {})
      })
      expect(result.current.err).toBe('network down')

      await act(async () => {
        await result.current.cancel.mutateAsync('j2')
      })

      expect(result.current.err).toBeNull()
        expect(result.current.isQuotaError).toBe(false)
      expect(result.current.isUpstreamUnreachable).toBe(false)
      expect(inv).toHaveBeenCalledWith({ queryKey: trainingKeys.all('org-1') })
    })
  })
})

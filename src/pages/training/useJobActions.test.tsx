// useJobActions — submit/cancel/resume mutations behind one interface.
// Asserts the error contract the form and detail views depend on: submit takes
// the form values as its mutate payload while cancel/resume take just the job
// id (the detail-page call shape), failures scoped per surface (submit* for
// the form, err/errCode for the job actions) and set/cleared only by their own
// surface's actions, OOM suffix only on ApiError resume failures, and
// quota/base-not-staged classifiers reading raw error code/message — never the
// rendered display string.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { ApiError } from '@/lib/api'
import type * as TrainingResource from '@/lib/resources/training'
import { trainingKeys, createTrainingJob, cancelTrainingJob, resumeTrainingJob } from '@/lib/resources/training'
import { renderHook, makeQueryClient, withQueryClient, seedOrg, resetOrg } from '@/test/testkit'
import { useJobActions, type JobSubmitPayload } from './useJobActions'

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  // Rendered OOM hint is deliberately QUOTA-laden: the classifiers must read
  // the raw error fields, so a display-string match would false-positive here.
  oomDesc: 'QUOTA_EXCEEDED (translated hint)',
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => (k === 'training.toast.oomDesc' ? mocks.oomDesc : k) }),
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

const PAYLOAD: JobSubmitPayload = { baseModelId: 'm1', baseVersionId: 'v1', datasetId: 'd1', method: 'lora', gpuType: 'A100-80G', gpuCount: 2 }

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

  it('submit takes form values as arguments, coerces gpuCount and invalidates the training domain on success', async () => {
    vi.mocked(createTrainingJob).mockResolvedValue({ id: 'j1' } as never)
    const { result, inv } = setup()

    await act(async () => {
      await result.current.submit.mutateAsync({ ...PAYLOAD, gpuCount: '' })
    })

    expect(createTrainingJob).toHaveBeenCalledWith('org-1', expect.objectContaining({ gpuCount: 1 }))
    expect(inv).toHaveBeenCalledWith({ queryKey: trainingKeys.all('org-1') })
    expect(result.current.submitErr).toBeNull()
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'success', title: 'training.toast.submittedTitle' }))
  })

  it('submit clamps gpuCount above the 32 ceiling', async () => {
    vi.mocked(createTrainingJob).mockResolvedValue({ id: 'j1' } as never)
    const { result } = setup()

    await act(async () => {
      await result.current.submit.mutateAsync({ ...PAYLOAD, gpuCount: 999 })
    })

    expect(createTrainingJob).toHaveBeenCalledWith('org-1', expect.objectContaining({ gpuCount: 32 }))
  })

  it('submit ApiError surfaces code:message and trips the quota classifier', async () => {
    vi.mocked(createTrainingJob).mockRejectedValue(new ApiError({ code: 'QUOTA_EXCEEDED', message: 'over cap', status: 403 }))
    const { result } = setup()

    await act(async () => {
      await result.current.submit.mutateAsync(PAYLOAD).catch(() => {})
    })

    expect(result.current.submitErr).toBe('QUOTA_EXCEEDED: over cap')
    expect(result.current.submitErrCode).toBe('QUOTA_EXCEEDED')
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
    expect(result.current.submitErrCode).toBeNull()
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

    // Review round 1: cancelling another job must not wipe the open form's
    // submission error and recovery hint — only a successful submit retry may.
    expect(cancelTrainingJob).toHaveBeenCalledWith('org-1', 'j2')
    expect(result.current.submitErr).toBe('QUOTA_EXCEEDED: over cap')
    expect(result.current.submitErrCode).toBe('QUOTA_EXCEEDED')
    expect(result.current.submitIsQuotaError).toBe(true)
    expect(result.current.submitIsUpstreamUnreachable).toBe(false)
    expect(result.current.err).toBeNull()
  })

  it('resume ApiError appends the OOM hint and classifies a dead hub base from raw fields', async () => {
    vi.mocked(resumeTrainingJob).mockRejectedValue(new ApiError({ code: 'training-lifecycle.UPSTREAM_MODEL_UNREACHABLE', message: 'link dead', status: 422 }))
    const { result } = setup()

    await act(async () => {
      await result.current.resume.mutateAsync('j1').catch(() => {})
    })

    expect(resumeTrainingJob).toHaveBeenCalledWith('org-1', 'j1')
    expect(result.current.err).toBe(`training-lifecycle.UPSTREAM_MODEL_UNREACHABLE: link dead — ${mocks.oomDesc}`)
    expect(result.current.errCode).toBe('training-lifecycle.UPSTREAM_MODEL_UNREACHABLE')
    expect(result.current.isUpstreamUnreachable).toBe(true)
    // The rendered display carries the QUOTA-laden sentinel — classification
    // must ignore it and stay on the raw code/message fields.
    expect(result.current.isQuotaError).toBe(false)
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

  describe('detail-page call shape (TrainingDetail)', () => {
    it('cancel failure surfaces code:message and the cancel toast', async () => {
      vi.mocked(cancelTrainingJob).mockRejectedValue(new ApiError({ code: 'training-lifecycle.CANCEL_REJECTED', message: 'already terminal', status: 409 }))
      const { result } = setup()

      await act(async () => {
        await result.current.cancel.mutateAsync('j1').catch(() => {})
      })

      expect(cancelTrainingJob).toHaveBeenCalledWith('org-1', 'j1')
      expect(result.current.err).toBe('training-lifecycle.CANCEL_REJECTED: already terminal')
      expect(result.current.errCode).toBe('training-lifecycle.CANCEL_REJECTED')
      expect(result.current.isQuotaError).toBe(false)
      expect(result.current.isUpstreamUnreachable).toBe(false)
      expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'error', title: 'training.toast.cancelFailed', description: 'training-lifecycle.CANCEL_REJECTED: already terminal' }))
    })

    it('resume quota failure shows the OOM hint and trips the quota classifier', async () => {
      vi.mocked(resumeTrainingJob).mockRejectedValue(new ApiError({ code: 'QUOTA_EXCEEDED', message: 'over cap', status: 403 }))
      const { result } = setup()

      await act(async () => {
        await result.current.resume.mutateAsync('j2').catch(() => {})
      })

      expect(result.current.err).toBe(`QUOTA_EXCEEDED: over cap — ${mocks.oomDesc}`)
      expect(result.current.isQuotaError).toBe(true)
      expect(result.current.isUpstreamUnreachable).toBe(false)
      expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'error', title: 'training.toast.resumeFailed', description: `QUOTA_EXCEEDED: over cap — ${mocks.oomDesc}` }))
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
      expect(result.current.errCode).toBeNull()
      expect(result.current.isQuotaError).toBe(false)
      expect(result.current.isUpstreamUnreachable).toBe(false)
      expect(inv).toHaveBeenCalledWith({ queryKey: trainingKeys.all('org-1') })
    })
  })
})

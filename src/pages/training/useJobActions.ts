// useJobActions — submit/cancel/resume mutations behind one interface.
// Actions take only what they need: submit receives the create-job form values
// as its mutate payload (form state stays in useJobForm/JobForm), cancel and
// resume take the job id — so the detail page drives the same mutations as the
// list. Error contract the views depend on: failures are scoped per surface —
// submit failures surface as the submit* fields (the open form), cancel/resume
// failures as err/errCode (the job-action surface), each set and cleared only
// by its own surface's actions; OOM suffix only on ApiError resume failures,
// and quota/base-not-staged hint classifiers.
import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { ApiError, formatApiError } from '@/lib/api'
import { useOrgMutation } from '@/lib/queries'
import { trainingKeys, createTrainingJob, cancelTrainingJob, resumeTrainingJob } from '@/lib/resources/training'
import { useToast } from '@/components/ui/toast'
import { useTranslation } from 'react-i18next'
import type { TrainingJob } from '@/types/api'
import { clampGpuCount } from './constants'

/** Create-job form values — submit's mutate payload. */
export type JobSubmitPayload = {
  baseModelId: string
  baseVersionId: string
  datasetId: string
  method: TrainingJob['method']
  gpuType: string
  gpuCount: number | ''
}

// Action failure — the formatted display string the hint UI renders, plus the
// raw error kept for errCode and hint classification. One slot per surface:
// submission (the form) and job actions (cancel/resume). Scoped writes — an
// unrelated action can neither wipe nor replace the other surface's error and
// recovery hint (review round 1: cancellation hid a failed submission).
type JobFailure = { display: string; raw: unknown }

// Raw error fields as the ApiError shape carries them — read before any
// formatting/translation touches them. Non-object rejections contribute none.
function rawErrorFields(e: unknown): { code: string; message: string } {
  const f = e as { code?: unknown; message?: unknown } | null | undefined
  return {
    code: f && typeof f.code === 'string' ? f.code : '',
    message: f && typeof f.message === 'string' ? f.message : '',
  }
}

const QUOTA_ERROR = /QUOTA|NO_CAPACITY/
const BASE_NOT_STAGED = /BASE_VERSION_NOT_STAGED/

// One surface's failure → the fields its hint UI renders. Hint classifiers
// match on the raw error's code/message fields only — the display string is
// translated and (for resume) carries the OOM suffix, so rendered text must
// never drive classification.
function useFailureHints(failure: JobFailure | null) {
  const err = failure?.display ?? null
  const errCode = failure?.raw instanceof ApiError ? failure.raw.code : null
  const isQuotaError = useMemo(() => {
    const { code, message } = rawErrorFields(failure?.raw)
    return QUOTA_ERROR.test(code) || QUOTA_ERROR.test(message)
  }, [failure])
  // Hub-sourced base versions must be pinned to storage before training — the
  // backend's documented 409 swaps the generic error for the pin-first hint.
  const isBaseNotStaged = useMemo(() => {
    const { code, message } = rawErrorFields(failure?.raw)
    return BASE_NOT_STAGED.test(code) || BASE_NOT_STAGED.test(message)
  }, [failure])
  return { err, errCode, isQuotaError, isBaseNotStaged }
}

export function useJobActions() {
  const { t } = useTranslation()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [submitFailure, setSubmitFailure] = useState<JobFailure | null>(null)
  const [jobFailure, setJobFailure] = useState<JobFailure | null>(null)
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null)

  const submit = useOrgMutation<JobSubmitPayload, TrainingJob>(
    (orgId, { baseModelId, baseVersionId, datasetId, method, gpuType, gpuCount }) =>
      createTrainingJob(orgId, {
        baseModelId,
        baseVersionId,
        datasetId,
        method,
        gpuType,
        gpuCount: gpuCount === '' ? 1 : clampGpuCount(gpuCount),
      }),
    {
      onSuccess: (_job, { method, gpuType, gpuCount }) => {
        setSubmitFailure(null)
        // Domain prefix: covers every filtered-jobs variant plus Dashboard's
        // copy, the detail key and Observability's recent list.
        void qc.invalidateQueries({ queryKey: trainingKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('training.toast.submittedTitle'), description: t('training.toast.submittedDesc', { method, gpuType, gpuCount: gpuCount === '' ? 1 : gpuCount }) })
      },
      onError: (e) => {
        const msg = formatApiError(e, t('training.toast.submitFailed'))
        setSubmitFailure({ display: msg, raw: e })
        toast({ variant: 'error', title: t('training.toast.submitFailed'), description: msg })
      },
    },
  )

  const cancel = useOrgMutation(
    (orgId, jobId: string) => cancelTrainingJob(orgId, jobId),
    {
      onSuccess: () => {
        setJobFailure(null)
        void qc.invalidateQueries({ queryKey: trainingKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('training.toast.cancelledTitle'), description: t('training.toast.cancelledDesc') })
      },
      onError: (e) => {
        const msg = formatApiError(e, t('training.toast.cancelFailed'))
        setJobFailure({ display: msg, raw: e })
        toast({ variant: 'error', title: t('training.toast.cancelFailed'), description: msg })
      },
    },
  )

  const resume = useOrgMutation(
    (orgId, jobId: string) => resumeTrainingJob(orgId, jobId),
    {
      onSuccess: () => {
        setJobFailure(null)
        void qc.invalidateQueries({ queryKey: trainingKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('training.toast.resumedTitle') })
      },
      onError: (e) => {
        // ApiError messages get the OOM hint appended — formatApiError keeps the
        // base shape, the suffix stays local to this site.
        const msg = e instanceof ApiError
          ? `${formatApiError(e)} — ${t('training.toast.oomDesc')}`
          : formatApiError(e, t('training.toast.resumeFailed'))
        setJobFailure({ display: msg, raw: e })
        toast({ variant: 'error', title: t('training.toast.resumeFailed'), description: msg })
      },
    },
  )

  // Cancel/resume share the job-action surface — TrainingDetail renders one
  // hint panel from these top-level fields and a later job-action success
  // clears the stale error there. The form reads the submit* fields instead.
  const jobHints = useFailureHints(jobFailure)
  const submitHints = useFailureHints(submitFailure)

  return {
    submit,
    cancel,
    resume,
    ...jobHints,
    submitErr: submitHints.err,
    submitErrCode: submitHints.errCode,
    submitIsQuotaError: submitHints.isQuotaError,
    submitIsBaseNotStaged: submitHints.isBaseNotStaged,
    confirmCancelId,
    setConfirmCancelId,
  }
}

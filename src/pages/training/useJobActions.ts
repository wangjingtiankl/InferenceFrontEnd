import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { ApiError, formatApiError } from '@/lib/api'
import { explainError, isUpstreamUnreachableCode } from '@/lib/error-taxonomy'
import { useOrgMutation } from '@/lib/queries'
import { trainingKeys, createTrainingJob, cancelTrainingJob, resumeTrainingJob } from '@/lib/resources/training'
import { useToast } from '@/components/ui/toast'
import { useTranslation } from 'react-i18next'
import type { TrainingJob } from '@/types/api'

export type JobSubmitPayload = {
  baseModelId: string
  baseVersionId: string
  datasetId: string
  method: TrainingJob['method']
  projectId?: string
}

type JobFailure = { display: string; raw: unknown }

function useFailureHints(failure: JobFailure | null) {
  const err = failure?.display ?? null
  const errCode = failure?.raw instanceof ApiError ? failure.raw.code : null
  const hint = useMemo(() => (failure ? explainError(failure.raw) : null), [failure])
  return {
    err,
    isQuotaError: hint?.kind === 'quota',
    isUpstreamUnreachable: typeof errCode === 'string' && isUpstreamUnreachableCode(errCode),
  }
}

export function useJobActions() {
  const { t } = useTranslation()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [submitFailure, setSubmitFailure] = useState<JobFailure | null>(null)
  const [jobFailure, setJobFailure] = useState<JobFailure | null>(null)
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null)
  const [confirmResumeId, setConfirmResumeId] = useState<string | null>(null)

  const submit = useOrgMutation<JobSubmitPayload, TrainingJob>(
    (orgId, { baseModelId, baseVersionId, datasetId, method, projectId }) =>
      createTrainingJob(orgId, {
        baseModelId,
        baseVersionId,
        datasetId,
        method,
        ...(projectId ? { projectId } : {}),
      }),
    {
      onSuccess: (_job, { method }) => {
        setSubmitFailure(null)
        void qc.invalidateQueries({ queryKey: trainingKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('training.toast.submittedTitle'), description: t('training.toast.submittedDesc', { method }) })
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
        const msg = explainError(e, {
          scope: 'training',
          fallback: formatApiError(e, t('training.toast.resumeFailed')),
          t,
        }).message
        setJobFailure({ display: msg, raw: e })
        toast({ variant: 'error', title: t('training.toast.resumeFailed'), description: msg })
      },
    },
  )

  const jobHints = useFailureHints(jobFailure)
  const submitHints = useFailureHints(submitFailure)

  return {
    submit,
    cancel,
    resume,
    err: jobHints.err,
    isQuotaError: jobHints.isQuotaError,
    isUpstreamUnreachable: jobHints.isUpstreamUnreachable,
    submitErr: submitHints.err,
    submitIsQuotaError: submitHints.isQuotaError,
    submitIsUpstreamUnreachable: submitHints.isUpstreamUnreachable,
    confirmCancelId,
    setConfirmCancelId,
    confirmResumeId,
    setConfirmResumeId,
  }
}

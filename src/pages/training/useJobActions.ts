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

export function useJobActions(input: {
  baseModelId: string
  baseVersionId: string
  datasetId: string
  method: TrainingJob['method']
  gpuType: string
  gpuCount: number | ''
}) {
  const { t } = useTranslation()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [err, setErr] = useState<string | null>(null)
  const [errCode, setErrCode] = useState<string | null>(null)
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null)
  const { baseModelId, baseVersionId, datasetId, method, gpuType, gpuCount } = input

  const submit = useOrgMutation(
    (orgId) => {
      const coercedGpuCount = gpuCount === '' ? 1 : clampGpuCount(gpuCount)
      return createTrainingJob(orgId, { baseModelId, baseVersionId, datasetId, method, gpuType, gpuCount: coercedGpuCount })
    },
    {
      onSuccess: () => {
        setErr(null)
        setErrCode(null)
        // Domain prefix: covers every filtered-jobs variant plus Dashboard's
        // copy, the detail key and Observability's recent list.
        void qc.invalidateQueries({ queryKey: trainingKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('training.toast.submittedTitle'), description: t('training.toast.submittedDesc', { method, gpuType, gpuCount: gpuCount === '' ? 1 : gpuCount }) })
      },
      onError: (e) => {
        const msg = formatApiError(e, t('training.toast.submitFailed'))
        let code: string | null = null
        if (e instanceof ApiError) code = e.code
        setErr(msg)
        setErrCode(code)
        toast({ variant: 'error', title: t('training.toast.submitFailed'), description: msg })
      },
    },
  )

  const cancel = useOrgMutation(
    (orgId, id: string) => cancelTrainingJob(orgId, id),
    {
      onSuccess: () => {
        void qc.invalidateQueries({ queryKey: trainingKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('training.toast.cancelledTitle'), description: t('training.toast.cancelledDesc') })
      },
      onError: (e) => {
        const msg = formatApiError(e, t('training.toast.cancelFailed'))
        setErr(msg)
        toast({ variant: 'error', title: t('training.toast.cancelFailed'), description: msg })
      },
    },
  )

  const resume = useOrgMutation(
    (orgId, id: string) => resumeTrainingJob(orgId, id),
    {
      onSuccess: () => {
        void qc.invalidateQueries({ queryKey: trainingKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('training.toast.resumedTitle') })
      },
      onError: (e) => {
        // ApiError messages get the OOM hint appended — formatApiError keeps the
        // base shape, the suffix stays local to this site.
        const isApi = e instanceof ApiError
        const msg = isApi
          ? `${formatApiError(e)} — ${t('training.toast.oomDesc')}`
          : formatApiError(e, t('training.toast.resumeFailed'))
        let code: string | null = null
        if (isApi) code = e.code
        setErr(msg)
        setErrCode(code)
        toast({ variant: 'error', title: t('training.toast.resumeFailed'), description: msg })
      },
    },
  )

  const isQuotaError = useMemo(() => {
    if (errCode && (errCode === 'QUOTA_EXCEEDED' || errCode === 'NO_CAPACITY' || errCode.includes('QUOTA') || errCode.includes('NO_CAPACITY')))
      return true
    if (err && (err.includes('QUOTA_EXCEEDED') || err.includes('NO_CAPACITY') || err.includes('QUOTA') || err.includes('NO_CAPACITY'))) return true
    return false
  }, [err, errCode])

  // Hub-sourced base versions must be pinned to storage before training — the
  // backend's documented 409 swaps the generic error for the pin-first hint.
  const isBaseNotStaged = useMemo(() => {
    if (errCode === 'training-lifecycle.BASE_VERSION_NOT_STAGED') return true
    if (err && err.includes('BASE_VERSION_NOT_STAGED')) return true
    return false
  }, [err, errCode])

  return { submit, cancel, resume, err, errCode, isQuotaError, isBaseNotStaged, confirmCancelId, setConfirmCancelId }
}

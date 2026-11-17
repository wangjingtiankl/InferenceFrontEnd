// useJobActions — submit/cancel/resume mutations behind one interface.
// Actions take only what they need: submit receives the create-job form values
// as its mutate payload (form state stays in useJobForm/JobForm), cancel and
// resume take the job id — so the detail page drives the same mutations as the
// list. Error contract the views depend on: failures are scoped per surface —
// submit failures surface as the submit* fields (the open form), cancel/resume
// failures as the err/hint fields (the job-action surface), each set and cleared only
// by its own surface's actions; resume failures render the wire VERDICT through
// the error taxonomy (no blanket OOM suffix), and quota/dead-hub-base hint
// classifiers (gh #198 retires pin-first).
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

/** Create-job form values — submit's mutate payload. */
export type JobSubmitPayload = {
  baseModelId: string
  baseVersionId: string
  datasetId: string
  method: TrainingJob['method']
  /** gh #199 — client-project attribution; undefined/'' means unattributed. */
  projectId?: string
}

// Action failure — the formatted display string the hint UI renders, plus the
// raw error kept for hint classification. One slot per surface:
// submission (the form) and job actions (cancel/resume). Scoped writes — an
// unrelated action can neither wipe nor replace the other surface's error and
// recovery hint (review round 1: cancellation hid a failed submission).
type JobFailure = { display: string; raw: unknown }

// One surface's failure → the fields its hint UI renders. Hint classification
// is the error taxonomy's (src/lib/error-taxonomy.ts) — exact/prefix on the raw
// error's `code` only; the display string is translated and (for resume) carries
// the OOM suffix, so rendered text must never drive classification.
function useFailureHints(failure: JobFailure | null) {
  const err = failure?.display ?? null
  const errCode = failure?.raw instanceof ApiError ? failure.raw.code : null
  const hint = useMemo(() => (failure ? explainError(failure.raw) : null), [failure])
  // An unstaged hub base whose upstream repo is dead is refused at submit with
  // `training-lifecycle.UPSTREAM_MODEL_UNREACHABLE` (gh #198) — the hint keys on
  // the wire code's leaf (namespace-agnostic matcher), pointing at re-import.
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

  const submit = useOrgMutation<JobSubmitPayload, TrainingJob>(
    // ADR-0052 §the training face: the body names the JOB — the machine is
    // the platform's (the card is derived server-side, never sent).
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
        // Domain prefix: covers every filtered-jobs variant plus Dashboard's
        // copy, the detail key and Observability's recent list.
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
        // The wire answers the attempt with a VERDICT, and the verdicts are
        // different facts with different remedies (409 NON_RECOVERABLE_FAILURE
        // = OOM, 409 RESUME_LIMIT_EXCEEDED = the published budget is spent,
        // 404 CHECKPOINT_NOT_FOUND = nothing saved, 429 = the concurrency
        // ceiling). The taxonomy names each; unmapped codes keep formatApiError's
        // rendering. The old blanket "not enough resources" suffix on every
        // ApiError asserted an OOM the wire never claimed (ADR-0076).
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

  // Cancel/resume share the job-action surface — TrainingDetail renders one
  // hint panel from these top-level fields and a later job-action success
  // clears the stale error there. The form reads the submit* fields instead.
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
  }
}

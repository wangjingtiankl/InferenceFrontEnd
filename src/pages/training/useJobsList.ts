import { useMemo } from 'react'
import { useOrgQuery } from '@/lib/queries'
import { trainingKeys, fetchTrainingJobs } from '@/lib/resources/training'
import { isTrainingActive, TRAINING_ACTIVE_STATES, TRAINING_TERMINAL_STATES, type TrainingState } from '@/lib/states'
import { TRAINING_POLL_MS } from '@/lib/constants'
import { useStateCountProbes } from '@/components/useStateCountProbes'
import type { TrainingJob } from '@/types/api'

const NO_JOBS: TrainingJob[] = []

const JOB_STATES: readonly TrainingState[] = [...TRAINING_ACTIVE_STATES, ...TRAINING_TERMINAL_STATES]

export function useJobsList(filterState: string) {
  const list = useOrgQuery(
    trainingKeys.jobsFiltered(filterState),
    (orgId) => fetchTrainingJobs(orgId, filterState ? { state: filterState } : undefined),
    {
      pollWhile: (data) =>
        (data?.jobs ?? []).some((j) => isTrainingActive(String((j as unknown as Record<string, unknown>).state ?? '') as TrainingState)),
      pollMs: TRAINING_POLL_MS,
    },
  )

  const jobs = list.data?.jobs ?? NO_JOBS
  const count = list.data?.total ?? jobs.length

  const { stateCounts, isPolling } = useStateCountProbes({
    states: JOB_STATES,
    pollableStates: TRAINING_ACTIVE_STATES,
    rows: jobs,
    rowPollable: (j) => isTrainingActive(j.state),
    listIsError: list.isError,
    stateTotalKey: trainingKeys.stateTotal,
    fetchStateTotal: (orgId, s) => fetchTrainingJobs(orgId, { state: s, limit: 1 }),
    pollMs: TRAINING_POLL_MS,
  })

  const activeCount = useMemo(() => {
    let n = 0
    for (const s of TRAINING_ACTIVE_STATES) n += stateCounts[s] ?? 0
    return n
  }, [stateCounts])
  const terminalCount = useMemo(() => {
    let n = 0
    for (const s of TRAINING_TERMINAL_STATES) n += stateCounts[s] ?? 0
    return n
  }, [stateCounts])

  return { list, jobs, count, stateCounts, activeCount, terminalCount, isPolling }
}

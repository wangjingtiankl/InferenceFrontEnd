import { useMemo } from 'react'
import { useOrgQuery } from '@/lib/queries'
import { trainingKeys, fetchTrainingJobs } from '@/lib/resources/training'
import { isTrainingActive, TRAINING_ACTIVE_STATES, TRAINING_TERMINAL_STATES, type TrainingState } from '@/lib/states'
import { TRAINING_POLL_MS } from '@/lib/constants'
import type { TrainingJob } from '@/types/api'

export function useJobsList(filterState: string) {
  // Filtered list: the state element nests under the 'jobs' leaf, so the
  // trainingKeys.jobs/all prefixes cover every filter variant.
  const list = useOrgQuery(
    trainingKeys.jobsFiltered(filterState),
    (orgId) => fetchTrainingJobs(orgId, filterState ? { state: filterState } : undefined),
    {
      pollWhile: (data) =>
        (data ?? []).some((j) => isTrainingActive(String((j as unknown as Record<string, unknown>).state ?? '') as TrainingState)),
      pollMs: TRAINING_POLL_MS,
    },
  )

  const jobs = (list.data as unknown as TrainingJob[] | undefined) ?? []
  const count = jobs.length

  const stateCounts = useMemo(() => {
    const m = new Map<string, number>()
    for (const j of jobs) {
      const s = String((j as unknown as Record<string, unknown>).state ?? '')
      m.set(s, (m.get(s) ?? 0) + 1)
    }
    return m
  }, [jobs])

  const activeCount = useMemo(() => {
    let n = 0
    for (const s of TRAINING_ACTIVE_STATES) n += stateCounts.get(s) ?? 0
    return n
  }, [stateCounts])
  const terminalCount = useMemo(() => {
    let n = 0
    for (const s of TRAINING_TERMINAL_STATES) n += stateCounts.get(s) ?? 0
    return n
  }, [stateCounts])

  const hasActive = jobs.some((j) => isTrainingActive(String((j as unknown as Record<string, unknown>).state ?? '') as TrainingState))
  const isPolling = hasActive && !list.isError

  return { list, jobs, count, stateCounts, activeCount, terminalCount, isPolling }
}

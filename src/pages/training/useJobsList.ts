import { useMemo } from 'react'
import { useQueries, useQueryClient, type Query } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { useOrgQuery } from '@/lib/queries'
import { trainingKeys, fetchTrainingJobs, type TrainingJobListPage } from '@/lib/resources/training'
import type { TrainingJob } from '@/types/api'

/** The empty list is a CONSTANT, not a fresh `[]` per render — an inline literal
 *  gives the array a new identity every render and defeats the `useMemo`s that
 *  depend on it (the lint flags exactly that). */
const NO_JOBS: TrainingJob[] = []
import { isTrainingActive, TRAINING_ACTIVE_STATES, TRAINING_TERMINAL_STATES, type TrainingState } from '@/lib/states'
import { TRAINING_POLL_MS } from '@/lib/constants'

// ACTIVE(7) ∪ TERMINAL(3) is the full 10-state wire union — one probe per state.
const JOB_STATES: readonly TrainingState[] = [...TRAINING_ACTIVE_STATES, ...TRAINING_TERMINAL_STATES]

export function useJobsList(filterState: string) {
  // Filtered list: the state element nests under the 'jobs' leaf, so the
  // trainingKeys.jobs/all prefixes cover every filter variant.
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
  const hasActive = jobs.some((j) => isTrainingActive(String((j as unknown as Record<string, unknown>).state ?? '') as TrainingState))
  const isPolling = hasActive && !list.isError

  // 每态计数探针 — ?state=<s>&limit=1 只取 total：状态徽/筛选计数是组织级真实数，
  // 不受当前页上限（默认 20）与当前 ?state= 筛选影响；活跃任务存在时随主列表同频轮询。
  const activeOrgId = useOrg((s) => s.activeOrgId)
  const qc = useQueryClient()
  const stateTotals = useQueries({
    queries: JOB_STATES.map((s) => ({
      queryKey: trainingKeys.stateTotal(s)(activeOrgId),
      queryFn: () => fetchTrainingJobs(activeOrgId!, { state: s, limit: 1 }),
      enabled: !!activeOrgId,
      retry: 1,
      refetchInterval: (q: Query<TrainingJobListPage>) => {
        // Poll while the page shows active jobs OR any ACTIVE-state probe still
        // reports a nonzero total — a filtered/short page can't see off-page
        // actives, so probes drive themselves. A probe that failed before
        // producing data keeps retrying at this cadence so its page-count
        // fallback stays transient instead of reading as an authoritative 0.
        if (isPolling) return TRAINING_POLL_MS
        const anyActiveOutstanding = TRAINING_ACTIVE_STATES.some(
          (a) => (qc.getQueryData<TrainingJobListPage>(trainingKeys.stateTotal(a)(activeOrgId))?.total ?? 0) > 0,
        )
        if (anyActiveOutstanding) return TRAINING_POLL_MS
        return q.state.status === 'error' && q.state.data === undefined ? TRAINING_POLL_MS : false
      },
    })),
  })

  const stateCounts = useMemo(() => {
    // 探针未落地前退回页面可见行计数 —— 首帧不再先闪一轮 0。
    const pageCounts = new Map<string, number>()
    for (const j of jobs) {
      const s = String((j as unknown as Record<string, unknown>).state ?? '')
      pageCounts.set(s, (pageCounts.get(s) ?? 0) + 1)
    }
    const m = new Map<string, number>()
    JOB_STATES.forEach((s, i) => m.set(s, stateTotals[i]?.data?.total ?? pageCounts.get(s) ?? 0))
    return m
  }, [jobs, stateTotals])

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

  return { list, jobs, count, stateCounts, activeCount, terminalCount, isPolling }
}

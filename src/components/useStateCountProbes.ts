import { useMemo } from 'react'
import { useQueries, useQueryClient, type Query } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'

type ProbeRow = { state?: unknown }

type StateTotalPage = { total: number }

export type StateCountProbesArgs<S extends string, R extends ProbeRow> = {
  states: readonly S[]
  pollableStates: readonly S[]
  rows: readonly R[]
  rowPollable: (row: R) => boolean
  listIsError: boolean
  stateTotalKey: (s: S) => (orgId: string | null) => readonly unknown[]
  fetchStateTotal: (orgId: string, s: S) => Promise<StateTotalPage>
  pollMs: number
}

export function useStateCountProbes<S extends string, R extends ProbeRow>(
  args: StateCountProbesArgs<S, R>,
): { stateCounts: Record<string, number>; isPolling: boolean } {
  const { states, pollableStates, rows, rowPollable, listIsError, stateTotalKey, fetchStateTotal, pollMs } = args

  const isPolling = rows.some(rowPollable) && !listIsError

  const activeOrgId = useOrg((s) => s.activeOrgId)
  const qc = useQueryClient()
  const stateTotals = useQueries({
    queries: states.map((s) => ({
      queryKey: stateTotalKey(s)(activeOrgId),
      queryFn: () => fetchStateTotal(activeOrgId!, s),
      enabled: !!activeOrgId,
      retry: 1,
      refetchInterval: (q: Query<StateTotalPage>) => {
        if (isPolling) return pollMs
        const anyActiveOutstanding = pollableStates.some(
          (a) => (qc.getQueryData<StateTotalPage>(stateTotalKey(a)(activeOrgId))?.total ?? 0) > 0,
        )
        if (anyActiveOutstanding) return pollMs
        return q.state.status === 'error' && q.state.data === undefined ? pollMs : false
      },
    })),
  })

  const stateCounts = useMemo(() => {
    const pageCounts: Record<string, number> = {}
    for (const row of rows) {
      const s = String(row.state ?? 'unknown')
      pageCounts[s] = (pageCounts[s] ?? 0) + 1
    }
    const m: Record<string, number> = {}
    states.forEach((s, i) => {
      m[s] = stateTotals[i]?.data?.total ?? pageCounts[s] ?? 0
    })
    return m
  }, [rows, stateTotals, states])

  return { stateCounts, isPolling }
}

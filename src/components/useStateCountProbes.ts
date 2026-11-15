// The per-state count probes — the single owner of the list-page probe block:
// one ?state=<s>&limit=1 read per wire state (only `total` is read, so every
// number is the org-wide truth, immune to the page cap and the current
// filter), the three-branch poll policy that keeps those probes alive, the
// page-row fallback for the first frame, and the isPolling gate that rides
// the main list.
//
// Two call sites share it (the deployments list and the training jobs list)
// and used to carry two verbatim copies of the whole block. The fix history
// is the proof it must be single-owned: the poll policy was born on the
// training side (0456ccd), hand-copied to the deployments page in a later
// commit (0249c04), and then the SAME patch had to land on BOTH files in ONE
// commit (d1ddd85) — the double-write tax, the same shape as the keyset walk
// absorbing three copies.
//
// The state sets come from @/lib/states (never re-declared here): `states` is
// the domain's FULL wire union (one probe per state; a state missing from it
// is never probed or counted), `pollableStates` is the subset that keeps the
// client polling (DEPLOYMENT_STATES ∩ isDeploymentPollable / TRAINING_ACTIVE_STATES).
import { useMemo } from 'react'
import { useQueries, useQueryClient, type Query } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'

/** A row the probes can count. The wire state is read defensively at runtime,
 *  so the field is typed unknown here, not a state union. */
type ProbeRow = { state?: unknown }

/** Minimal probe answer — the callers' fetchers return their full list page;
 *  only `total` is read. */
type StateTotalPage = { total: number }

export type StateCountProbesArgs<S extends string, R extends ProbeRow> = {
  /** The domain's FULL wire state union — one probe per state, and the keys
   *  the counts walk. */
  states: readonly S[]
  /** The states that keep the client polling — the self-drive probe set. */
  pollableStates: readonly S[]
  /** The page rows — the fallback source until a probe lands. */
  rows: readonly R[]
  /** Whether a row keeps the client polling (the page's own activity gate). */
  rowPollable: (row: R) => boolean
  /** The main list's error flag — a failed list never reads as LIVE. */
  listIsError: boolean
  /** The probe key factory, curried over the state (xxxKeys.stateTotal). */
  stateTotalKey: (s: S) => (orgId: string | null) => readonly unknown[]
  /** The probe fetcher — ?state=<s>&limit=1; only `total` is read. */
  fetchStateTotal: (orgId: string, s: S) => Promise<StateTotalPage>
  /** The main list's poll cadence — the probes ride it. */
  pollMs: number
}

export function useStateCountProbes<S extends string, R extends ProbeRow>(
  args: StateCountProbesArgs<S, R>,
): { stateCounts: Record<string, number>; isPolling: boolean } {
  const { states, pollableStates, rows, rowPollable, listIsError, stateTotalKey, fetchStateTotal, pollMs } = args

  // The page shows active rows → LIVE. A failed main list never reads as LIVE:
  // its rows are last-good data, not a cadence the list still stands behind
  // (the guard the training side carried first; Eval.tsx gates the same way).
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
        // Poll while the page shows active rows OR any pollable-state probe
        // still reports a nonzero total — a filtered/short page can't see
        // off-page actives, so probes drive themselves. A probe that failed
        // before producing data keeps retrying at this cadence so its
        // page-count fallback stays transient instead of reading as an
        // authoritative 0.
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
    // The probes haven't landed yet → fall back to the page's visible rows so
    // the first frame doesn't flash a round of 0s. The wire state is read
    // defensively: a row without a state lands in an 'unknown' bucket the
    // state walk below never reads — it names what happened instead of
    // silently swallowing the row into an empty key.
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

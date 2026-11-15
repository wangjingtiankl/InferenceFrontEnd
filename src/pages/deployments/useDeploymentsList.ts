import { useOrgQuery } from '@/lib/queries'
import { fetchDeployments, deploymentsKeys } from '@/lib/resources/deployments'
import { DEPLOYMENT_STATES, isDeploymentPollable } from '@/lib/states'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'
import { useStateCountProbes } from '@/components/useStateCountProbes'
import type { Deployment } from '@/types/api'

/** The empty list is a CONSTANT, not a fresh `[]` per render — an inline literal
 *  would give the array a new identity every render and defeat the probe-counts
 *  memo inside useStateCountProbes (the lint flags exactly that). */
const NO_DEPLOYMENTS: Deployment[] = []

/** The states that keep the client polling — the probe set that has to keep
 *  refreshing while any of them still reports a deployment. */
const POLLABLE_STATES = DEPLOYMENT_STATES.filter((s) => isDeploymentPollable(s))

export function useDeploymentsList() {
  const list = useOrgQuery(
    deploymentsKeys.list,
    (orgId) => fetchDeployments(orgId),
    {
      pollWhile: (data) => (data?.deployments ?? []).some((d) => isDeploymentPollable(d.state)),
      pollMs: DEPLOYMENT_POLL_MS,
    },
  )

  const deployments: Deployment[] = list.data?.deployments ?? NO_DEPLOYMENTS
  // The page-header badge reads the wire `total` — the org-wide count, not the
  // page's row count (the list serves the first N rows only). A list that
  // failed falls back to the rows on screen.
  const count = list.data?.total ?? deployments.length

  // The per-state probe block (probes + poll policy + page fallback + the
  // isPolling gate) is shared with the training jobs list —
  // src/components/useStateCountProbes.ts owns it.
  const { stateCounts, isPolling } = useStateCountProbes({
    states: DEPLOYMENT_STATES,
    pollableStates: POLLABLE_STATES,
    rows: deployments,
    rowPollable: (d) => isDeploymentPollable(d.state),
    listIsError: list.isError,
    stateTotalKey: deploymentsKeys.stateTotal,
    fetchStateTotal: (orgId, s) => fetchDeployments(orgId, { state: s, limit: 1 }),
    pollMs: DEPLOYMENT_POLL_MS,
  })

  return { list, deployments, count, isPolling, stateCounts }
}

export type DeploymentsList = ReturnType<typeof useDeploymentsList>

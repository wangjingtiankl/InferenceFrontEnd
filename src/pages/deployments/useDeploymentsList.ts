import { useOrgQuery } from '@/lib/queries'
import { fetchDeployments, deploymentsKeys } from '@/lib/resources/deployments'
import { DEPLOYMENT_STATES, isDeploymentPollable } from '@/lib/states'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'
import { useStateCountProbes } from '@/components/useStateCountProbes'
import type { Deployment } from '@/types/api'

const NO_DEPLOYMENTS: Deployment[] = []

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
  const count = list.data?.total ?? deployments.length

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

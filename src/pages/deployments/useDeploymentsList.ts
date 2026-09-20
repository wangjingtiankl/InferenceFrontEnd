import { useMemo } from 'react'
import { useOrgQuery } from '@/lib/queries'
import { fetchDeployments, deploymentsKeys } from '@/lib/resources/deployments'
import { isDeploymentPollable } from '@/lib/states'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'
import type { Deployment } from '@/types/api'

export function useDeploymentsList() {
  const list = useOrgQuery(
    deploymentsKeys.list,
    (orgId) => fetchDeployments(orgId),
    {
      pollWhile: (data) => (data ?? []).some((d) => isDeploymentPollable(d.state)),
      pollMs: DEPLOYMENT_POLL_MS,
    },
  )

  const deployments: Deployment[] = list.data ?? []
  const count = deployments.length
  const isPolling = deployments.some((d) => isDeploymentPollable(d.state))

  const stateCounts = useMemo(() => {
    const m: Record<string, number> = {}
    for (const d of deployments) {
      const s = String((d as unknown as Record<string, unknown>).state ?? 'unknown')
      m[s] = (m[s] ?? 0) + 1
    }
    return m
  }, [deployments])

  return { list, deployments, count, isPolling, stateCounts }
}

export type DeploymentsList = ReturnType<typeof useDeploymentsList>

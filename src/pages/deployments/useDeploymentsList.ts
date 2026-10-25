import { useMemo } from 'react'
import { useOrgQuery } from '@/lib/queries'
import { fetchDeployments, deploymentsKeys } from '@/lib/resources/deployments'
import { isDeploymentPollable } from '@/lib/states'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'
import type { Deployment } from '@/types/api'

/** The empty list is a CONSTANT, not a fresh `[]` per render — an inline literal
 *  would give the array a new identity every render and defeat the `useMemo`
 *  below (and the lint flags exactly that). */
const NO_DEPLOYMENTS: Deployment[] = []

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
  // Deliberately page-scoped: GET /deployments has no ?state= filter, so the
  // state pills below can only count visible rows — every number on this page
  // keeps the same scope rather than mixing page counts with the wire `total`
  // (Dashboard reads `total` where the org-wide figure is wanted).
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

import { useMemo } from 'react'
import { useQueries, useQueryClient, type Query } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { useOrgQuery } from '@/lib/queries'
import { fetchDeployments, deploymentsKeys, type DeploymentListPage } from '@/lib/resources/deployments'
import { DEPLOYMENT_STATES, isDeploymentPollable } from '@/lib/states'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'
import type { Deployment } from '@/types/api'

/** The empty list is a CONSTANT, not a fresh `[]` per render — an inline literal
 *  would give the array a new identity every render and defeat the `useMemo`
 *  below (and the lint flags exactly that). */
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
  const isPolling = deployments.some((d) => isDeploymentPollable(d.state))

  // 每态计数探针 — ?state=<s>&limit=1 只读 total：状态图上的每个数字都是组织级
  // 真实数，不受当前页上限影响（#34 的原 bug：药丸只数当前页）。探针未落地前退回
  // 页内行数，首帧不闪一轮 0。
  const activeOrgId = useOrg((s) => s.activeOrgId)
  const qc = useQueryClient()
  const stateTotals = useQueries({
    queries: DEPLOYMENT_STATES.map((s) => ({
      queryKey: deploymentsKeys.stateTotal(s)(activeOrgId),
      queryFn: () => fetchDeployments(activeOrgId!, { state: s, limit: 1 }),
      enabled: !!activeOrgId,
      retry: 1,
      refetchInterval: (q: Query<DeploymentListPage>) => {
        // 主列表在轮询 → 探针同频轮询；页外还有活跃部署时也一样（短页面看不见
        // 页外的活跃部署，探针自己驱动自己）。探针失败且从未出过数 → 同频重试：
        // 还没数出来不等于 0。
        if (isPolling) return DEPLOYMENT_POLL_MS
        const anyActiveOutstanding = POLLABLE_STATES.some(
          (a) => (qc.getQueryData<DeploymentListPage>(deploymentsKeys.stateTotal(a)(activeOrgId))?.total ?? 0) > 0,
        )
        if (anyActiveOutstanding) return DEPLOYMENT_POLL_MS
        return q.state.status === 'error' && q.state.data === undefined ? DEPLOYMENT_POLL_MS : false
      },
    })),
  })

  const stateCounts = useMemo(() => {
    // 探针未落地前退回页面可见行计数 —— 首帧不再先闪一轮 0。
    const pageCounts: Record<string, number> = {}
    for (const d of deployments) {
      const s = String((d as unknown as Record<string, unknown>).state ?? 'unknown')
      pageCounts[s] = (pageCounts[s] ?? 0) + 1
    }
    const m: Record<string, number> = {}
    DEPLOYMENT_STATES.forEach((s, i) => {
      m[s] = stateTotals[i]?.data?.total ?? pageCounts[s] ?? 0
    })
    return m
  }, [deployments, stateTotals])

  return { list, deployments, count, isPolling, stateCounts }
}

export type DeploymentsList = ReturnType<typeof useDeploymentsList>

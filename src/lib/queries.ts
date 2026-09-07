// Org-scoped query module — owns the mechanism every org-scoped call site used
// to repeat inline: appending activeOrgId to the cache key, `enabled:
// !!activeOrgId`, injecting `orgId` into apiFetch, poll-until-terminal cadence,
// and org-scoped mutations. Call sites keep writing the fetcher itself (plain
// apiFetch, same envelope peeling as before); polling predicates come from
// @/lib/states (C1), intervals from @/lib/constants.
//
// Imports only from @/stores/org + @tanstack/react-query (org already imports
// @/lib/api) — no import cycles.
import { useQuery, useMutation } from '@tanstack/react-query'
import type { QueryKey, UseQueryOptions, UseMutationOptions } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'

/**
 * Cache-key shape. Array form appends the active org last:
 * `[...queryKey, activeOrgId]` — matches today's call sites, whose keys already
 * end with the org slot. Function form is the escape hatch for the few legacy
 * keys whose org slot is NOT last (Training's filtered list, Billing's dated
 * ranges, Observability's committed params, the serverless panel's deployment
 * id): it receives the active org (null before an org exists) and must return
 * the exact final key — nothing is appended.
 */
export type OrgQueryKey = unknown[] | ((orgId: string | null) => unknown[])

export type OrgQueryOptions<T> = Omit<
  UseQueryOptions<T, Error, T, unknown[]>,
  'queryKey' | 'queryFn' | 'enabled' | 'refetchInterval'
> & {
  /** ANDed with `!!activeOrgId`. */
  enabled?: boolean
  /** Poll (at `pollMs`) while this returns true; receives undefined when no data yet. */
  pollWhile?: (data: T | undefined) => boolean
  /** Polling interval, from @/lib/constants. */
  pollMs?: number
}

/**
 * Org-scoped useQuery. Final cache key = [...queryKey, activeOrgId] (or
 * `queryKey(orgId)` verbatim for the function form). When disabled (no active
 * org, or opts.enabled false) nothing fetches; if the org is somehow missing
 * when the query runs, queryFn throws a plain Error('no active org').
 * `pollWhile` + `pollMs` replace hand-rolled refetchInterval callbacks; a bare
 * `pollMs` (no pollWhile) polls at a fixed cadence.
 */
export function useOrgQuery<T>(
  queryKey: OrgQueryKey,
  fetcher: (orgId: string) => Promise<T>,
  opts?: OrgQueryOptions<T>,
) {
  const activeOrgId = useOrg((s) => s.activeOrgId)
  const finalKey = typeof queryKey === 'function' ? queryKey(activeOrgId) : [...queryKey, activeOrgId]
  const pollWhile = opts?.pollWhile
  const pollMs = opts?.pollMs
  return useQuery<T, Error, T, unknown[]>({
    ...opts,
    queryKey: finalKey,
    queryFn: () => {
      if (!activeOrgId) throw new Error('no active org')
      return fetcher(activeOrgId)
    },
    enabled: !!activeOrgId && (opts?.enabled ?? true),
    refetchInterval: pollWhile
      ? (q) => (pollWhile(q.state.data) ? pollMs ?? false : false)
      : pollMs,
  })
}

/**
 * Org-scoped useMutation: injects the active org as the first mutationFn
 * argument (mutation body/params keep their current wire shape). If no org is
 * active the mutation throws Error('no active org') — every existing call site
 * already guards rendering on `!!activeOrgId`, so this matches today's
 * behavior. TVars defaults to void for zero-argument mutations.
 */
export function useOrgMutation<TVars = void, TData = unknown>(
  mutationFn: (orgId: string, vars: TVars) => Promise<TData>,
  opts?: Omit<UseMutationOptions<TData, Error, TVars, unknown>, 'mutationFn'>,
) {
  const activeOrgId = useOrg((s) => s.activeOrgId)
  return useMutation<TData, Error, TVars, unknown>({
    ...opts,
    mutationFn: (vars: TVars) => {
      if (!activeOrgId) throw new Error('no active org')
      return mutationFn(activeOrgId, vars)
    },
  })
}

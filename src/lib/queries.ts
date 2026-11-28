import { useQuery, useMutation } from '@tanstack/react-query'
import type { UseQueryOptions, UseMutationOptions } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'

export type OrgQueryKey<K extends readonly unknown[] = readonly unknown[]> = (
  orgId: string | null,
) => K

export type OrgQueryOptions<T, K extends readonly unknown[] = readonly unknown[]> = Omit<
  UseQueryOptions<T, Error, T, K>,
  'queryKey' | 'queryFn' | 'enabled' | 'refetchInterval'
> & {
  enabled?: boolean
  pollWhile?: (data: T | undefined) => boolean
  pollMs?: number
}

export function useOrgQuery<T, K extends readonly unknown[] = readonly unknown[]>(
  queryKey: OrgQueryKey<K>,
  fetcher: (orgId: string) => Promise<T>,
  opts?: OrgQueryOptions<T, K>,
) {
  const activeOrgId = useOrg((s) => s.activeOrgId)
  const pollWhile = opts?.pollWhile
  const pollMs = opts?.pollMs
  return useQuery<T, Error, T, K>({
    ...opts,
    queryKey: queryKey(activeOrgId),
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

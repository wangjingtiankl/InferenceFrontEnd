import { useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

export function usePoll<T>(key: unknown[], fetcher: () => Promise<T>, opts: { enabled?: boolean; interval?: number; stopWhen?: (data: T) => boolean }) {
  const { enabled = true, interval = 3000, stopWhen } = opts
  const query = useQuery({ queryKey: key, queryFn: fetcher, enabled, refetchInterval: (q) => (!q.state.data || (stopWhen && stopWhen(q.state.data as T)) ? false : interval) })
  return query
}

export function useIntervalImmediate(cb: () => void, ms: number | null) {
  const ref = useRef(cb)
  ref.current = cb
  useEffect(() => {
    if (ms == null) return
    ref.current()
    const id = setInterval(() => ref.current(), ms)
    return () => clearInterval(id)
  }, [ms])
}

export function useCountdown(targetState: boolean, ms: number) {
  const qc = useQueryClient()
  return qc
}

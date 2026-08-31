import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api'
import { Badge } from '@/components/ui/badge'

export function HealthProbe() {
  const q = useQuery({
    queryKey: ['health-probe'],
    queryFn: () => apiFetch<{ status: string }>('/ready'),
    refetchInterval: 30000,
    retry: 1,
  })
  return (
    <span className="motion-status inline-flex" role="status" aria-live="polite" aria-atomic="true">
      {q.isLoading ? (
        <Badge variant="outline">Checking…</Badge>
      ) : q.isError ? (
        <Badge variant="danger" title={q.error instanceof Error ? q.error.message : 'error'}>
          API down
        </Badge>
      ) : q.data?.status === 'ok' ? (
        <Badge variant="success" title="当前后端健康：operational">
          Operational
        </Badge>
      ) : (
        <Badge variant="warning" title={`当前后端健康：${q.data?.status ?? 'unknown'}`}>
          {q.data?.status ?? 'unknown'}
        </Badge>
      )}
    </span>
  )
}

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
  if (q.isLoading) return <Badge variant="outline">checking /ready…</Badge>
  if (q.isError)
    return (
      <Badge variant="danger" title={q.error instanceof Error ? q.error.message : 'error'}>
        API down
      </Badge>
    )
  if (q.data?.status === 'ok') return <Badge variant="success">API ok</Badge>
  return <Badge variant="warning">{q.data?.status ?? 'unknown'}</Badge>
}

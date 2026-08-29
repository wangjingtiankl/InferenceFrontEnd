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
  if (q.isLoading) return <span key="loading" className="motion-status inline-flex"><Badge variant="outline">Checking…</Badge></span>
  if (q.isError)
    return (
      <span key="error" className="motion-status inline-flex">
        <Badge variant="danger" title={q.error instanceof Error ? q.error.message : 'error'}>
          API down
        </Badge>
      </span>
    )
  if (q.data?.status === 'ok') return <span key="ok" className="motion-status inline-flex"><Badge variant="success">Operational</Badge></span>
  return <span key={String(q.data?.status ?? 'unknown')} className="motion-status inline-flex"><Badge variant="warning">{q.data?.status ?? 'unknown'}</Badge></span>
}

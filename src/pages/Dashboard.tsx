import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export function Dashboard() {
  const { activeOrgId } = useOrg()
  const ready = useQuery({ queryKey: ['ready'], queryFn: () => apiFetch<{ status: string }>('/ready'), refetchInterval: 30000 })
  const models = useQuery({
    queryKey: ['models', activeOrgId],
    queryFn: () => apiFetch<{ models: unknown[] }>('/models', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })
  const deployments = useQuery({
    queryKey: ['deployments', activeOrgId],
    queryFn: () => apiFetch<{ deployments: unknown[] }>('/deployments', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  if (!activeOrgId) {
    return (
      <Card>
        <CardHeader><CardTitle>No active org</CardTitle><CardDescription>Create or select an org from the header to begin. Frontend owns <code>activeOrgId</code> in localStorage; every org-scoped call appends <code>?orgId=</code>.</CardDescription></CardHeader>
        <CardContent className="text-sm text-zinc-600">Steps: 1) Auth → 2) Upload/model/version → 3) Sizing→Deployment→<code>ready</code> → 4) Playground SSE → 5) Training. See <code>frontend-contract.md §7</code>.</CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <Badge variant={ready.data?.status === 'ok' ? 'success' : 'warning'}>{ready.data?.status ?? ready.status}</Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardHeader><CardTitle>Models</CardTitle><CardDescription>{models.data ? `${(models.data as {models:unknown[]}).models.length} models` : '—'}</CardDescription></CardHeader>
          <CardContent><Link to="/models"><Button variant="outline" size="sm">Manage</Button></Link></CardContent></Card>
        <Card><CardHeader><CardTitle>Deployments</CardTitle><CardDescription>{deployments.data ? `${(deployments.data as {deployments:unknown[]}).deployments.length} deployments` : '—'}</CardDescription></CardHeader>
          <CardContent><Link to="/deployments"><Button variant="outline" size="sm">View</Button></Link></CardContent></Card>
        <Card><CardHeader><CardTitle>Gateway</CardTitle><CardDescription>Bearer <code>sk-…</code> for <code>POST /v1/*</code></CardDescription></CardHeader>
          <CardContent><Link to="/playground"><Button variant="outline" size="sm">Open Playground</Button></Link></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Quick start</CardTitle><CardDescription>Derived from <code>frontend-quickstart.md</code> build order.</CardDescription></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <ol className="list-decimal pl-6 space-y-1">
            <li>Upload weights: <code>POST /artifacts/blobs/init-upload → PUT → POST /artifacts/blobs/complete</code> (content-addressed <code>blobs/{'{'}sha256{'}'}</code>)</li>
            <li>Create model + version (<code>manifestUri</code>), poll <code>validating→available</code> (detection 5-level fallback)</li>
            <li><code>POST /sizing/plan</code> → <code>POST /deployments</code> → poll <code>creating→provisioning→loading→ready</code></li>
            <li><code>POST /v1/chat/completions {'{'}model: deploymentName{'}'}</code> — handle <code>503 Retry-After</code> cold-start + <code>429</code> rate-limit</li>
            <li>Datasets → <code>POST /training/jobs</code> → poll 10-state, <code>cancel/resume</code></li>
          </ol>
        </CardContent>
      </Card>
    </div>
  )
}

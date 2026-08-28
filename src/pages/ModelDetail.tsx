import { useEffect, useRef, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { sha256Hex } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import type { Model, ModelVersion, DetectionResult } from '@/types/api'

// handle both API shapes: { model } vs { data: { model } } vs bare
function unwrapModel(data: unknown): Model | undefined {
  const d = data as Record<string, unknown>
  if (!d) return undefined
  if ('model' in d) return (d as { model: Model }).model
  if ('data' in d) {
    const inner = (d as { data: unknown }).data as Record<string, unknown>
    if (inner && 'model' in inner) return (inner as { model: Model }).model
  }
  return undefined
}

function unwrapVersion(data: unknown): ModelVersion | undefined {
  const d = data as Record<string, unknown>
  if (!d) return undefined
  if ('version' in d) return (d as { version: ModelVersion }).version
  if ('data' in d) {
    const inner = (d as { data: unknown }).data as Record<string, unknown>
    if (inner && 'version' in inner) return (inner as { version: ModelVersion }).version
  }
  // bare version
  if ('id' in d && 'lifecycleState' in d) return d as unknown as ModelVersion
  return undefined
}

function unwrapVersions(data: unknown): ModelVersion[] {
  const d = data as Record<string, unknown>
  if (!d) return []
  if (Array.isArray(d)) return d as ModelVersion[]
  if ('versions' in d && Array.isArray((d as { versions: unknown }).versions)) return (d as { versions: ModelVersion[] }).versions
  if ('data' in d) {
    const inner = (d as { data: unknown }).data as Record<string, unknown>
    if (inner && Array.isArray((inner as { versions: ModelVersion[] }).versions)) return (inner as { versions: ModelVersion[] }).versions
    if (Array.isArray(inner)) return inner as ModelVersion[]
  }
  return []
}

export function ModelDetail() {
  const { modelId } = useParams<{ modelId: string }>()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()

  const [file, setFile] = useState<File | null>(null)
  const [manifestUri, setManifestUri] = useState('')
  const [tag, setTag] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [createdVersionId, setCreatedVersionId] = useState<string | null>(null)

  const modelQ = useQuery({
    queryKey: ['model', modelId, activeOrgId],
    queryFn: () => apiFetch<unknown>(`/models/${modelId}`, { orgId: activeOrgId ?? undefined }),
    enabled: !!modelId && !!activeOrgId,
  })

  // Versions list: try dedicated list endpoint, fallback to empty + created polled version merge
  const versionsListQ = useQuery({
    queryKey: ['model-versions-list', modelId, activeOrgId],
    queryFn: async () => {
      // preferred: GET /models/:id/versions list (not in openapi but some mocks expose)
      try {
        const r = await apiFetch<unknown>(`/models/${modelId}/versions`, { orgId: activeOrgId ?? undefined })
        const arr = unwrapVersions(r)
        if (arr.length) return arr
        // if endpoint returns single version shape, wrap
        const single = unwrapVersion(r)
        if (single) return [single]
      } catch {
        // fall through
      }
      // fallback: discover via deployments pinning this model
      try {
        const deps = await apiFetch<unknown>('/deployments', { orgId: activeOrgId ?? undefined })
        const d = deps as { deployments?: Array<{ versionId: string; modelId?: string }> }
        const list = Array.isArray(d.deployments) ? d.deployments : []
        const vids = [...new Set(list.filter((x) => (x as unknown as { modelId: string }).modelId === modelId).map((x) => x.versionId))]
        const out: ModelVersion[] = []
        for (const vid of vids) {
          try {
            const rv = await apiFetch<unknown>(`/models/${modelId}/versions/${vid}`, { orgId: activeOrgId ?? undefined })
            const v = unwrapVersion(rv)
            if (v) out.push(v)
          } catch {}
        }
        return out
      } catch {
        return [] as ModelVersion[]
      }
    },
    enabled: !!modelId && !!activeOrgId,
  })

  // Poll single version when validating
  const polledVersionQ = useQuery({
    queryKey: ['model-version', modelId, createdVersionId, activeOrgId],
    queryFn: () => apiFetch<unknown>(`/models/${modelId}/versions/${createdVersionId}`, { orgId: activeOrgId ?? undefined }),
    enabled: !!modelId && !!createdVersionId && !!activeOrgId,
    refetchInterval: (q) => {
      const data = q.state.data
      if (!data) return 2000
      const v = unwrapVersion(data)
      if (!v) return 2000
      if (v.lifecycleState === 'validating') return 2000
      return false
    },
  })

  const polledVersion = polledVersionQ.data ? unwrapVersion(polledVersionQ.data) : undefined
  const [validatingElapsed, setValidatingElapsed] = useState(0)
  const validatingStartRef = useRef<number | null>(null)

  useEffect(() => {
    const isValidating = polledVersion?.lifecycleState === 'validating' && !!createdVersionId
    if (isValidating) {
      if (validatingStartRef.current == null) validatingStartRef.current = Date.now()
      const id = window.setInterval(() => {
        if (validatingStartRef.current != null) setValidatingElapsed(Math.floor((Date.now() - validatingStartRef.current) / 1000))
      }, 1000)
      return () => window.clearInterval(id)
    }
    validatingStartRef.current = null
    setValidatingElapsed(0)
    return undefined
  }, [polledVersion?.lifecycleState, createdVersionId])

  // merge polled version into list for display
  const versions: ModelVersion[] = (() => {
    const base = versionsListQ.data ?? []
    if (!createdVersionId) return base
    // if polled version exists, upsert
    if (polledVersion) {
      const idx = base.findIndex((x) => x.id === polledVersion.id)
      if (idx >= 0) {
        const copy = [...base]
        copy[idx] = polledVersion
        return copy
      }
      return [polledVersion, ...base]
    }
    // optimistically show placeholder if we have id but not yet fetched
    return base
  })()

  async function handleUploadAndCreate() {
    if (!file || !modelId || !activeOrgId) return
    setBusy(true)
    setErr(null)
    setMsg(null)
    setProgress('computing sha256…')
    try {
      // 1) compute sha256Hex via WebCrypto (reuses @/lib/utils)
      const sha256 = await sha256Hex(file)
      setProgress(`sha256 ${sha256.slice(0, 12)}… size ${file.size} → init-upload`)

      // 2) POST /artifacts/blobs/init-upload {sha256,size,orgId} with orgId query via apiFetch
      // contract: sizeBytes required, pattern ^[a-f0-9]{64}$; we send both size and sizeBytes plus orgId in body and query
      const init = await apiFetch<{ uploadUrl: string; blobKey: string }>(`/artifacts/blobs/init-upload`, {
        method: 'POST',
        orgId: activeOrgId,
        body: JSON.stringify({ sha256, size: file.size, sizeBytes: file.size, orgId: activeOrgId }),
      })
      const uploadUrl = (init as { uploadUrl: string }).uploadUrl
      if (!uploadUrl) throw new Error('init-upload missing uploadUrl')
      setProgress(`PUT ${uploadUrl.slice(0, 56)}…`)

      // 3) PUT uploadUrl with file bytes (presigned S3)
      const putRes = await fetch(uploadUrl, { method: 'PUT', body: file })
      if (!putRes.ok) {
        const t = await putRes.text().catch(() => putRes.statusText)
        throw new Error(`PUT failed ${putRes.status}: ${t}`)
      }
      setProgress(`sha256 ${sha256.slice(0, 12)}… → complete`)

      // 4) POST /artifacts/blobs/complete {sha256,orgId}
      await apiFetch(`/artifacts/blobs/complete`, {
        method: 'POST',
        orgId: activeOrgId,
        body: JSON.stringify({ sha256, orgId: activeOrgId }),
      })
      setProgress(`creating version…`)

      // 5) POST /models/:id/versions {manifestUri, tag, lineage: upload}
      const uri = manifestUri.trim() || `models/${activeOrgId}/${modelId}/${Date.now()}/manifest.json`
      const createdRaw = await apiFetch<unknown>(`/models/${modelId}/versions`, {
        method: 'POST',
        body: JSON.stringify({ orgId: activeOrgId, manifestUri: uri, tag: tag || undefined, lineageType: 'upload' }),
      })
      const created = unwrapVersion(createdRaw)
      if (!created) throw new Error('create version: unexpected response')
      setCreatedVersionId(created.id)
      setMsg(`Version ${created.id} ${created.lifecycleState} — polling detection…`)
      setProgress(`version ${created.id.slice(0, 8)} ${created.lifecycleState} → polling GET /models/${modelId}/versions/${created.id}?orgId=`)
      // refresh list
      void qc.invalidateQueries({ queryKey: ['model-versions-list', modelId, activeOrgId] })
      void qc.invalidateQueries({ queryKey: ['model', modelId, activeOrgId] })
    } catch (e) {
      if (e instanceof ApiError) setErr(`${e.code}: ${e.message}`)
      else setErr(e instanceof Error ? e.message : 'Upload failed')
      setProgress(null)
    } finally {
      setBusy(false)
    }
  }

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>
  if (modelQ.isLoading) return <div className="text-sm text-zinc-500">Loading…</div>
  if (modelQ.isError) {
    const e = modelQ.error
    const text = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Load failed'
    return <div className="rounded bg-red-50 p-3 text-sm text-red-700">{text}</div>
  }

  const model = unwrapModel(modelQ.data)

  return (
    <div className="space-y-6">
      {/* header */}
      <div className="flex items-center gap-3">
        <Link to="/models" className="text-sm text-[oklch(0.50_0.02_55)] underline underline-offset-4 hover:text-[oklch(0.21_0.015_55)]">
          ← Models
        </Link>
        <h1 className="font-serif text-2xl font-bold tracking-tight text-[oklch(0.21_0.015_55)]">{model?.name ?? modelId}</h1>
        {model?.lifecycleState && <Badge variant={stateBadge(model.lifecycleState) as never}>{model.lifecycleState}</Badge>}
      </div>

      {/* (a) Model meta */}
      <Card className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
        <CardHeader>
          <CardTitle className="font-serif">Model</CardTitle>
          <CardDescription>Container metadata — IDs are content-addressed, not secrets.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            <span className="font-mono text-xs text-zinc-600">id {model?.id ?? modelId}</span>
            <span className="font-mono text-xs text-zinc-600">defaultVersionId {model?.defaultVersionId ?? '—'}</span>
            <span className="text-xs text-[oklch(0.50_0.02_55)]">{model?.createdAt ? new Date(model.createdAt).toLocaleString() : ''}</span>
          </div>
          {model?.description && <p className="max-w-prose text-sm leading-6 text-[oklch(0.50_0.02_55)]">{model.description}</p>}
        </CardContent>
      </Card>

      {/* (b) Create Version: presigned 3-step */}
      <Card className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
        <CardHeader>
          <CardTitle className="font-serif">Create Version — presigned upload</CardTitle>
          <CardDescription>
            <span className="font-mono text-xs">
              sha256Hex(file) → POST /artifacts/blobs/init-upload {'{'}sha256,size,orgId{'}'} → PUT uploadUrl → POST
              /artifacts/blobs/complete {'{'}sha256,orgId{'}'} → POST /models/:id/versions {'{'}manifestUri, tag, lineage: upload{'}'}
            </span>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Weight file</Label>
              <Input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="font-mono text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label>manifestUri</Label>
              <Input
                value={manifestUri}
                onChange={(e) => setManifestUri(e.target.value)}
                placeholder={`models/${activeOrgId}/${modelId}/v1/manifest.json`}
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Tag</Label>
              <Input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="v1.0" className="font-mono text-xs" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={handleUploadAndCreate} disabled={!file || busy} className="rounded-xl">
              {busy ? 'Working…' : 'Upload'}
            </Button>
            <span className="text-xs text-[oklch(0.50_0.02_55)]">lineage upload</span>
          </div>
          {progress && <div className="rounded bg-zinc-50 p-2 font-mono text-xs text-zinc-700 border border-zinc-200">{progress}</div>}
          {msg && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800 border border-emerald-200">{msg}</div>}
          {err && <div className="rounded bg-red-50 p-3 text-sm text-red-700 border border-red-200">{err}</div>}
          {polledVersion && polledVersion.lifecycleState === 'validating' && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 font-mono text-xs text-amber-800">
              <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[oklch(0.62_0.07_145)]" />
              <span>validating · stage 2/5 · {validatingElapsed}s · typically &lt;30s (polling every 2s)</span>
              <span className="ml-auto hidden font-mono text-xs text-amber-700 sm:inline">{polledVersion.id.slice(0, 8)}… detection 5-level fallback</span>
            </div>
          )}
          {polledVersion && polledVersion.lifecycleState !== 'validating' && createdVersionId && (
            <div className="flex items-center gap-2 rounded bg-emerald-50 p-2 font-mono text-xs text-emerald-800 border border-emerald-200">
              <span className="h-2 w-2 rounded-full bg-[oklch(0.62_0.07_145)]" /> polled {polledVersion.id.slice(0, 8)} → {polledVersion.lifecycleState} {polledVersion.lifecycleState === 'available' ? '· ready to deploy' : ''}
              {polledVersion.lifecycleState === 'available' ? <Link to={`/deployments?modelId=${modelId}&versionId=${polledVersion.id}`} className="ml-auto rounded-full bg-white px-2 py-1 text-xs font-semibold text-emerald-800 underline">Deploy this version →</Link> : null}
            </div>
          )}
        </CardContent>
      </Card>

      {/* (c) Versions list table */}
      <Card className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
        <CardHeader>
          <CardTitle className="font-serif">Versions</CardTitle>
          <CardDescription>
            Detection runs async — <span className="font-mono text-xs">validating → available | failed</span>. Poll single version via useQuery refetchInterval when validating.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {versionsListQ.isLoading ? (
            <div className="text-sm text-zinc-500">Loading…</div>
          ) : versions.length === 0 ? (
            <div className="text-sm text-zinc-500">No versions yet. Upload above to create one.</div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[oklch(0.92_0.01_75)]">
              <table className="w-full text-left text-sm">
                <thead className="bg-[oklch(0.98_0.012_75)] text-xs text-[oklch(0.50_0.02_55)]">
                  <tr>
                    <th className="px-3 py-2 font-medium">#</th>
                    <th className="px-3 py-2 font-medium">Tag</th>
                    <th className="px-3 py-2 font-medium">State</th>
                    <th className="px-3 py-2 font-medium">Detection</th>
                    <th className="px-3 py-2 font-medium">Lineage</th>
                    <th className="px-3 py-2 font-medium">Created</th>
                    <th className="px-3 py-2 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {versions.map((v) => (
                    <tr key={v.id} className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                      <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">#{v.versionNumber}</td>
                      <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">{v.tag ?? '—'}</td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <Badge variant={stateBadge(v.lifecycleState) as never}>{v.lifecycleState}</Badge>
                      </td>
                      <td className="px-3 py-2">
                        <DetectionCell dr={v.detectionResult} />
                      </td>
                      <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">{v.lineageType}</td>
                      <td className="px-3 py-2 font-mono text-xs text-zinc-500 whitespace-nowrap">{v.createdAt ? new Date(v.createdAt).toLocaleString() : '—'}</td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {v.lifecycleState === 'available' ? (
                          <Link to={`/deployments?modelId=${modelId}&versionId=${v.id}`} className="inline-flex items-center rounded-full border border-[oklch(0.92_0.01_75)] bg-white px-2.5 py-1 font-mono text-xs font-medium text-[oklch(0.21_0.015_55)] hover:bg-[oklch(0.98_0.012_75)]">
                            Deploy this version
                          </Link>
                        ) : v.lifecycleState === 'validating' ? (
                          <span className="inline-flex items-center gap-1 font-mono text-xs text-amber-700"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[oklch(0.62_0.07_145)]" /> validating · stage 2/5 · {validatingElapsed}s</span>
                        ) : (
                          <span className="font-mono text-xs text-zinc-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {/* inline polling status for created version (outside table, for visibility) — timed reassurance */}
          {createdVersionId && polledVersion?.lifecycleState === 'validating' && (
            <div className="flex items-center gap-2 font-mono text-xs text-amber-700">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" /> validating · {validatingElapsed}s · polling every 2s {polledVersionQ.isFetching ? '(fetching…)' : ''}
            </div>
          )}
          {versionsListQ.isError && (
            <div className="rounded bg-red-50 p-3 text-sm text-red-700">
              {(versionsListQ.error instanceof ApiError && `${(versionsListQ.error as ApiError).code}: ${(versionsListQ.error as ApiError).message}`) ||
                (versionsListQ.error instanceof Error && versionsListQ.error.message) ||
                'Failed to load versions'}
            </div>
          )}
          {/* fallback single-version lookup helper (keeps previous UX for direct ID) */}
          <VersionLookup modelId={modelId!} />
        </CardContent>
      </Card>
    </div>
  )
}

function DetectionCell({ dr }: { dr: DetectionResult }) {
  if (!dr) return <span className="text-xs text-zinc-400">—</span>
  // 14 families enum is typed in DetectionResult
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="secondary" className="font-mono text-xs">
          {dr.family}
        </Badge>
        {dr.architecture && <span className="font-mono text-xs text-zinc-600">{dr.architecture}</span>}
        <Badge variant={confidenceBadge(dr.confidence) as never} className="text-xs">
          {dr.confidence}
        </Badge>
        {typeof dr.minVramMb === 'number' && <span className="font-mono text-xs text-zinc-500">{dr.minVramMb} MB</span>}
        {typeof dr.detectedVia === 'number' && <span className="font-mono text-xs text-zinc-400">via {dr.detectedVia}</span>}
      </div>
      {dr.warnings && dr.warnings.length > 0 && <div className="text-xs text-amber-700">warnings: {dr.warnings.join(', ')}</div>}
      {dr.compatibleRuntimes && dr.compatibleRuntimes.length > 0 && (
        <div className="font-mono text-xs text-zinc-500">runtimes: {dr.compatibleRuntimes.map((r) => r.runtime).join(', ')}</div>
      )}
    </div>
  )
}

function confidenceBadge(c: string): string {
  switch (c) {
    case 'high':
      return 'success'
    case 'medium':
      return 'info'
    case 'low':
      return 'warning'
    case 'very_low':
      return 'danger'
    default:
      return 'secondary'
  }
}

function VersionLookup({ modelId }: { modelId: string }) {
  const { activeOrgId } = useOrg()
  const [vid, setVid] = useState('')
  const [lookupId, setLookupId] = useState<string | null>(null)
  const q = useQuery({
    queryKey: ['lookup-version', modelId, lookupId, activeOrgId],
    queryFn: () => apiFetch<unknown>(`/models/${modelId}/versions/${lookupId}`, { orgId: activeOrgId ?? undefined }),
    enabled: !!lookupId && !!activeOrgId,
    refetchInterval: (qq) => {
      const d = qq.state.data as unknown
      const v = d ? unwrapVersion(d) : undefined
      if (v && v.lifecycleState === 'validating') return 2000
      return false
    },
  })
  const v = q.data ? unwrapVersion(q.data) : undefined
  return (
    <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] p-3 space-y-2">
      <div className="text-sm font-medium font-serif">Lookup version by ID</div>
      <div className="flex gap-2">
        <Input placeholder="versionId" value={vid} onChange={(e) => setVid(e.target.value)} className="font-mono text-xs" />
        <Button
          size="sm"
          variant="outline"
          className="rounded-xl"
          disabled={!vid.trim() || q.isFetching}
          onClick={() => setLookupId(vid.trim())}
        >
          {q.isFetching ? '…' : 'Fetch'}
        </Button>
      </div>
      {q.isError && (
        <div className="rounded bg-red-50 p-2 text-sm text-red-700">
          {q.error instanceof ApiError ? `${q.error.code}: ${q.error.message}` : q.error instanceof Error ? q.error.message : 'Not found'}
        </div>
      )}
      {v && (
        <div className="overflow-x-auto rounded-xl border border-[oklch(0.92_0.01_75)]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[oklch(0.98_0.012_75)] text-xs text-[oklch(0.50_0.02_55)]">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Tag</th>
                <th className="px-3 py-2">State</th>
                <th className="px-3 py-2">Detection</th>
                <th className="px-3 py-2">Lineage</th>
                <th className="px-3 py-2">Created</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[oklch(0.92_0.01_75)]">
                <td className="px-3 py-2 font-mono text-xs">#{v.versionNumber}</td>
                <td className="px-3 py-2 font-mono text-xs">{v.tag ?? '—'}</td>
                <td className="px-3 py-2">
                  <Badge variant={stateBadge(v.lifecycleState) as never}>{v.lifecycleState}</Badge>
                </td>
                <td className="px-3 py-2">
                  <DetectionCell dr={v.detectionResult} />
                </td>
                <td className="px-3 py-2 font-mono text-xs">{v.lineageType}</td>
                <td className="px-3 py-2 font-mono text-xs">{v.createdAt ? new Date(v.createdAt).toLocaleString() : '—'}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

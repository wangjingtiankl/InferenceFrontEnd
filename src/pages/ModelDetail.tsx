import { useEffect, useRef, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { sha256Hex } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { Loader2, X } from 'lucide-react'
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

function formatDate(iso?: string | null): string {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
  } catch {
    return iso
  }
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
  const [tagFilter, setTagFilter] = useState('')
  const [copied, setCopied] = useState<string | null>(null)

  const modelQ = useQuery({
    queryKey: ['model', modelId, activeOrgId],
    queryFn: () => apiFetch<unknown>(`/models/${modelId}`, { orgId: activeOrgId ?? undefined }),
    enabled: !!modelId && !!activeOrgId,
  })

  // Versions list: try dedicated list endpoint, fallback via deployments with Promise.all
  const versionsListQ = useQuery({
    queryKey: ['model-versions-list', modelId, activeOrgId],
    queryFn: async () => {
      // preferred: GET /models/:id/versions
      try {
        const r = await apiFetch<unknown>(`/models/${modelId}/versions`, { orgId: activeOrgId ?? undefined })
        const arr = unwrapVersions(r)
        if (arr.length) return arr
        const single = unwrapVersion(r)
        if (single) return [single]
      } catch {
        // fall through to deployments fallback
      }
      // fallback: discover via deployments pinning this model — concurrent fetch
      const deps = await apiFetch<unknown>('/deployments', { orgId: activeOrgId ?? undefined })
      const d = deps as { deployments?: Array<{ versionId: string; modelId?: string }> }
      const list = Array.isArray(d.deployments) ? d.deployments : []
      const vids = [...new Set(list.filter((x) => (x as unknown as { modelId: string }).modelId === modelId).map((x) => x.versionId))]
      if (vids.length === 0) return [] as ModelVersion[]
      const results = await Promise.all(
        vids.map(async (vid) => {
          try {
            const rv = await apiFetch<unknown>(`/models/${modelId}/versions/${vid}`, { orgId: activeOrgId ?? undefined })
            const v = unwrapVersion(rv)
            return v ?? null
          } catch {
            return null
          }
        }),
      )
      return results.filter((v): v is ModelVersion => v !== null)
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
    if (polledVersion) {
      const idx = base.findIndex((x) => x.id === polledVersion.id)
      if (idx >= 0) {
        const copy = [...base]
        copy[idx] = polledVersion
        return copy
      }
      return [polledVersion, ...base]
    }
    return base
  })()

  const filteredVersions = versions.filter((v) => !tagFilter || (v.tag || '').toLowerCase().includes(tagFilter.toLowerCase()))

  function handleCopy(text: string, key: string) {
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(key)
        window.setTimeout(() => setCopied((prev) => (prev === key ? null : prev)), 1500)
      },
      () => {},
    )
  }

  async function handleUploadAndCreate() {
    if (!file || !modelId || !activeOrgId) return
    setBusy(true)
    setErr(null)
    setMsg(null)
    setProgress('computing sha256…')
    try {
      const sha256 = await sha256Hex(file)
      setProgress('Preparing upload…')

      const init = await apiFetch<{ uploadUrl: string; blobKey: string }>(`/artifacts/blobs/init-upload`, {
        method: 'POST',
        orgId: activeOrgId,
        body: JSON.stringify({ sha256, size: file.size, sizeBytes: file.size, orgId: activeOrgId }),
      })
      const uploadUrl = (init as { uploadUrl: string }).uploadUrl
      if (!uploadUrl) throw new Error('init-upload missing uploadUrl')
      setProgress('Uploading…')

      const putRes = await fetch(uploadUrl, { method: 'PUT', body: file })
      if (!putRes.ok) {
        const t = await putRes.text().catch(() => putRes.statusText)
        throw new Error(`PUT failed ${putRes.status}: ${t}`)
      }
      setProgress('Finalizing…')

      await apiFetch(`/artifacts/blobs/complete`, {
        method: 'POST',
        orgId: activeOrgId,
        body: JSON.stringify({ sha256, orgId: activeOrgId }),
      })
      setProgress('Creating version…')

      const uri = manifestUri.trim() || `models/${activeOrgId}/${modelId}/${Date.now()}/manifest.json`
      const createdRaw = await apiFetch<unknown>(`/models/${modelId}/versions`, {
        method: 'POST',
        body: JSON.stringify({ orgId: activeOrgId, manifestUri: uri, tag: tag || undefined, lineageType: 'upload' }),
      })
      const created = unwrapVersion(createdRaw)
      if (!created) throw new Error('create version: unexpected response')
      setCreatedVersionId(created.id)
      setMsg('Version created — validating…')
      setProgress('Validating…')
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
  if (modelQ.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-7 w-40 animate-pulse rounded bg-[oklch(0.92_0.01_75)]" />
        <div className="rounded-2xl border border-[oklch(0.92_0.01_75)] p-6 space-y-3">
          <div className="h-4 w-32 animate-pulse rounded bg-[oklch(0.94_0.012_75)]" />
          <div className="h-3 w-full animate-pulse rounded bg-[oklch(0.96_0.01_75)]" />
          <div className="h-3 w-2/3 animate-pulse rounded bg-[oklch(0.96_0.01_75)]" />
        </div>
        <div className="rounded-2xl border border-[oklch(0.92_0.01_75)] p-6 space-y-3">
          <div className="h-4 w-28 animate-pulse rounded bg-[oklch(0.94_0.012_75)]" />
          <div className="grid gap-4 md:grid-cols-3">
            <div className="h-9 animate-pulse rounded bg-[oklch(0.96_0.01_75)]" />
            <div className="h-9 animate-pulse rounded bg-[oklch(0.96_0.01_75)]" />
            <div className="h-9 animate-pulse rounded bg-[oklch(0.96_0.01_75)]" />
          </div>
        </div>
      </div>
    )
  }
  if (modelQ.isError) {
    const e = modelQ.error
    const text = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Load failed'
    return <div className="rounded bg-red-50 p-3 text-sm text-red-700">{text}</div>
  }

  const model = unwrapModel(modelQ.data)

  return (
    <div className="space-y-6">
      {/* header */}
      <div className="flex items-center gap-3 min-w-0">
        <Link
          to="/models"
          className="shrink-0 rounded text-sm text-[oklch(0.50_0.02_55)] underline underline-offset-4 hover:text-[oklch(0.21_0.015_55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)] focus-visible:ring-offset-1"
        >
          ← Models
        </Link>
        <h1 className="min-w-0 flex-1 truncate break-words font-serif text-2xl font-bold tracking-tight text-[oklch(0.21_0.015_55)]" title={model?.name ?? modelId}>
          {model?.name ?? modelId}
        </h1>
        {model?.lifecycleState && <Badge variant={stateBadge(model.lifecycleState) as never} className="shrink-0">{model.lifecycleState}</Badge>}
      </div>

      {/* (a) Model meta */}
      <Card className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
        <CardHeader>
          <CardTitle className="font-serif">Model</CardTitle>
          <CardDescription>Basic information about this model.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <span className="inline-flex items-center gap-1 font-mono text-xs text-zinc-600">
              id {model?.id ?? modelId}
              {model?.id && (
                <button
                  type="button"
                  onClick={() => handleCopy(model.id, 'id')}
                  className="inline-flex h-6 items-center rounded border border-[oklch(0.92_0.01_75)] bg-white px-2 text-xs font-medium hover:bg-[oklch(0.98_0.012_75)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)]"
                  aria-label="Copy model id"
                >
                  {copied === 'id' ? 'Copied' : 'Copy'}
                </button>
              )}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-xs text-zinc-600">
              defaultVersionId {model?.defaultVersionId ?? '—'}
              {model?.defaultVersionId && (
                <button
                  type="button"
                  onClick={() => handleCopy(model.defaultVersionId!, 'defaultVersionId')}
                  className="inline-flex h-6 items-center rounded border border-[oklch(0.92_0.01_75)] bg-white px-2 text-xs font-medium hover:bg-[oklch(0.98_0.012_75)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)]"
                  aria-label="Copy default version id"
                >
                  {copied === 'defaultVersionId' ? 'Copied' : 'Copy'}
                </button>
              )}
            </span>
            <span className="text-xs text-[oklch(0.50_0.02_55)]" title={model?.createdAt ?? ''}>
              {model?.createdAt ? formatDate(model.createdAt) : ''}
            </span>
          </div>
          {model?.description && <p className="max-w-prose text-sm leading-6 text-[oklch(0.50_0.02_55)]">{model.description}</p>}
        </CardContent>
      </Card>

      {/* (b) Create Version */}
      <Card className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
        <CardHeader>
          <CardTitle className="font-serif">Create Version</CardTitle>
          <CardDescription>Upload model weights to create a new version. Architecture detection runs automatically.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="weight-file">Weight file</Label>
              <Input
                id="weight-file"
                type="file"
                accept=".bin,.safetensors,.json,.pt"
                aria-describedby="weight-help"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="font-mono text-xs"
              />
              <p id="weight-help" className="text-xs leading-none text-[oklch(0.50_0.02_55)]">
                Hashed with WebCrypto <span aria-hidden="true">·</span> any size — sha256 computed in browser
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manifest-uri">manifestUri</Label>
              <Input
                id="manifest-uri"
                value={manifestUri}
                onChange={(e) => setManifestUri(e.target.value)}
                placeholder={`models/${activeOrgId}/${modelId}/v1/manifest.json`}
                className="font-mono text-xs"
                aria-describedby="manifest-help"
              />
              <p id="manifest-help" className="text-xs leading-none text-[oklch(0.50_0.02_55)]">
                Optional · defaults to models/{'{'}org{'}'}/{modelId ? '{model}' : '{model}'}/{'{'}ts{'}'}/manifest.json
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tag-input">Tag</Label>
              <Input id="tag-input" value={tag} onChange={(e) => setTag(e.target.value)} placeholder="v1.0" className="font-mono text-xs" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={handleUploadAndCreate} disabled={!file || busy} className="rounded-xl">
              {busy ? 'Uploading…' : 'Upload'}
            </Button>
          </div>
          <div aria-live="polite" className="space-y-2">
            {progress && <div className="rounded border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] p-2 font-mono text-xs text-zinc-700">{progress}</div>}
            {msg && <div className="rounded border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}
            {err && <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{err}</div>}
          </div>
          {polledVersion && polledVersion.lifecycleState === 'validating' && (
            <div role="status" aria-live="polite" className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-800">
              <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-blue-500" aria-hidden="true" />
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>
                Validating<span aria-hidden="true"> · </span>
                {validatingElapsed}s<span aria-hidden="true"> · </span>usually under 30 seconds
              </span>
            </div>
          )}
          {polledVersion && polledVersion.lifecycleState !== 'validating' && createdVersionId && (
            <div className="flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 p-2 text-xs font-medium text-emerald-800">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[oklch(0.62_0.07_145)]" aria-hidden />
              <span>{polledVersion.lifecycleState === 'available' ? 'Ready to deploy' : polledVersion.lifecycleState}</span>
              {polledVersion.lifecycleState === 'available' ? (
                <Link
                  to={`/deployments?modelId=${modelId}&versionId=${polledVersion.id}`}
                  className="ml-auto inline-flex h-8 min-h-[32px] min-w-[88px] items-center justify-center rounded-full border border-emerald-200 bg-white px-3 text-xs font-medium text-emerald-800 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)]"
                >
                  Deploy this version <span aria-hidden="true">→</span>
                </Link>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>

      {/* (c) Versions list table */}
      <Card className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
        <CardHeader>
          <CardTitle className="font-serif">Versions</CardTitle>
          <CardDescription>New versions are validated automatically. Status updates in real time.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {/* tag filter */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 max-w-xs">
              <Input placeholder="Filter by tag" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} className="font-mono text-xs pr-8" aria-label="Filter by tag" />
              {tagFilter && (
                <IconButton
                  type="button"
                  onClick={() => setTagFilter('')}
                  className="absolute right-1 top-1/2 h-6 w-6 -translate-y-1/2 text-zinc-500 hover:bg-zinc-100"
                  aria-label="Clear filter"
                  size="sm"
                  variant="ghost"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </IconButton>
              )}
            </div>
          </div>

          {versionsListQ.isLoading ? (
            <div className="space-y-2">
              <div className="h-8 animate-pulse rounded bg-[oklch(0.96_0.01_75)]" />
              <div className="h-10 animate-pulse rounded bg-[oklch(0.94_0.012_75)]" />
              <div className="h-10 animate-pulse rounded bg-[oklch(0.96_0.01_75)]" />
              <div className="h-10 animate-pulse rounded bg-[oklch(0.94_0.012_75)]" />
            </div>
          ) : versionsListQ.isError ? (
            <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700 flex items-center justify-between gap-2">
              <span>
                {(versionsListQ.error instanceof ApiError && `${(versionsListQ.error as ApiError).code}: ${(versionsListQ.error as ApiError).message}`) ||
                  (versionsListQ.error instanceof Error && versionsListQ.error.message) ||
                  'Failed to load versions'}
              </span>
              <Button variant="outline" size="sm" onClick={() => versionsListQ.refetch()}>
                Retry
              </Button>
            </div>
          ) : filteredVersions.length === 0 ? (
            <div className="text-sm text-zinc-500">{versions.length === 0 ? 'No versions yet. Upload above to create one.' : 'No versions match filter.'}</div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[oklch(0.92_0.01_75)]">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Model versions</caption>
                <thead className="bg-[oklch(0.98_0.012_75)] text-xs text-[oklch(0.50_0.02_55)]">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">#</th>
                    <th scope="col" className="px-3 py-2 font-medium">Tag</th>
                    <th scope="col" className="px-3 py-2 font-medium">State</th>
                    <th scope="col" className="px-3 py-2 font-medium">Detection</th>
                    <th scope="col" className="hidden px-3 py-2 font-medium lg:table-cell">Lineage</th>
                    <th scope="col" className="px-3 py-2 font-medium">Created</th>
                    <th scope="col" className="px-3 py-2 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVersions.map((v) => (
                    <tr key={v.id} className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                      <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">#{v.versionNumber}</td>
                      <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">{v.tag ?? '—'}</td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <Badge variant={stateBadge(v.lifecycleState) as never}>{v.lifecycleState}</Badge>
                      </td>
                      <td className="px-3 py-2">
                        <DetectionCell dr={v.detectionResult} />
                      </td>
                      <td className="hidden px-3 py-2 font-mono text-xs whitespace-nowrap lg:table-cell">{v.lineageType}</td>
                      <td className="px-3 py-2 font-mono text-xs text-zinc-500 whitespace-nowrap" title={v.createdAt ?? ''}>
                        {v.createdAt ? formatDate(v.createdAt) : '—'}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {v.lifecycleState === 'available' ? (
                          <Link
                            to={`/deployments?modelId=${modelId}&versionId=${v.id}`}
                            className="inline-flex h-8 min-h-[32px] min-w-[88px] items-center justify-center rounded-full border border-[oklch(0.92_0.01_75)] bg-white px-3 text-xs font-medium text-[oklch(0.21_0.015_55)] hover:bg-[oklch(0.98_0.012_75)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)]"
                          >
                            Deploy
                          </Link>
                        ) : v.lifecycleState === 'validating' ? (
                          <span className="inline-flex items-center gap-1 text-xs text-blue-700">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-500" aria-hidden /> Validating <span aria-hidden="true">·</span> {validatingElapsed}s
                          </span>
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
        </CardContent>
      </Card>
    </div>
  )
}

function DetectionCell({ dr }: { dr: DetectionResult }) {
  if (!dr) return <span className="text-xs text-zinc-400">—</span>
  const hasDetails = (dr.warnings && dr.warnings.length > 0) || (dr.compatibleRuntimes && dr.compatibleRuntimes.length > 0)
  return (
    <div className="space-y-1 max-w-[280px]">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="secondary" className="font-mono text-xs">
          {dr.family}
        </Badge>
        <Badge variant={confidenceBadge(dr.confidence) as never} className="text-xs">
          {dr.confidence}
        </Badge>
        {typeof dr.minVramMb === 'number' && <span className="font-mono text-xs text-zinc-500">{dr.minVramMb} MB</span>}
      </div>
      {(dr.architecture || typeof dr.detectedVia === 'number') && (
        <div className="truncate font-mono text-xs text-zinc-500" title={`${dr.architecture ?? ''} ${typeof dr.detectedVia === 'number' ? `via ${dr.detectedVia}` : ''}`}>
          {dr.architecture && <span className="truncate">{dr.architecture}</span>}
          {dr.architecture && typeof dr.detectedVia === 'number' && <span className="text-zinc-400" aria-hidden="true"> · </span>}
          {typeof dr.detectedVia === 'number' && <span className="text-zinc-400">via {dr.detectedVia}</span>}
        </div>
      )}
      {hasDetails && (
        <details className="group">
          <summary className="cursor-pointer list-none text-xs text-[oklch(0.50_0.02_55)] underline underline-offset-2 hover:text-[oklch(0.21_0.015_55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)] rounded">Details</summary>
          <div className="mt-1 space-y-1">
            {dr.warnings && dr.warnings.length > 0 && <div className="text-xs text-amber-700">warnings: {dr.warnings.join(', ')}</div>}
            {dr.compatibleRuntimes && dr.compatibleRuntimes.length > 0 && (
              <div className="font-mono text-xs text-zinc-500">runtimes: {dr.compatibleRuntimes.map((r) => r.runtime).join(', ')}</div>
            )}
          </div>
        </details>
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

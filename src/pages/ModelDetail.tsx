import { useEffect, useRef, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { sha256Hex } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { Loader2, X, ChevronLeft, ChevronRight } from '@/components/ui/icon'
import { Input, Label } from '@/components/ui/input'
import { Badge, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { BlueprintShell, BlueprintGrid, BlueprintGridCell } from '@/components/blueprint'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import { AnnouncementPill } from '@/components/blueprint/AnnouncementPill'
import { JsonViewer } from '@/components/JsonViewer'
import { useToast } from '@/components/ui/toast'
import { formatDate, formatDateTime } from '@/lib/unwrap'
import type { Model, ModelVersion, DetectionResult } from '@/types/api'

export function ModelDetail() {
  const { modelId } = useParams<{ modelId: string }>()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()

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
    queryFn: (): Promise<Model> => apiFetch<Model>(`/models/${modelId}`, { orgId: activeOrgId ?? undefined }),
    enabled: !!modelId && !!activeOrgId,
  })

  const versionsListQ = useQuery({
    queryKey: ['model-versions-list', modelId, activeOrgId],
    queryFn: (): Promise<ModelVersion[]> => apiFetch<ModelVersion[]>(`/models/${modelId}/versions`, { orgId: activeOrgId ?? undefined }),
    enabled: !!modelId && !!activeOrgId,
  })

  const polledVersionQ = useQuery({
    queryKey: ['model-version', modelId, createdVersionId, activeOrgId],
    queryFn: (): Promise<ModelVersion> => apiFetch<ModelVersion>(`/models/${modelId}/versions/${createdVersionId}`, { orgId: activeOrgId ?? undefined }),
    enabled: !!modelId && !!createdVersionId && !!activeOrgId,
    refetchInterval: (q) => {
      const v = q.state.data as ModelVersion | undefined
      if (!v) return 2000
      if (v.lifecycleState === 'validating') return 2000
      return false
    },
  })

  const polledVersion = polledVersionQ.data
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
    setProgress('1/4 computing sha256…')
    try {
      const sha256 = await sha256Hex(file)
      setProgress('2/4 init-upload → presigned URL')

      const init = await apiFetch<{ uploadUrl: string; blobKey: string }>(`/artifacts/blobs/init-upload`, {
        method: 'POST',
        orgId: activeOrgId,
        body: JSON.stringify({ sha256, size: file.size, sizeBytes: file.size, orgId: activeOrgId }),
      })
      const uploadUrl = init.uploadUrl
      if (!uploadUrl) throw new Error('init-upload missing uploadUrl')
      setProgress('3/4 PUT uploadUrl → S3')

      const putRes = await fetch(uploadUrl, { method: 'PUT', body: file })
      if (!putRes.ok) {
        const t = await putRes.text().catch(() => putRes.statusText)
        throw new Error(`PUT failed ${putRes.status}: ${t}`)
      }
      setProgress('4/4 complete → register blob')

      await apiFetch(`/artifacts/blobs/complete`, {
        method: 'POST',
        orgId: activeOrgId,
        body: JSON.stringify({ sha256, orgId: activeOrgId }),
      })
      setProgress('Creating version…')

      const uri = manifestUri.trim() || `models/${activeOrgId}/${modelId}/${Date.now()}/manifest.json`
      const created = await apiFetch<ModelVersion>(`/models/${modelId}/versions`, {
        method: 'POST',
        orgId: activeOrgId,
        body: JSON.stringify({ orgId: activeOrgId, manifestUri: uri, tag: tag || undefined, lineageType: 'upload' }),
      })
      if (!created?.id) throw new Error('create version: unexpected response')
      setCreatedVersionId(created.id)
      setMsg('Version created — validating…')
      setProgress('Validating → available (poll 2s)')
      void qc.invalidateQueries({ queryKey: ['model-versions-list', modelId, activeOrgId] })
      void qc.invalidateQueries({ queryKey: ['model', modelId, activeOrgId] })
      toast({ variant: 'success', title: 'Version created', description: `Validating ${created.id.slice(0, 8)}…` })
    } catch (e) {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Upload failed'
      setErr(msg)
      setProgress(null)
      toast({ variant: 'error', title: 'Upload failed', description: msg })
    } finally {
      setBusy(false)
    }
  }

  const modelsHref = activeOrgId ? `/models?orgId=${activeOrgId}` : '/models'

  if (!activeOrgId)
    return (
      <BlueprintShell>
        <BlueprintGrid cols={1} className="gap-px bg-border-blueprint">
          <BlueprintGridCell className="border border-dashed border-line-strong bg-surface-blueprint p-8 text-center">
            <p className="font-mono text-xs tabular-nums text-ink-muted">Select org — every request is scoped by ?orgId.</p>
            <div className="mt-3 flex justify-center">
              <AnnouncementPill variant="outline" onClick={() => window.location.assign('/models')}>
                Go to models
              </AnnouncementPill>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
    )
  if (modelQ.isLoading) {
    return (
      <BlueprintShell>
        <BlueprintGrid cols={1} className="gap-px bg-border-blueprint">
          <BlueprintGridCell className="bg-surface-blueprint p-4">
            <div className="h-5 w-32 animate-pulse rounded-control bg-surface-sunken motion-reduce:animate-none" />
            <div className="mt-3 h-4 w-full animate-pulse rounded-control bg-surface-sunken motion-reduce:animate-none" />
            <div className="mt-2 h-3 w-2/3 animate-pulse rounded-control bg-surface-sunken motion-reduce:animate-none" />
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-surface-blueprint p-4">
            <div className="h-4 w-28 animate-pulse rounded-control bg-surface-sunken motion-reduce:animate-none" />
            <div className="mt-3 grid gap-4 md:grid-cols-3">
              <div className="h-9 animate-pulse rounded-control bg-surface-sunken motion-reduce:animate-none" />
              <div className="h-9 animate-pulse rounded-control bg-surface-sunken motion-reduce:animate-none" />
              <div className="h-9 animate-pulse rounded-control bg-surface-sunken motion-reduce:animate-none" />
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
    )
  }
  if (modelQ.isError) {
    const e = modelQ.error
    const text = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Load failed'
    return (
      <BlueprintShell>
        <BlueprintGrid cols={1} className="gap-px bg-border-blueprint">
          <BlueprintGridCell className="border border-dashed border-line-strong bg-surface-blueprint p-6 text-center">
            <p className="font-mono text-xs tabular-nums text-ink-muted">{text}</p>
            <div className="mt-3 flex justify-center gap-2">
              <AnnouncementPill variant="outline" onClick={() => modelQ.refetch()}>
                Retry
              </AnnouncementPill>
              <Button variant="outline" size="sm" className="rounded-control" onClick={() => modelQ.refetch()}>
                Retry
              </Button>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
    )
  }

  const model = modelQ.data
  const modelName = model?.name ?? modelId ?? ''

  return (
    <div className="space-y-4">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 font-mono text-xs tabular-nums text-ink-muted">
        <Link
          to={modelsHref}
          className="rounded-control px-1 py-0.5 hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom"
        >
          模型<span aria-hidden="true"> · </span>Models
        </Link>
        <span aria-hidden="true" className="text-ink-muted">
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
        </span>
        <span aria-current="page" className="max-w-[32ch] truncate font-medium text-ink" title={modelName}>
          {modelName}
        </span>
        <span aria-hidden="true" className="text-ink-muted">
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
        </span>
        <span className="font-mono text-ink-muted">版本</span>
      </nav>

      <div className="flex flex-wrap items-center gap-3 min-w-0">
        <Link
          to={modelsHref}
          aria-label="返回模型列表"
          className="inline-flex min-h-10 h-10 items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-sm font-medium text-ink-muted hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom shrink-0"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          返回模型
        </Link>
        <h1 className="min-w-0 flex-1 truncate break-words font-serif text-2xl font-bold tracking-tight text-ink" title={modelName}>
          {modelName}
        </h1>
        {model?.lifecycleState && (
          <Badge variant={stateBadge(model.lifecycleState) as never} className="shrink-0 font-mono text-xs tabular-nums">
            {model.lifecycleState}
          </Badge>
        )}
      </div>

      <BlueprintShell className="overflow-hidden">
        <BlueprintGrid cols={1} className="gap-px bg-border-blueprint">
          <BlueprintGridCell className="bg-surface-blueprint p-0">
            <TerminalCard title="Model" subtitle="Basic information — org-scoped ?orgId preserved" className="rounded-none border-0 shadow-none">
              <div className="space-y-3">
                <div className="flex flex-wrap gap-x-6 gap-y-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-ink-muted">
                    <span className="text-ink-muted">id</span>
                    <CopyableId id={model?.id ?? modelId} len={8} monoClassName="tabular-nums" />
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-ink-muted">
                    <span className="text-ink-muted">defaultVersionId</span>
                    {model?.defaultVersionId ? (
                      <CopyableId id={model.defaultVersionId} len={8} monoClassName="tabular-nums" />
                    ) : (
                      <span className="font-mono text-xs tabular-nums text-ink-muted">—</span>
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-ink-muted" title={model?.createdAt ?? ''}>
                    {formatDateTime(model?.createdAt) ?? '—'}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-ink-muted" title={model?.updatedAt ?? ''}>
                    <span className="text-ink-muted">updated</span> {formatDate(model?.updatedAt) ?? '—'}
                  </span>
                </div>
                {model?.description ? <p className="max-w-prose font-mono text-xs tabular-nums leading-5 text-ink-muted">{model.description}</p> : <p className="font-mono text-xs tabular-nums text-ink-muted">—</p>}
              </div>
            </TerminalCard>
          </BlueprintGridCell>

          <BlueprintGridCell className="bg-surface-blueprint p-0">
            <TerminalCard
              title="Create Version"
              subtitle="Presigned 3-step · sha256Hex → init-upload → PUT uploadUrl → complete"
              className="rounded-none border-0 shadow-none"
            >
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="weight-file" className="font-mono text-xs tabular-nums">
                      Weight file
                    </Label>
                    <Input
                      id="weight-file"
                      type="file"
                      accept=".bin,.safetensors,.json,.pt"
                      aria-describedby="weight-help"
                      onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                      className="rounded-control font-mono text-xs tabular-nums"
                    />
                    <p id="weight-help" className="font-mono text-xs tabular-nums leading-none text-ink-muted">
                      Hashed with WebCrypto <span aria-hidden="true">·</span> sha256Hex(file)
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="manifest-uri" className="font-mono text-xs tabular-nums">
                      manifestUri
                    </Label>
                    <Input
                      id="manifest-uri"
                      value={manifestUri}
                      onChange={(e) => setManifestUri(e.target.value)}
                      placeholder={`models/${activeOrgId}/${modelId}/v1/manifest.json`}
                      className="rounded-control font-mono text-xs tabular-nums"
                      aria-describedby="manifest-help"
                    />
                    <p id="manifest-help" className="font-mono text-xs tabular-nums leading-none text-ink-muted">
                      Optional · defaults to manifest.json
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="tag-input" className="font-mono text-xs tabular-nums">
                      Tag
                    </Label>
                    <Input
                      id="tag-input"
                      value={tag}
                      onChange={(e) => setTag(e.target.value)}
                      placeholder="v1.0"
                      className="rounded-control font-mono text-xs tabular-nums"
                    />
                    <p className="font-mono text-xs tabular-nums leading-none text-ink-muted">Optional</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button onClick={handleUploadAndCreate} loading={busy} disabled={!file} className="rounded-control">
                    Upload &amp; Create
                  </Button>
                  <span className="font-mono text-xs tabular-nums text-ink-muted">sha256 → init-upload → PUT → complete</span>
                </div>

                <div aria-live="polite" className="space-y-2">
                  {progress && (
                    <div className="rounded-row border border-line bg-surface-sunken p-2 font-mono text-xs tabular-nums text-ink">{progress}</div>
                  )}
                  {msg && <div className="rounded-row border border-venom/20 bg-venom/10 p-3 font-mono text-xs tabular-nums text-ink">{msg}</div>}
                  {err && <div className="rounded-row border border-destructive/20 bg-destructive/10 p-3 font-mono text-xs tabular-nums text-ink">{err}</div>}
                </div>

                {polledVersion && polledVersion.lifecycleState === 'validating' && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center gap-2 rounded-row border border-line bg-surface-sunken px-3 py-2 font-mono text-xs tabular-nums font-medium text-ink"
                  >
                    <span className="h-1.5 w-1.5 shrink-0 motion-safe:animate-pulse motion-reduce:animate-none rounded-full bg-sage" aria-hidden="true" />
                    <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    <Badge variant={stateBadge('validating') as never} className="font-mono text-xs tabular-nums">
                      validating
                    </Badge>
                    <span aria-hidden="true">→</span>
                    <Badge variant="outline" className="font-mono text-xs tabular-nums">
                      available
                    </Badge>
                    <span>
                      {validatingElapsed}s<span aria-hidden="true"> · </span>usually under 30s
                    </span>
                  </div>
                )}
                {polledVersion && polledVersion.lifecycleState !== 'validating' && createdVersionId && (
                  <div className="flex flex-wrap items-center gap-2 rounded-row border border-venom/20 bg-venom/10 p-2 font-mono text-xs tabular-nums font-medium text-ink">
                    <Badge variant={stateBadge(polledVersion.lifecycleState) as never} className="font-mono text-xs tabular-nums">
                      {polledVersion.lifecycleState}
                    </Badge>
                    <span className="hidden sm:inline">validating → available detection</span>
                    {polledVersion.lifecycleState === 'available' ? (
                      <Link
                        to={`/deployments?modelId=${modelId}&versionId=${polledVersion.id}${activeOrgId ? `&orgId=${activeOrgId}` : ''}`}
                        className="ml-auto inline-flex min-h-8 items-center justify-center rounded-control border border-venom/20 bg-surface px-3 py-1 font-mono text-xs tabular-nums font-medium text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom"
                      >
                        Deploy this version <span aria-hidden="true">→</span>
                      </Link>
                    ) : null}
                  </div>
                )}

                {!polledVersion && !createdVersionId && (
                  <div className="rounded-row border border-dashed border-line-strong bg-surface-blueprint p-3 font-mono text-xs tabular-nums text-ink-muted">
                    No recent upload — select a file above to start presigned flow.
                  </div>
                )}
              </div>
            </TerminalCard>
          </BlueprintGridCell>

          <BlueprintGridCell className="bg-surface-blueprint p-0">
            <TerminalCard
              title="Versions"
              subtitle="validating → available detection · 14 families · stateBadge in terminal cell"
              headerAction={
                <span className="hidden font-mono text-xs tabular-nums text-ink-muted sm:inline">{versions.length} total</span>
              }
              className="rounded-none border-0 shadow-none"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 max-w-xs">
                    <Input
                      placeholder="Filter by tag"
                      value={tagFilter}
                      onChange={(e) => setTagFilter(e.target.value)}
                      className="rounded-control pr-8 font-mono text-xs tabular-nums"
                      aria-label="Filter by tag"
                    />
                    {tagFilter && (
                      <IconButton
                        type="button"
                        onClick={() => setTagFilter('')}
                        className="absolute right-1 top-1/2 h-6 w-6 -translate-y-1/2 text-ink-muted hover:bg-surface-sunken"
                        aria-label="Clear filter"
                        size="sm"
                        variant="ghost"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </IconButton>
                    )}
                  </div>
                  <span className="font-mono text-xs tabular-nums text-ink-muted">{filteredVersions.length} shown</span>
                </div>

                {versionsListQ.isLoading ? (
                  <div className="space-y-2">
                    <div className="h-8 animate-pulse rounded-row bg-surface-sunken motion-reduce:animate-none" />
                    <div className="h-10 animate-pulse rounded-row bg-surface-sunken motion-reduce:animate-none" />
                    <div className="h-10 animate-pulse rounded-row bg-surface-sunken motion-reduce:animate-none" />
                    <div className="h-10 animate-pulse rounded-row bg-surface-sunken motion-reduce:animate-none" />
                  </div>
                ) : versionsListQ.isError ? (
                  <div className="border border-dashed border-line-strong bg-surface-blueprint p-6 text-center">
                    <p className="font-mono text-xs tabular-nums text-ink-muted">
                      {(versionsListQ.error instanceof ApiError && `${(versionsListQ.error as ApiError).code}: ${(versionsListQ.error as ApiError).message}`) ||
                        (versionsListQ.error instanceof Error && versionsListQ.error.message) ||
                        'Failed to load versions'}
                    </p>
                    <div className="mt-3 flex justify-center gap-2">
                      <AnnouncementPill variant="outline" onClick={() => versionsListQ.refetch()}>
                        Retry
                      </AnnouncementPill>
                      <Button variant="outline" size="sm" className="rounded-control" onClick={() => versionsListQ.refetch()}>
                        Retry
                      </Button>
                    </div>
                  </div>
                ) : filteredVersions.length === 0 ? (
                  <div className="border border-dashed border-line-strong bg-surface-blueprint p-6 text-center">
                    <p className="font-mono text-xs tabular-nums text-ink-muted">
                      {versions.length === 0 ? 'No versions yet. Upload above to create one.' : 'No versions match filter.'}
                    </p>
                    {versions.length === 0 ? (
                      <div className="mt-3 flex justify-center">
                        <AnnouncementPill variant="outline" onClick={() => document.getElementById('weight-file')?.focus()}>
                          Upload first version
                        </AnnouncementPill>
                      </div>
                    ) : (
                      <div className="mt-3 flex justify-center">
                        <AnnouncementPill variant="outline" onClick={() => setTagFilter('')}>
                          Clear filter
                        </AnnouncementPill>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-none border border-blueprint">
                    <table className="w-full text-left">
                      <caption className="sr-only">Model versions</caption>
                      <thead className="bg-surface-blueprint text-ink-muted">
                        <tr className="border-b border-blueprint">
                          <th scope="col" className="whitespace-nowrap bg-surface-blueprint px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide">
                            #
                          </th>
                          <th scope="col" className="whitespace-nowrap bg-surface-blueprint px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide">
                            Tag
                          </th>
                          <th scope="col" className="whitespace-nowrap bg-surface-blueprint px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide">
                            State
                          </th>
                          <th scope="col" className="whitespace-nowrap bg-surface-blueprint px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide">
                            Detection
                          </th>
                          <th scope="col" className="hidden whitespace-nowrap bg-surface-blueprint px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide lg:table-cell">
                            Lineage
                          </th>
                          <th scope="col" className="whitespace-nowrap bg-surface-blueprint px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide">
                            Created
                          </th>
                          <th scope="col" className="whitespace-nowrap bg-surface-blueprint px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide">
                            Action
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line bg-surface-blueprint">
                        {filteredVersions.map((v) => (
                          <tr
                            key={v.id}
                            className="bg-surface-blueprint transition-colors hover:bg-surface-sunken motion-reduce:transition-none"
                          >
                            <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs tabular-nums">#{v.versionNumber ?? '—'}</td>
                            <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs tabular-nums">{v.tag ?? '—'}</td>
                            <td className="whitespace-nowrap px-3 py-2.5">
                              <Badge variant={stateBadge(v.lifecycleState) as never} className="font-mono text-xs tabular-nums">
                                {v.lifecycleState}
                              </Badge>
                            </td>
                            <td className="px-3 py-2.5">
                              <DetectionCell dr={v.detectionResult} />
                            </td>
                            <td className="hidden whitespace-nowrap px-3 py-2.5 font-mono text-xs tabular-nums lg:table-cell">{v.lineageType ?? '—'}</td>
                            <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs tabular-nums text-ink-muted" title={v.createdAt ?? ''}>
                              {formatDate(v.createdAt) ?? '—'}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5">
                              {v.lifecycleState === 'available' ? (
                                <Link
                                  to={`/deployments?modelId=${modelId}&versionId=${v.id}${activeOrgId ? `&orgId=${activeOrgId}` : ''}`}
                                  className="inline-flex min-h-8 items-center justify-center rounded-control border border-line bg-surface px-3 py-1 font-mono text-xs tabular-nums font-medium text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom"
                                >
                                  Deploy
                                </Link>
                              ) : v.lifecycleState === 'validating' ? (
                                <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-ink">
                                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sage motion-reduce:animate-none" aria-hidden="true" /> Validating <span aria-hidden="true">·</span> {validatingElapsed}s
                                </span>
                              ) : (
                                <span className="font-mono text-xs tabular-nums text-ink-muted">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </TerminalCard>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>

      <JsonViewer data={modelQ.data} title="Raw payload" defaultCollapsed variant="reference" collapsedLabel="Diagnostics — full model JSON for debugging" />
    </div>
  )
}

function DetectionCell({ dr }: { dr: DetectionResult }) {
  if (!dr) return <span className="font-mono text-xs tabular-nums text-ink-muted">—</span>
  const hasDetails = (dr.warnings && dr.warnings.length > 0) || (dr.compatibleRuntimes && dr.compatibleRuntimes.length > 0)
  return (
    <div className="max-w-[280px] space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="secondary" className="font-mono text-xs tabular-nums">
          {dr.family ?? '—'}
        </Badge>
        <Badge variant={confidenceBadge(dr.confidence) as never} className="font-mono text-xs tabular-nums">
          {dr.confidence ?? '—'}
        </Badge>
        {typeof dr.minVramMb === 'number' && <span className="font-mono text-xs tabular-nums text-ink-muted">{dr.minVramMb} MB</span>}
      </div>
      {(dr.architecture || typeof dr.detectedVia === 'number') && (
        <div
          className="truncate font-mono text-xs tabular-nums text-ink-muted"
          title={`${dr.architecture ?? ''} ${typeof dr.detectedVia === 'number' ? `via ${dr.detectedVia}` : ''}`}
        >
          {dr.architecture && <span className="truncate">{dr.architecture}</span>}
          {dr.architecture && typeof dr.detectedVia === 'number' && (
            <span className="text-ink-muted" aria-hidden="true">
              {' '}
              ·{' '}
            </span>
          )}
          {typeof dr.detectedVia === 'number' && <span className="text-ink-muted">via {dr.detectedVia}</span>}
        </div>
      )}
      {hasDetails && (
        <details className="group">
          <summary className="cursor-pointer list-none rounded-control font-mono text-xs tabular-nums text-ink-muted underline underline-offset-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom">
            Details
          </summary>
          <div className="mt-1 space-y-1">
            {dr.warnings && dr.warnings.length > 0 && <div className="font-mono text-xs tabular-nums text-ink-muted">warnings: {dr.warnings.join(', ')}</div>}
            {dr.compatibleRuntimes && dr.compatibleRuntimes.length > 0 && (
              <div className="font-mono text-xs tabular-nums text-ink-muted">runtimes: {dr.compatibleRuntimes.map((r) => r.runtime).join(', ')}</div>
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

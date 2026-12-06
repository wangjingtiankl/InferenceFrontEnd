import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { explainError } from '@/lib/error-taxonomy'
import { modelsKeys } from '@/lib/resources/models'
import { createAdapterVersion } from '@/lib/resources/models'
import { uploadBlob, UploadError } from '@/lib/upload'
import { MAX_UPLOAD_BYTES } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { Loader2 } from 'lucide-react'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge, stateBadge } from '@/components/ui/badge'
import { BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import { ListError } from '@/components/ui/list-row'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/components/ui/toast'
import { shortId } from '@/lib/unwrap'
import { versionStateLabel } from './VersionsCard'
import type { ModelVersion } from '@/types/api'

export function AdapterUploadCard({
  modelId,
  createOpen,
  baseCandidates,
  createdVersionId,
  onCreatedVersion,
  polledVersion,
  validatingElapsed,
}: {
  modelId: string | undefined
  createOpen: boolean
  baseCandidates: ModelVersion[]
  createdVersionId: string | null
  onCreatedVersion: (id: string | null) => void
  polledVersion: ModelVersion | undefined
  validatingElapsed: number
}) {
  const { t } = useTranslation()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()

  const [files, setFiles] = useState<File[]>([])
  const [parentVersionId, setParentVersionId] = useState('')
  const [tag, setTag] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [uploadPct, setUploadPct] = useState<number | null>(null)
  const uploadAbortRef = useRef<AbortController | null>(null)

  const hasUploadActivity = busy || progress !== null || uploadPct !== null || msg !== null || err !== null || createdVersionId !== null

  async function handleUploadAdapter() {
    if (!files.length || !modelId || !activeOrgId) return
    if (!parentVersionId) {
      setErr(t('modelDetail.adapter.pickBase'))
      return
    }
    setBusy(true)
    setErr(null)
    setMsg(null)
    setProgress(t('modelDetail.progress.hashing'))
    const controller = new AbortController()
    uploadAbortRef.current = controller
    try {
      const blobs: Array<{ sha256: string; size: number; originalPath: string }> = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]!
        setUploadPct(Math.round((i / files.length) * 100))
        const { sha256 } = await uploadBlob(f, activeOrgId, {
          signal: controller.signal,
          onProgress: (p) => {
            setProgress(t(p.phase === 'hashing' ? 'modelDetail.progress.hashing' : 'modelDetail.progress.uploading'))
            setUploadPct(Math.round(((i + p.pct / 100) / files.length) * 100))
          },
        })
        blobs.push({ sha256, size: f.size, originalPath: f.name })
      }
      setUploadPct(null)

      const created = await createAdapterVersion(activeOrgId, modelId, {
        blobs,
        parentVersionId,
        tag: tag || undefined,
      })
      if (!created?.id) throw new Error(t('modelDetail.uploadFailed.createFailed'))
      onCreatedVersion(created.id)
      setMsg(t('modelDetail.progress.versionCreated'))
      setProgress(null)
      void qc.invalidateQueries({ queryKey: modelsKeys.all(activeOrgId) })
      toast({ variant: 'success', title: t('modelDetail.versionCreated.toastTitle'), description: t('modelDetail.versionCreated.toastDesc', { id: created.id.slice(0, 8) }) })
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        setMsg(t('modelDetail.progress.uploadCancelled'))
        setProgress(null)
        setUploadPct(null)
        return
      }
      const m =
        e instanceof UploadError && e.code === 'FILE_TOO_LARGE'
          ? t('modelDetail.uploadFailed.fileTooLarge', { limit: Math.round(MAX_UPLOAD_BYTES / 1024 ** 3) })
          : explainError(e, { scope: 'models', fallback: t('modelDetail.uploadFailed.toastTitle'), t }).message
      setErr(m)
      setProgress(null)
      setUploadPct(null)
      toast({ variant: 'error', title: t('modelDetail.uploadFailed.toastTitle'), description: m })
    } finally {
      setBusy(false)
      uploadAbortRef.current = null
    }
  }

  return (
          <BlueprintGridCell className="bg-enterprise-surface p-0">
            <TerminalCard
              title={t('modelDetail.adapter.title')}
              subtitle={t('modelDetail.adapter.subtitle')}
              className="rounded-none border-0 shadow-none"
              padded={false}
            >
              {createOpen || hasUploadActivity ? (
              <div id="model-version-create" className="space-y-4 p-4">
                {createOpen ? (
                <>
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="adapter-file" className="text-xs tabular-nums">
                      {t('modelDetail.adapter.fileLabel')}
                    </Label>
                    <Input
                      id="adapter-file"
                      type="file"
                      accept=".safetensors,.bin,.pt,.json"
                      multiple
                      aria-describedby="adapter-help"
                      onChange={(e) => setFiles(e.target.files ? Array.from(e.target.files) : [])}
                      className="rounded-none font-mono text-xs tabular-nums"
                    />
                    <p id="adapter-help" className="text-xs tabular-nums leading-none text-enterprise-muted">
                      {t('modelDetail.adapter.fileHelp')}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="adapter-base" className="text-xs tabular-nums">
                      {t('modelDetail.adapter.baseLabel')}
                    </Label>
                    <Select
                      id="adapter-base"
                      value={parentVersionId}
                      onChange={(e) => setParentVersionId(e.target.value)}
                      aria-describedby="adapter-base-help"
                      className="h-9 rounded-none border-enterprise-border bg-enterprise-surface font-mono text-xs text-enterprise-text focus-visible:ring-enterprise-indigo"
                    >
                      <option value="">{t('modelDetail.adapter.basePlaceholder')}</option>
                      {baseCandidates.map((v) => (
                        <option key={v.id} value={v.id}>
                          {shortId(v.id)}{v.tag ? ` · ${v.tag}` : ''}
                        </option>
                      ))}
                    </Select>
                    <p id="adapter-base-help" className="text-xs tabular-nums leading-none text-enterprise-muted">
                      {t('modelDetail.adapter.baseHelp')}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="adapter-tag" className="text-xs tabular-nums">
                      {t('modelDetail.adapter.tagLabel')}
                    </Label>
                    <Input
                      id="adapter-tag"
                      value={tag}
                      onChange={(e) => setTag(e.target.value)}
                      placeholder={t('modelDetail.adapter.tagPlaceholder')}
                      className="rounded-none font-mono text-xs tabular-nums"
                    />
                    <p className="text-xs tabular-nums leading-none text-enterprise-muted">{t('modelDetail.adapter.tagHelp')}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button onClick={handleUploadAdapter} loading={busy} disabled={!files.length || !parentVersionId} className="rounded-full">
                    {t('modelDetail.adapter.submit')}
                  </Button>
                  <span className="text-xs tabular-nums text-enterprise-muted">{t('modelDetail.adapter.hint')}</span>
                </div>
                </>
                ) : null}

                <div aria-live="polite" className="space-y-2">
                  {progress && (
                    <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-2 text-xs tabular-nums text-enterprise-text">{progress}</div>
                  )}
                  {uploadPct !== null && (
                    <div className="flex items-center gap-3 rounded-none border border-enterprise-border bg-enterprise-surface p-2">
                      <div
                        className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-enterprise-border-subtle"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={uploadPct}
                        aria-label={t('modelDetail.progress.uploading')}
                      >
                        <div className="h-full bg-enterprise-indigo motion-transition-fast" style={{ width: `${uploadPct}%` }} />
                      </div>
                      <span className="w-12 shrink-0 text-right font-mono text-xs tabular-nums text-enterprise-text">{uploadPct}%</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 shrink-0 rounded-full px-3 text-xs"
                        onClick={() => uploadAbortRef.current?.abort()}
                      >
                        {t('modelDetail.progress.cancel')}
                      </Button>
                    </div>
                  )}
                  {msg && <div className="rounded-none border border-enterprise-indigo/20 bg-enterprise-indigo/10 p-3 text-xs tabular-nums text-enterprise-text">{msg}</div>}
                  {err && <ListError message={err} />}
                </div>

                {polledVersion && polledVersion.lifecycleState === 'validating' && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface px-3 py-2 text-xs tabular-nums font-medium text-enterprise-text"
                  >
                    <span className="h-1.5 w-1.5 shrink-0 motion-safe:animate-pulse motion-reduce:animate-none rounded-full bg-enterprise-success" aria-hidden="true" />
                    <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    <Badge variant={stateBadge('validating')} className="font-mono text-xs tabular-nums">
                      {t('modelDetail.validation.validating')}
                    </Badge>
                    <span aria-hidden="true">→</span>
                    <Badge variant="outline" className="font-mono text-xs tabular-nums">
                      {t('modelDetail.validation.available')}
                    </Badge>
                    <span>
                      {t('modelDetail.versions.validatingWithSeconds', { seconds: validatingElapsed })}<span aria-hidden="true"> · </span>{t('modelDetail.validation.usuallyUnder')}
                    </span>
                  </div>
                )}
                {polledVersion && polledVersion.lifecycleState !== 'validating' && createdVersionId && (
                  <div className="flex flex-wrap items-center gap-2 rounded-none border border-enterprise-indigo/20 bg-enterprise-indigo/10 p-2 text-xs tabular-nums font-medium text-enterprise-text">
                    <Badge variant={stateBadge(polledVersion.lifecycleState)} className="font-mono text-xs tabular-nums" title={polledVersion.lifecycleState}>
                      {versionStateLabel(polledVersion.lifecycleState, t)}
                    </Badge>
                    <span className="hidden sm:inline">
                      {polledVersion.lifecycleState === 'available'
                        ? t('modelDetail.validation.availableReady')
                        : polledVersion.lifecycleState === 'failed'
                          ? t('modelDetail.validation.failedCheck')
                          : t('modelDetail.validation.validatingToAvailable')}
                    </span>
                    {polledVersion.lifecycleState === 'available' ? (
                      <Link
                        to={`/deployments?modelId=${modelId}&versionId=${polledVersion.id}`}
                        className="ml-auto inline-flex min-h-8 items-center justify-center rounded-full border border-enterprise-indigo/20 bg-enterprise-surface px-3 py-1 text-xs tabular-nums font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                      >
                        {t('modelDetail.validation.deployThis')}
                      </Link>
                    ) : null}
                  </div>
                )}

              </div>
              ) : null}
            </TerminalCard>
          </BlueprintGridCell>
  )
}

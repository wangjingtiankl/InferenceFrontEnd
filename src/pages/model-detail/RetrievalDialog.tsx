// 版本文件取回弹层 —— gh #198 那条租户侧出口的 UI。清单一次拉取，逐文件另存。
// 为什么不是「一行直链」：a[download] 只在同源 Blob URL 上生效，而 originalPath（上传时
// 的路径名）是这条出口唯一的可读文件名 —— 后端签不出 response-content-disposition，对象
// 本体叫 blobs/{sha256}。所以这里必须走 @/lib/presign-download，文件名才算真的落对。
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatApiError } from '@/lib/api'
import { formatBytes } from '@/lib/format'
import { useOrgQuery } from '@/lib/queries'
import { artifactsKeys, fetchManifestFiles, type VersionFile } from '@/lib/resources/artifacts'
import { PresignDownloadError, downloadPresignedBlob } from '@/lib/presign-download'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { CopyableId } from '@/components/CopyableId'
import { ListError, ListSkeleton } from '@/components/ui/list-row'
import { useToast } from '@/components/ui/toast'
import { X } from 'lucide-react'

export function RetrievalDialog({
  onClose,
  modelId,
  versionId,
  versionLabel,
}: {
  onClose: () => void
  modelId: string
  versionId: string
  versionLabel: string
}) {
  const { t } = useTranslation()
  const { toast } = useToast()
  const closeRef = useRef<HTMLButtonElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [allRunning, setAllRunning] = useState(false)
  const [done, setDone] = useState(0)

  // 调用方按需挂载本组件（`retrievalFor &&` 才渲染），所以这里不写 open 分支：清单一次拉，
  // 关掉即卸载。
  const filesQ = useOrgQuery(artifactsKeys.manifestFiles(modelId, versionId), (orgId) => fetchManifestFiles(orgId, modelId, versionId))

  // 卸载即掐掉在飞的下载：GB 级对象继续在后台读，用户既看不见也停不下来。不复位 busy ——
  // saveFile 的 finally 在 AbortError 分支同样会清。
  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  function describeError(e: unknown): string {
    if (e instanceof PresignDownloadError && e.code === 'PRESIGN_NETWORK') return t('modelDetail.versions.retrieve.networkHint')
    return formatApiError(e, t('modelDetail.versions.retrieve.failed'))
  }

  /** 取回一个文件；返回是否成功 —— 「全部下载」的循环要在第一次失败时停下。 */
  async function saveFile(f: VersionFile): Promise<boolean> {
    const controller = new AbortController()
    abortRef.current = controller
    setBusy(f.sha256)
    try {
      await downloadPresignedBlob(f.url, f.originalPath, { signal: controller.signal })
      return true
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false
      toast({ variant: 'error', title: t('modelDetail.versions.retrieve.failed'), description: describeError(e) })
      return false
    } finally {
      abortRef.current = null
      setBusy(null)
    }
  }

  async function saveAll(files: VersionFile[]) {
    setAllRunning(true)
    setDone(0)
    let ok = 0
    for (const f of files) {
      if (await saveFile(f)) {
        ok += 1
        setDone(ok)
      } else break
    }
    setAllRunning(false)
    if (ok > 0) toast({ variant: 'success', title: t('modelDetail.versions.retrieve.doneTitle', { count: ok }) })
  }

  const files = filesQ.data?.files ?? []
  const minutes = filesQ.data ? Math.max(1, Math.round(filesQ.data.expiresInSec / 60)) : 0

  return (
    <Modal
      open
      onClose={onClose}
      labelledBy="retrieval-title"
      initialFocusRef={closeRef}
      overlayClassName="motion-reduce:transition-none"
      backdropClassName="bg-black/70"
      className="w-full max-w-xl border border-enterprise-border bg-enterprise-bg"
    >
      <div className="flex h-11 items-center justify-between gap-2 border-b border-enterprise-border px-4">
        <h2 id="retrieval-title" className="truncate font-mono text-sm font-semibold text-enterprise-text">
          {t('modelDetail.versions.retrieve.title', { version: versionLabel })}
        </h2>
        <IconButton
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="text-enterprise-muted hover:text-enterprise-text focus-visible:ring-enterprise-indigo"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </IconButton>
      </div>

      <div className="p-4">
        <p className="text-xs leading-5 text-enterprise-muted">{t('modelDetail.versions.retrieve.desc')}</p>

        {filesQ.isLoading ? (
          <ListSkeleton count={2} className="mt-4" />
        ) : filesQ.isError ? (
          <ListError className="mt-4" message={formatApiError(filesQ.error, t('modelDetail.versions.retrieve.failed'))} onRetry={() => void filesQ.refetch()} />
        ) : files.length === 0 ? (
          <p className="mt-4 border border-enterprise-border bg-enterprise-surface px-3 py-2 text-xs text-enterprise-muted">
            {t('modelDetail.versions.retrieve.empty')}
          </p>
        ) : (
          <>
            <p className="mt-3 font-mono text-xs tabular-nums text-enterprise-subtle">{t('modelDetail.versions.retrieve.expires', { minutes })}</p>
            <ul className="mt-2">
              {files.map((f) => (
                <li key={f.sha256} className="flex items-center justify-between gap-3 border-b border-enterprise-border py-2.5 last:border-b-0">
                  <div className="min-w-0">
                    <div className="truncate font-mono text-xs text-enterprise-text" title={f.originalPath}>
                      {f.originalPath}
                    </div>
                    <div className="mt-1 flex items-center gap-3 text-xs tabular-nums text-enterprise-muted">
                      <span>{formatBytes(f.size)}</span>
                      <CopyableId value={f.sha256} len={10} />
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    loading={busy === f.sha256}
                    disabled={busy !== null || allRunning}
                    onClick={() => void saveFile(f)}
                  >
                    {t('modelDetail.versions.retrieve.file')}
                  </Button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-enterprise-border px-4 py-3">
        <span className="min-w-0 truncate font-mono text-xs tabular-nums text-enterprise-muted" role="status">
          {allRunning ? t('modelDetail.versions.retrieve.downloading', { done, total: files.length }) : ''}
        </span>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={files.length === 0 || filesQ.isLoading || filesQ.isError || busy !== null}
            loading={allRunning}
            onClick={() => void saveAll(files)}
          >
            {t('modelDetail.versions.retrieve.downloadAll', { count: files.length })}
          </Button>
          <Button size="sm" variant="ghost" onClick={onClose}>
            {t('common.close')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

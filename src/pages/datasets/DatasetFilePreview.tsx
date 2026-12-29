import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, AlertCircle, AlertTriangle } from 'lucide-react'
import type { Dataset } from '@/types/api'
import { analyzeCsvLines, analyzeJsonlLines, splitCompleteLines } from './datasetPreview'

type PreviewState = {
  lines: string[]
  analyzed: number
  invalidLine: number | null
  missingFields: number
  inconclusive: boolean
  wholeFile: boolean
}

const CHUNK_BYTES = 65536
const MAX_PREVIEW_BYTES = 8 * CHUNK_BYTES
const DISPLAY_ROWS = 5

async function readSample(file: File, cancelled: () => boolean): Promise<{ lines: string[]; wholeFile: boolean } | null> {
  let text = ''
  let offset = 0
  let lines: string[] = []
  while (offset < file.size && offset < MAX_PREVIEW_BYTES) {
    const chunk = await file.slice(offset, Math.min(offset + CHUNK_BYTES, file.size)).text()
    if (cancelled()) return null
    text += chunk
    offset = Math.min(offset + CHUNK_BYTES, file.size)
    lines = splitCompleteLines(text, offset >= file.size)
    if (lines.length >= DISPLAY_ROWS) break
  }
  return { lines, wholeFile: offset >= file.size }
}

export function DatasetFilePreview({
  file,
  format,
  onSampleInvalidChange,
}: {
  file: File | null
  format: Dataset['format']
  onSampleInvalidChange?: (invalid: boolean) => void
}) {
  const { t } = useTranslation()
  const [preview, setPreview] = useState<PreviewState | null>(null)

  useEffect(() => {
    if (!file || (format !== 'jsonl' && format !== 'csv')) {
      // oxlint-disable-next-line react/set-state-in-effect -- clearing preview when file or format is cleared
      setPreview(null)
      onSampleInvalidChange?.(false)
      return
    }
    let cancelled = false
    void readSample(file, () => cancelled).then((sample) => {
      if (cancelled || !sample) return
      const analysis = format === 'jsonl' ? analyzeJsonlLines(sample.lines) : analyzeCsvLines(sample.lines)
      const inconclusive = sample.lines.length === 0 && file.size > 0
      setPreview({
        lines: sample.lines.slice(0, DISPLAY_ROWS),
        analyzed: sample.lines.length,
        invalidLine: analysis.invalidLine,
        missingFields: analysis.missingFields,
        inconclusive,
        wholeFile: sample.wholeFile,
      })
      onSampleInvalidChange?.(!inconclusive && (analysis.invalidLine !== null || analysis.missingFields > 0))
    })
    return () => {
      cancelled = true
    }
  }, [file, format, onSampleInvalidChange])

  if (!preview) return null
  if (preview.inconclusive) {
    return (
      <div className="space-y-1.5 border border-enterprise-border bg-enterprise-bg p-3 text-xs">
        <p className="flex items-center gap-1 text-enterprise-muted">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t('consoleUx.datasets.previewTooLong')}
        </p>
      </div>
    )
  }
  if (preview.lines.length === 0) return null

  const sampleInvalid = preview.invalidLine !== null || preview.missingFields > 0

  return (
    <div className="space-y-1.5 border border-enterprise-border bg-enterprise-bg p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-enterprise-text">
          {t('consoleUx.datasets.previewTitle', { count: preview.lines.length })}
        </span>
        {preview.invalidLine ? (
          <span className="inline-flex items-center gap-1 text-enterprise-danger">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {t('consoleUx.datasets.previewInvalid', { line: preview.invalidLine })}
          </span>
        ) : preview.missingFields > 0 ? (
          <span className="inline-flex items-center gap-1 text-enterprise-warning">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {t('consoleUx.datasets.previewMissingFields', { count: preview.missingFields })}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-enterprise-success">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {t('consoleUx.datasets.previewValid')}
          </span>
        )}
      </div>
      <pre className="max-h-28 overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-4 text-enterprise-muted">
        {preview.lines.join('\n')}
      </pre>
      <p className="leading-4 text-enterprise-muted">
        {preview.wholeFile
          ? t('consoleUx.datasets.previewCheckedAll', { count: preview.analyzed })
          : t('consoleUx.datasets.previewScope')}
      </p>
      {sampleInvalid ? (
        <p className="leading-4 text-enterprise-danger">{t('consoleUx.datasets.previewInvalidBlock')}</p>
      ) : null}
    </div>
  )
}

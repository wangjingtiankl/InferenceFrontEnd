import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, AlertCircle } from 'lucide-react'
import type { Dataset } from '@/types/api'

type PreviewState = {
  lines: string[]
  invalidLine: number | null
}

export function DatasetFilePreview({ file, format }: { file: File | null; format: Dataset['format'] }) {
  const { t } = useTranslation()
  const [preview, setPreview] = useState<PreviewState | null>(null)

  useEffect(() => {
    if (!file || (format !== 'jsonl' && format !== 'csv')) {
      // oxlint-disable-next-line react/set-state-in-effect -- clearing preview when file or format is cleared
      setPreview(null)
      return
    }
    let cancelled = false
    const slice = file.slice(0, 8192)
    void slice.text().then((text) => {
      if (cancelled) return
      const rawLines = text.split(/\r?\n/).filter((l) => l.trim().length > 0).slice(0, 3)
      let invalidLine: number | null = null
      if (format === 'jsonl') {
        for (let i = 0; i < rawLines.length; i++) {
          try {
            JSON.parse(rawLines[i] ?? '')
          } catch {
            invalidLine = i + 1
            break
          }
        }
      }
      setPreview({ lines: rawLines, invalidLine })
    })
    return () => {
      cancelled = true
    }
  }, [file, format])

  if (!preview || preview.lines.length === 0) return null

  return (
    <div className="space-y-1.5 border border-enterprise-border bg-enterprise-bg p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-enterprise-text">
          {t('consoleUx.datasets.previewTitle', { count: preview.lines.length })}
        </span>
        {format === 'jsonl' ? (
          preview.invalidLine ? (
            <span className="inline-flex items-center gap-1 text-enterprise-danger">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t('consoleUx.datasets.previewInvalid', { line: preview.invalidLine })}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-enterprise-success">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t('consoleUx.datasets.previewValid')}
            </span>
          )
        ) : null}
      </div>
      <pre className="max-h-28 overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-4 text-enterprise-muted">
        {preview.lines.join('\n')}
      </pre>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, AlertCircle, AlertTriangle } from 'lucide-react'
import type { Dataset } from '@/types/api'

type PreviewState = {
  lines: string[]
  sampled: number
  invalidLine: number | null
  missingFields: number
}

const PREVIEW_SLICE_BYTES = 65536
const PREVIEW_ROWS = 5

function hasTextFields(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  const row = value as Record<string, unknown>
  return (
    typeof row.input === 'string' &&
    row.input.trim().length > 0 &&
    typeof row.output === 'string' &&
    row.output.trim().length > 0
  )
}

function analyzeCsv(lines: string[]): { invalidLine: number | null; missingFields: number } {
  const header = (lines[0] ?? '')
    .split(',')
    .map((col) => col.trim().replace(/^"|"$/g, '').toLowerCase())
  const missingFields = header.includes('input') && header.includes('output') ? 0 : 1
  return { invalidLine: null, missingFields }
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
    const slice = file.slice(0, PREVIEW_SLICE_BYTES)
    void slice.text().then((text) => {
      if (cancelled) return
      const completeText =
        file.size > PREVIEW_SLICE_BYTES && !text.endsWith('\n') ? text.slice(0, text.lastIndexOf('\n') + 1) : text
      const rawLines = completeText.split(/\r?\n/).filter((l) => l.trim().length > 0).slice(0, PREVIEW_ROWS)
      let invalidLine: number | null = null
      let missingFields = 0
      if (format === 'jsonl') {
        for (let i = 0; i < rawLines.length; i++) {
          let parsed: unknown
          try {
            parsed = JSON.parse(rawLines[i] ?? '')
          } catch {
            if (invalidLine === null) invalidLine = i + 1
            continue
          }
          if (!hasTextFields(parsed)) missingFields += 1
        }
      } else {
        const csv = analyzeCsv(rawLines)
        invalidLine = csv.invalidLine
        missingFields = csv.missingFields
      }
      setPreview({ lines: rawLines, sampled: rawLines.length, invalidLine, missingFields })
      onSampleInvalidChange?.(invalidLine !== null || missingFields > 0)
    })
    return () => {
      cancelled = true
    }
  }, [file, format, onSampleInvalidChange])

  if (!preview || preview.lines.length === 0) return null

  const sampleInvalid = preview.invalidLine !== null || preview.missingFields > 0

  return (
    <div className="space-y-1.5 border border-enterprise-border bg-enterprise-bg p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-enterprise-text">
          {t('consoleUx.datasets.previewTitle', { count: preview.sampled })}
        </span>
        {format === 'jsonl' ? (
          preview.invalidLine ? (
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
          )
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
      <p className="leading-4 text-enterprise-muted">{t('consoleUx.datasets.previewScope')}</p>
      {sampleInvalid ? (
        <p className="leading-4 text-enterprise-danger">{t('consoleUx.datasets.previewInvalidBlock')}</p>
      ) : null}
    </div>
  )
}

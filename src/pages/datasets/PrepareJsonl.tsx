import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { formatJsonCompact } from '@/lib/format'
import { Select, Textarea } from '@/components/ui/input'

import { MAX_PREVIEW_BYTES } from './datasetPreview'
const MAX_ROWS = 10000

type Source = { text: string; partial: boolean }

async function sample(file: File): Promise<Source> {
  const raw = await file.slice(0, MAX_PREVIEW_BYTES).text()
  const truncated = file.size > MAX_PREVIEW_BYTES
  const end = truncated ? Math.max(0, raw.lastIndexOf('\n')) : raw.length
  const text = raw.slice(0, end)
  let start = 0
  for (let n = 0; n < MAX_ROWS; n++) {
    const next = text.indexOf('\n', start)
    if (next < 0) return { text, partial: truncated }
    start = next + 1
  }
  return { text: text.slice(0, start), partial: truncated || start < text.length }
}

function parse(text: string) {
  const fields = new Set(['input', 'output'])
  const rows: { line: number; data: Record<string, unknown> }[] = []
  text.split('\n').forEach((line, i) => {
    if (!line.trim()) return
    let data: Record<string, unknown> = {}
    try {
      const raw = JSON.parse(line)
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) data = raw
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
    }
    for (const field of Object.keys(data)) if (typeof data[field] === 'string' && fields.size < 64) fields.add(field)
    rows.push({ line: i + 1, data })
  })
  return { fields: Array.from(fields), rows }
}

export function PrepareJsonl({ file, apply }: { file: File; apply: (file: File) => void }) {
  const { t } = useTranslation()
  const [source, setSource] = useState<Source>()
  const [failed, setFailed] = useState(false)
  const [input, setInput] = useState('input')
  const [output, setOutput] = useState('output')
  const [compare, setCompare] = useState<Source>()
  const [other, setOther] = useState<File>()
  useEffect(() => {
    let aborted = false
    void sample(file).then(data => { if (!aborted) setSource(data) }, () => { if (!aborted) setFailed(true) })
    return () => { aborted = true }
  }, [file])
  useEffect(() => {
    if (!other) return
    let aborted = false
    void sample(other).then(data => { if (!aborted) setCompare(data) }, () => { if (!aborted) setFailed(true) })
    return () => { aborted = true }
  }, [other])
  const { rows, fields } = useMemo(() => parse(source?.text ?? ''), [source])
  const comparison = useMemo(() => {
    if (!compare) return null
    const values = parse(compare.text).rows.map(({ data }) => data.input).filter((v): v is string => typeof v === 'string' && !!v.trim())
    return { inputs: new Set(values.map(v => v.trim())), total: values.length }
  }, [compare])
  if (failed) return <p role="alert">{t('studio.readFailed')}</p>
  if (!source) return <p>{t('common.loading')}</p>
  const unique = new Map<string, string>()
  const bad: number[] = [], duplicates: number[] = [], conflicts: number[] = [], matches: number[] = []
  let longest = 0
  for (const { line, data } of rows) {
    const a = data[input], b = data[output]
    if (input === output || typeof a !== 'string' || typeof b !== 'string' || !a.trim() || !b.trim()) { bad.push(line); continue }
    if (comparison?.inputs.has(a.trim())) matches.push(line)
    if (unique.has(a)) {
      if (unique.get(a) === b) duplicates.push(line)
      else conflicts.push(line)
    } else unique.set(a, b)
    longest = Math.max(longest, a.length + b.length)
  }
  function prepare(download: boolean) {
    const lines = Array.from(unique, ([input, output]) => formatJsonCompact({ input, output }) + '\n')
    const result = new File(lines, `${file.name.replace(/\.jsonl$/i, '')}-clean.jsonl`, { type: 'application/x-ndjson' })
    if (!download) return apply(result)
    const a = document.createElement('a')
    a.download = result.name
    a.href = URL.createObjectURL(result)
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const blocked = source.partial || input === output || !!bad.length || !!conflicts.length || !unique.size
  const numbers = (lines: number[]) => `${lines.length}${lines.length ? ` · #${lines.slice(0, 8).join(', #')}${lines.length > 8 ? '…' : ''}` : ''}`
  return <div className="space-y-3 rounded-control border border-enterprise-border p-4 text-sm">
    <h3 className="font-semibold">{t('studio.quality')} · {source.partial ? t('studio.partial') : t('studio.complete')}</h3>
    <div className="grid grid-cols-2 gap-3">
      <label>{t('eval.report.input')}<Select aria-label={t('eval.report.input')} value={input} onChange={e => setInput(e.target.value)}>{fields.map(f => <option key={f}>{f}</option>)}</Select></label>
      <label>{t('eval.report.expected')}<Select aria-label={t('eval.report.expected')} value={output} onChange={e => setOutput(e.target.value)}>{fields.map(f => <option key={f}>{f}</option>)}</Select></label>
    </div>
    <div role="status" className="space-y-1 text-xs">
      <p>{t('studio.rows', { total: rows.length, unique: unique.size, longest })}</p>
      <p className={bad.length || conflicts.length ? 'text-enterprise-danger' : ''}>{t('studio.invalid')} {numbers(bad)} · {t('studio.conflict')} {numbers(conflicts)}</p>
      <p>{t('studio.duplicates')} {numbers(duplicates)}</p>
    </div>
    <label className="block text-xs">{t('studio.cross')}<input type="file" className="mt-2 block w-full" accept=".jsonl" onChange={e => { setCompare(undefined); setOther(e.target.files?.[0]) }} /></label>
    {comparison && <p role="status">{t('studio.hits', { matched: numbers(matches), total: comparison.total })} · {compare?.partial || source.partial ? t('studio.partial') : t('studio.complete')}</p>}
    {!source.partial && <details><summary className="cursor-pointer text-enterprise-indigo">{t('studio.edit')}</summary>
      <Textarea rows={7} className="mt-2 font-mono" aria-label={t('studio.edit')} value={source.text} onChange={e => setSource({ ...source, text: e.target.value })} />
    </details>}
    <p className="text-xs text-enterprise-muted">{t('studio.cleanNote')}</p>
    <div className="flex flex-wrap gap-2"><Button type="button" size="sm" disabled={blocked} onClick={() => prepare(false)}>{t('studio.apply')}</Button>
      <Button type="button" size="sm" variant="outline" disabled={blocked} onClick={() => prepare(true)}>{t('studio.download')}</Button></div>
  </div>
}

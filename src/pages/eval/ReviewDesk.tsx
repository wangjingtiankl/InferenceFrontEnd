import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Button } from '@/components/ui/button'
import { readPreference, writePreference } from '@/lib/preferences'
import { reviewKey } from '@/lib/storageKeys'
import { formatJsonCompact } from '@/lib/format'
import type { ExampleDiffRow } from './ExampleDiffDrawer'
import { classifyExample } from './exampleVerdict'

const choices = ['critical', 'labelError', 'acceptable'] as const
type Mark = typeof choices[number]
type Marks = Partial<Record<number, Mark>>

export function readMarks(org: string, run: string): Marks {
  const saved = readPreference(reviewKey(org, run))
  if (!saved) return {}
  try {
    const value = JSON.parse(saved)
    const marks: Marks = {}
    for (const [i, entry] of Object.entries(value)) {
      const mark = choices.find(m => m === entry)
      if (mark && /^\d+$/.test(i)) marks[Number(i)] = mark
    }
    return marks
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) return {}
    throw error
  }
}

export function reviewNotes(marks: Marks, rows: ExampleDiffRow[], dataset: string, t: TFunction) {
  const lines = rows.flatMap(row => {
    const mark = marks[row.index]
    const verdict = classifyExample(row.candidate.score, row.base?.score)
    if (!mark && verdict !== 'regressed') return []
    return [`- #${row.index} · ${row.base ? t(`eval.report.verdict.${verdict}`) : t('eval.outcome.single')} · ${mark ? t(`studio.${mark}`) : t('studio.pending')}`]
  })
  return lines.length ? `\n\n## ${t('studio.review')} · ${dataset}\n\n${t('studio.caution')}\n\n${lines.join('\n')}\n` : ''
}

export function ReviewDesk({ orgId, runId, rows, selected, position, select, inspect, onMarksChange }: {
  orgId: string; runId: string; rows: ExampleDiffRow[]; selected?: ExampleDiffRow; position: number
  select: (index: number) => void; inspect: (index: number) => void
  onMarksChange?: () => void
}) {
  const { t } = useTranslation()
  const [marks, setMarks] = useState(() => readMarks(orgId, runId))
  const [failed, setFailed] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  if (!selected) return <p>{t('common.noData')}</p>
  const { index, input, expected, base, candidate } = selected
  const move = (next: number) => {
    select(next)
    list.current?.children[next]?.scrollIntoView?.({ block: 'nearest' })
  }
  function mark(value: Mark) {
    const next = { ...marks }
    if (next[index] === value) delete next[index]
    else next[index] = value
    const saved = writePreference(reviewKey(orgId, runId), formatJsonCompact(next))
    setFailed(!saved.ok)
    if (saved.ok) { setMarks(next); onMarksChange?.() }
  }
  const pending = rows.filter(r => !marks[r.index]).length
  const nextPending = rows.findIndex((row, i) => i > position && !marks[row.index])
  return <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(12rem,28%)_minmax(0,1fr)]">
    <div className="min-w-0">
      <p className="mb-2 text-sm font-semibold" aria-live="polite">{t('studio.progress', { done: rows.length - pending, total: rows.length })}</p>
      <div ref={list} className="max-h-56 divide-y divide-enterprise-border overflow-auto rounded-control border border-enterprise-border lg:max-h-[31rem]">
        {rows.map((row, i) => {
          const tag = marks[row.index]
          return <button key={row.index} type="button" title={row.input} aria-pressed={i === position} onClick={() => select(i)} className="block w-full px-3 py-3 text-left text-sm hover:bg-enterprise-raised aria-pressed:bg-enterprise-raised aria-pressed:text-enterprise-indigo focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-enterprise-indigo">
            <span className="flex justify-between gap-1 text-xs"><b>#{row.index}</b>{tag ? t(`studio.${tag}`) : row.base ? t(`eval.report.verdict.${classifyExample(row.candidate.score, row.base.score)}`) : row.candidate.score === 1 ? '✓ 1' : '✗ 0'}</span>
            <span className="mt-1 block truncate">{row.input}</span>
          </button>
        })}
      </div>
    </div>
    <div className="eval-example min-w-0 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 aria-live="polite" className="mr-auto font-semibold">{t('eval.report.selectedTitle', { index })} · {position + 1} / {rows.length}</h3>
        <Button size="sm" variant="outline" disabled={!position} onClick={() => move(position - 1)}>{t('consoleUx.eval.prevExample')}</Button>
        <Button size="sm" variant="outline" disabled={position === rows.length - 1} onClick={() => move(position + 1)}>{t('consoleUx.eval.nextExample')}</Button>
        <Button size="sm" variant="secondary" onClick={() => inspect(position)}>{t('consoleUx.eval.inspectRow')}</Button>
      </div>
      <div className="rounded-control bg-enterprise-bg p-4 text-sm">
        <b>{t('eval.report.input')}</b><p className="my-2 max-h-44 overflow-auto whitespace-pre-wrap break-words">{input}</p>
        <b>{t('eval.report.expected')}</b><p className="mt-2 max-h-44 overflow-auto whitespace-pre-wrap break-words">{expected}</p>
      </div>
      <div className={base ? 'grid gap-3 md:grid-cols-2' : ''}>
        {[base, candidate].map((answer, i) => answer && <div key={i} className="min-w-0 rounded-control border border-enterprise-border p-4 text-sm">
          <b>{i ? t('eval.report.candidateActual') : t('eval.report.baseActual')}</b>
          <span className={answer.score === 1 ? 'ml-2 text-enterprise-success' : 'ml-2 text-enterprise-danger'}>{answer.score === 1 ? '✓ 1' : '✗ 0'}</span>
          <p className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words">{answer.actual || t('eval.report.emptyActual')}</p>
        </div>)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {choices.map(value => <Button key={value} size="sm" variant={marks[index] === value ? 'default' : 'outline'} aria-pressed={marks[index] === value} onClick={() => mark(value)}>{t(`studio.${value}`)}</Button>)}
        {pending > 0 && <Button variant="secondary" size="sm" onClick={() => move(nextPending < 0 ? rows.findIndex(r => !marks[r.index]) : nextPending)}>{t('studio.nextPending')}</Button>}
      </div>
      <p role="status" className="text-xs text-enterprise-muted">{failed ? t('studio.saveError') : t('studio.local')}</p>
    </div>
  </div>
}

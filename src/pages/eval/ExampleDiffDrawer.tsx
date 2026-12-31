import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SlideOverDrawer } from '@/components/ui/drawer'
import type { EvalExampleScore } from '@/types/api'
import { classifyExample } from './exampleVerdict'

export type ExampleDiffRow = {
  index: number
  input: string
  expected: string
  candidate: EvalExampleScore
  base: EvalExampleScore | undefined
}

export function ExampleDiffDrawer({
  rows,
  activePos,
  onSelectPos,
  onClose,
}: {
  rows: ExampleDiffRow[]
  activePos: number | null
  onSelectPos: (pos: number) => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const open = activePos !== null && activePos >= 0 && activePos < rows.length
  const row = open ? rows[activePos]! : null
  const hasPrev = open && activePos > 0
  const hasNext = open && activePos < rows.length - 1

  useEffect(() => {
    if (!open || activePos === null) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        if (activePos! > 0) {
          e.preventDefault()
          onSelectPos(activePos! - 1)
        }
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        if (activePos! < rows.length - 1) {
          e.preventDefault()
          onSelectPos(activePos! + 1)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, activePos, rows.length, onSelectPos])

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      size="xl"
      title={row ? t('consoleUx.eval.drawerTitle', { index: row.index }) : ''}
      subtitle={
        open && activePos !== null ? (
          <span className="font-mono tabular-nums">
            {activePos + 1} / {rows.length} · {t('consoleUx.eval.drawerNavHint')}
          </span>
        ) : undefined
      }
      footer={
        <>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!hasPrev}
              onClick={() => hasPrev && activePos !== null && onSelectPos(activePos - 1)}
              className="gap-1"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {t('consoleUx.eval.prevExample')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!hasNext}
              onClick={() => hasNext && activePos !== null && onSelectPos(activePos + 1)}
              className="gap-1"
            >
              {t('consoleUx.eval.nextExample')}
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={onClose}>
            {t('common.close')}
          </Button>
        </>
      }
    >
      {row ? (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="font-mono text-eyebrow uppercase text-enterprise-subtle">{t('eval.report.input')}</p>
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words border border-enterprise-border bg-enterprise-surface p-3 font-mono text-xs leading-5 text-enterprise-text">
              {row.input}
            </pre>
          </div>

          <div className="space-y-1.5">
            <p className="font-mono text-eyebrow uppercase text-enterprise-subtle">{t('eval.report.expected')}</p>
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words border border-enterprise-border bg-enterprise-surface p-3 font-mono text-xs leading-5 text-enterprise-muted">
              {row.expected}
            </pre>
          </div>

          <div className={`grid gap-4 ${row.base ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
            <div className="space-y-2 border border-enterprise-border bg-enterprise-surface p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-enterprise-text">{t('eval.report.candidateLeg')}</span>
                {row.base ? (
                  (() => {
                    const verdict = classifyExample(row.candidate.score, row.base.score)
                    return (
                      <Badge variant={verdict === 'improved' ? 'success' : verdict === 'regressed' ? 'danger' : 'secondary'} className="text-xs">
                        {t(`eval.report.verdict.${verdict}`)}
                      </Badge>
                    )
                  })()
                ) : null}
                <Badge variant={row.candidate.score === 1 ? 'success' : 'danger'} className="font-mono text-xs">
                  {row.candidate.score === 1 ? '✓ 1' : '✗ 0'}
                </Badge>
              </div>
              <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words border border-enterprise-border bg-enterprise-terminal p-3 font-mono text-xs leading-5 text-white">
                {row.candidate.actual || t('eval.report.emptyActual')}
              </pre>
              {row.candidate.detail ? (
                <p className="border-t border-enterprise-border pt-2 text-xs leading-5 text-enterprise-muted">
                  {row.candidate.detail}
                </p>
              ) : null}
            </div>

            {row.base ? (
              <div className="space-y-2 border border-enterprise-border bg-enterprise-surface p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-enterprise-text">{t('eval.report.baseLeg')}</span>
                  <Badge variant={row.base.score === 1 ? 'success' : 'danger'} className="font-mono text-xs">
                    {row.base.score === 1 ? '✓ 1' : '✗ 0'}
                  </Badge>
                </div>
                <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words border border-enterprise-border bg-enterprise-terminal p-3 font-mono text-xs leading-5 text-white">
                  {row.base.actual || t('eval.report.emptyActual')}
                </pre>
                {row.base.detail ? (
                  <p className="border-t border-enterprise-border pt-2 text-xs leading-5 text-enterprise-muted">
                    {row.base.detail}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </SlideOverDrawer>
  )
}

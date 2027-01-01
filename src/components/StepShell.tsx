import { useEffect, useRef, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export type StepShellProps = {
  n: number
  title: string
  desc: string
  current: boolean
  done: boolean
  unlocked: boolean
  summary?: ReactNode
  lockedHint: string
  onOpen: () => void
  idPrefix?: string
  children: ReactNode
}

export function StepShell({ n, title, desc, current, done, unlocked, summary, lockedHint, onOpen, idPrefix, children }: StepShellProps) {
  const locked = !unlocked && !done && !current
  const interactive = !current && (done || unlocked)
  const section = useRef<HTMLElement>(null)
  const previous = useRef(current)
  useEffect(() => {
    if (current && !previous.current && section.current?.parentElement?.querySelectorAll('[aria-current="step"]').length === 1) {
      section.current.focus({ preventScroll: true })
      section.current.scrollIntoView?.({ block: 'nearest' })
    }
    previous.current = current
  }, [current])

  const row = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 font-mono text-xs font-semibold',
          current || done
            ? 'border-enterprise-indigo bg-enterprise-indigo text-white'
            : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted',
        )}
      >
        {done && !current ? '✓' : n}
      </span>
      <span className={cn('min-w-0 truncate text-sm font-medium', locked ? 'text-enterprise-muted' : 'text-enterprise-text')}>
        {title}
      </span>
      {locked ? (
        <span className="ml-auto shrink-0 text-xs text-enterprise-subtle">{lockedHint}</span>
      ) : (
        <span className="ml-auto inline-flex min-w-0 items-center gap-2">
          {!current && summary ? (
            <span className="min-w-0 truncate font-mono text-xs text-enterprise-muted">{summary}</span>
          ) : null}
          <ChevronDown
            aria-hidden="true"
            className={cn(
              'h-4 w-4 shrink-0 transition-transform duration-base motion-reduce:transition-none',
              current ? 'rotate-180 text-enterprise-indigo' : 'text-enterprise-subtle',
            )}
          />
        </span>
      )}
    </>
  )

  const rowCls = 'flex w-full items-center gap-3 px-4 py-3 text-left'

  return (
    <section
      ref={section}
      id={idPrefix ? `${idPrefix}-${n}` : undefined}
      tabIndex={-1}
      aria-current={current ? 'step' : undefined}
      aria-disabled={locked || undefined}
      className={cn(
        'workflow-step scroll-mt-28 border bg-enterprise-surface focus-visible:ring-2 focus-visible:ring-enterprise-indigo',
        current ? 'border-enterprise-indigo/30' : 'border-enterprise-border',
      )}
    >
      {interactive ? (
        <button
          type="button"
          onClick={onOpen}
          className={cn(
            rowCls,
            'cursor-pointer hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-enterprise-indigo motion-transition-fast',
          )}
        >
          {row}
        </button>
      ) : (
        <div className={rowCls}>{row}</div>
      )}
      {current ? (
        <div className="motion-fade border-t border-enterprise-border px-4 py-4">
          <p className="text-sm leading-6 text-enterprise-muted">{desc}</p>
          <div className="mt-3">{children}</div>
        </div>
      ) : null}
    </section>
  )
}

import type { ReactNode } from 'react'
import { ChevronDown } from '@/components/ui/icon'
import { cn } from '@/lib/utils'

export type StepShellProps = {
  n: number
  title: string
  desc: string
  current: boolean
  done: boolean
  unlocked: boolean
  /** 折叠时行尾显示的已选值摘要（mono，可截断） */
  summary?: ReactNode
  /** 锁定占位行的提示文案，如 t('deployments.wizard.locked') */
  lockedHint: string
  onOpen: () => void
  idPrefix?: string
  children: ReactNode
}

// Progressive disclosure — 序号/状态圆点就在行头，替代独立进度条：
// current 展开为卡片，done 折叠成可点回的摘要行，未到达的锁定为占位行。
// done 优先于 locked — 深链已带值但依赖数据未返回时，仍是「已完成」而非「锁定」。
export function StepShell({ n, title, desc, current, done, unlocked, summary, lockedHint, onOpen, idPrefix, children }: StepShellProps) {
  const locked = !unlocked && !done && !current
  const interactive = !current && (done || unlocked)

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
              'h-4 w-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none',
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
      id={idPrefix ? `${idPrefix}-${n}` : undefined}
      tabIndex={-1}
      aria-current={current ? 'step' : undefined}
      aria-disabled={locked || undefined}
      className={cn(
        'rounded-none border bg-enterprise-surface',
        current ? 'border-[#6366F1]/30' : 'border-enterprise-border',
        locked && 'opacity-60',
      )}
    >
      {interactive ? (
        <button
          type="button"
          onClick={onOpen}
          aria-expanded="false"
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

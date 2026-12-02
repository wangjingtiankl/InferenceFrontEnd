import type { KeyboardEvent, MutableRefObject } from 'react'

export function handleTablistKeyDown<T extends string>(
  e: KeyboardEvent<HTMLElement>,
  tabs: readonly T[],
  active: T,
  onSelect: (tab: T) => void,
  tabRefs: MutableRefObject<Partial<Record<T, HTMLButtonElement | null>>>,
): void {
  const i = tabs.indexOf(active)
  const next =
    e.key === 'Home'
      ? tabs[0]
      : e.key === 'End'
        ? tabs[tabs.length - 1]
        : e.key === 'ArrowRight'
          ? tabs[(i + 1) % tabs.length]
          : e.key === 'ArrowLeft'
            ? tabs[(i - 1 + tabs.length) % tabs.length]
            : undefined
  if (!next) return
  e.preventDefault()
  onSelect(next)
  tabRefs.current[next]?.focus()
}

import { describe, expect, it, vi } from 'vitest'
import type { KeyboardEvent } from 'react'
import { handleTablistKeyDown } from './tablist'

describe('handleTablistKeyDown', () => {
  const tabs = ['overview', 'usage', 'invoices', 'estimate'] as const

  function press(key: string, active: (typeof tabs)[number]) {
    const onSelect = vi.fn()
    const focusMap = {
      current: Object.fromEntries(tabs.map((t) => [t, { focus: vi.fn() }])),
    } as unknown as {
      current: Partial<Record<(typeof tabs)[number], HTMLButtonElement | null>>
    }
    const preventDefault = vi.fn()
    const event = { key, preventDefault } as unknown as KeyboardEvent<HTMLElement>
    handleTablistKeyDown(event, tabs, active, onSelect, focusMap)
    return { onSelect, focusMap, preventDefault }
  }

  it('cycles right and wraps around', () => {
    const { onSelect, focusMap, preventDefault } = press('ArrowRight', 'estimate')
    expect(preventDefault).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith('overview')
    expect(focusMap.current.overview?.focus).toHaveBeenCalledTimes(1)
  })

  it('cycles left and wraps around', () => {
    const { onSelect, focusMap } = press('ArrowLeft', 'overview')
    expect(onSelect).toHaveBeenCalledWith('estimate')
    expect(focusMap.current.estimate?.focus).toHaveBeenCalledTimes(1)
  })

  it('supports Home and End keys', () => {
    expect(press('Home', 'invoices').onSelect).toHaveBeenCalledWith('overview')
    expect(press('End', 'overview').onSelect).toHaveBeenCalledWith('estimate')
  })

  it('ignores unrelated keys', () => {
    const { onSelect, preventDefault } = press('Enter', 'overview')
    expect(onSelect).not.toHaveBeenCalled()
    expect(preventDefault).not.toHaveBeenCalled()
  })
})

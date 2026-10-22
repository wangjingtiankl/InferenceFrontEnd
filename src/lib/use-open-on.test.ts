// Guards the empty-list auto-open contract that eight pages share: the panel
// opens when the condition turns true, and a panel the user closed stays
// closed while the condition stays true.
import { describe, it, expect, vi } from 'vitest'
import { act, useState } from 'react'
import { renderHook } from '@/test/testkit'
import { useOpenOn } from '@/lib/use-open-on'

// The probe owns the condition, so flipping it is a state update — a real
// re-render, not a re-render of an unchanged tree.
function renderCondition(onOpen: () => void) {
  let setCondition: (next: boolean) => void = () => {}
  renderHook(() => {
    const [condition, set] = useState(false)
    setCondition = set
    useOpenOn(condition, onOpen)
  })
  return (next: boolean) => act(() => setCondition(next))
}

describe('useOpenOn', () => {
  it('does not fire while the condition is false', () => {
    const onOpen = vi.fn()
    renderCondition(onOpen)
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('fires on the turn the condition becomes true', () => {
    const onOpen = vi.fn()
    const set = renderCondition(onOpen)
    set(true)
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('does not fire again while the condition stays true', () => {
    // The user closed the panel on an empty list: the panel must stay closed,
    // otherwise "collapse" is a lie and the entry point is unreachable.
    const onOpen = vi.fn()
    const set = renderCondition(onOpen)
    set(true)
    set(true)
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('fires again after the condition turns false and true again', () => {
    const onOpen = vi.fn()
    const set = renderCondition(onOpen)
    set(true)
    set(false)
    set(true)
    expect(onOpen).toHaveBeenCalledTimes(2)
  })
})

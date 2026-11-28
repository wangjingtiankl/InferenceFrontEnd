import { describe, it, expect, vi } from 'vitest'
import { act, useState } from 'react'
import { renderHook } from '@/test/testkit'
import { useOpenOn } from '@/lib/use-open-on'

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

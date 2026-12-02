import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { flush } from '@/test/testkit'
import { DateField } from './date-field'

async function mount(node: ReactElement): Promise<{ container: HTMLElement; unmount: () => Promise<void> }> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(node)
  })
  await flush()
  return {
    container,
    unmount: async () => {
      await act(async () => root.unmount())
      container.remove()
    },
  }
}

describe('DateField', () => {
  afterEach(() => {
    delete (HTMLInputElement.prototype as unknown as { showPicker?: unknown }).showPicker
  })

  it('renders a date input whose overlay button opens the native picker', async () => {
    const showPicker = vi.fn()
    Object.defineProperty(HTMLInputElement.prototype, 'showPicker', { configurable: true, value: showPicker })
    const { container, unmount } = await mount(
      <DateField id="from" value="2026-12-01" onChange={() => {}} pickerLabel="起始日期 · 日期选择器" />,
    )
    expect(container.querySelector('input')?.type).toBe('date')
    const button = container.querySelector('button')
    expect(button?.getAttribute('aria-label')).toBe('起始日期 · 日期选择器')
    await act(async () => {
      button?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(showPicker).toHaveBeenCalledTimes(1)
    await unmount()
  })

  it('two fields expose distinct picker names instead of one anonymous browser button', async () => {
    const { container, unmount } = await mount(
      <>
        <DateField id="from" value="" onChange={() => {}} pickerLabel="起始日期 · 日期选择器" />
        <DateField id="to" value="" onChange={() => {}} pickerLabel="结束日期 · 日期选择器" />
      </>,
    )
    const names = Array.from(container.querySelectorAll('button')).map((b) => b.getAttribute('aria-label'))
    expect(names).toEqual(['起始日期 · 日期选择器', '结束日期 · 日期选择器'])
    await unmount()
  })
})

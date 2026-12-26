import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { Input, Select, Textarea } from './input'

const mounted: Array<() => void> = []

function mount(node: React.ReactNode) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(node)
  })
  mounted.push(() =>
    act(() => {
      root.unmount()
      container.remove()
    }),
  )
  return container
}

afterEach(() => {
  while (mounted.length) mounted.pop()!()
  document.body.innerHTML = ''
})

describe('form controls keep 16px on mobile and text-sm on desktop', () => {
  it('Input and Textarea carry the responsive size', () => {
    const container = mount(
      <>
        <Input aria-label="name" />
        <Textarea aria-label="bio" />
      </>,
    )
    const input = container.querySelector('input')!
    const textarea = container.querySelector('textarea')!
    for (const el of [input, textarea]) {
      expect(el.className).toContain('text-base')
      expect(el.className).toContain('sm:text-sm')
      expect(el.className).not.toContain('[font-size:1rem]')
    }
  })

  it('Select reserves right padding so text never sits under the dropdown arrow', () => {
    const container = mount(
      <Select aria-label="format">
        <option value="jsonl">jsonl</option>
      </Select>,
    )
    const select = container.querySelector('select')!
    expect(select.className).toContain('text-base')
    expect(select.className).toContain('sm:text-sm')
    expect(select.className).not.toContain('[font-size:1rem]')
    expect(select.className).toContain('pl-3')
    expect(select.className).toContain('pr-8')
    expect(select.className).not.toContain('px-3')
  })
})

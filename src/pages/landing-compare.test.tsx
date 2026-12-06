import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { flush } from '@/test/testkit'
import { CompareSection } from './landing/compare'

const mounted: Array<() => void> = []

async function mountCompare() {
  await i18n.changeLanguage('zh')
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <MemoryRouter>
        <CompareSection />
      </MemoryRouter>,
    )
  })
  await flush()
  mounted.push(() => act(() => {
    root.unmount()
    container.remove()
  }))
  return container
}

function setInput(id: string, value: string) {
  const el = document.getElementById(id) as HTMLInputElement | null
  if (!el) throw new Error(`no input #${id}`)
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
  setter?.call(el, value)
  act(() => {
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

const ratioOf = (container: HTMLElement) => container.textContent?.match(/([\d.]+)×/)?.[1]

afterEach(() => {
  while (mounted.length) mounted.pop()!()
})

describe('落地页自建对照假设', () => {
  it('运维 FTE 修改后倍数重算，非法负值回退默认值', async () => {
    const container = await mountCompare()
    const initial = ratioOf(container)
    expect(initial).toBeDefined()

    setInput('compare-ops-fte', '0.5')
    expect(Number(ratioOf(container))).toBeGreaterThan(Number(initial))

    setInput('compare-ops-fte', '-1')
    expect(ratioOf(container)).toBe(initial)
  })
})

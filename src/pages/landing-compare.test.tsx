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

afterEach(() => {
  while (mounted.length) mounted.pop()!()
})

describe('落地页自建对照摘要', () => {
  it('展示默认同负载核心对照指标，并导向独立算账页', async () => {
    const container = await mountCompare()
    expect(container.textContent).toMatch(/[\d.]+×/)
    expect(container.textContent).toMatch(/\d+%/)
    const calcLink = container.querySelector<HTMLAnchorElement>('a[href="/calculator"]')
    expect(calcLink).not.toBeNull()
  })
})

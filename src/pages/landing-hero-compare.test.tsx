import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { flush } from '@/test/testkit'
import { HeroCompare } from './landing/HeroCompare'

const mounted: Array<() => void> = []

async function mountCompare(locale: 'zh' | 'en') {
  await i18n.changeLanguage(locale)
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(<HeroCompare />)
  })
  await flush()
  mounted.push(() =>
    act(() => {
      root.unmount()
      container.remove()
    }),
  )
  return container
}

beforeEach(() => {
  document.body.innerHTML = ''
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
})

describe('HeroCompare 同题回答对比', () => {
  it('默认展示进步样本并显著标示示意，点退步样本后 verdict 与 aria-pressed 同步切换', async () => {
    const container = await mountCompare('zh')
    expect(container.textContent).toContain('示意样本 · 非真实评测结果')
    expect(container.textContent).toContain('收到合规发票')
    expect(container.textContent).toContain('更接近依据')

    const lossBtn = [...container.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === '答得更差',
    )
    expect(lossBtn).toBeDefined()
    expect(lossBtn!.getAttribute('aria-pressed')).toBe('false')
    await act(async () => {
      lossBtn!.click()
    })
    await flush()
    expect(lossBtn!.getAttribute('aria-pressed')).toBe('true')
    expect(container.textContent).toContain('乙方可以自行转包吗？')
    expect(container.textContent).toContain('提前通知甲方即可')
    expect(container.textContent).toContain('偏离依据')
    expect(container.textContent).not.toContain('收到合规发票')
  })

  it('英文下同样可切换且保留示意标示', async () => {
    const container = await mountCompare('en')
    expect(container.textContent).toContain('Illustrative sample · Not a real evaluation result')
    const tieBtn = [...container.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === 'About the same',
    )
    expect(tieBtn).toBeDefined()
    await act(async () => {
      tieBtn!.click()
    })
    await flush()
    expect(tieBtn!.getAttribute('aria-pressed')).toBe('true')
    expect(container.textContent).toContain('Matches source')
  })
})

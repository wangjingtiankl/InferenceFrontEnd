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
    root.render(<HeroCompare onWatchDemo={() => {}} onAnchorNavigate={() => {}} />)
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
    expect(container.textContent).toContain('合成示例')
    expect(container.textContent).toContain('全额退款')
    expect(container.textContent).toContain('更准确')

    const lossBtn = [...container.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === '物流询价',
    )
    expect(lossBtn).toBeDefined()
    expect(lossBtn!.getAttribute('aria-pressed')).toBe('false')
    await act(async () => {
      lossBtn!.click()
    })
    await flush()
    expect(lossBtn!.getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelector('mark')?.textContent).toBe('港口还没定')
    expect(container.textContent).toContain('目的港为洛杉矶')
    expect(container.textContent).toContain('出现误判')
    expect(container.textContent).not.toContain('全额退款')
    const steps = container.querySelectorAll<HTMLButtonElement>('#workflow button[aria-pressed]')
    const panel = container.querySelector('figure')!
    expect(panel.textContent).toContain('宁波')
    expect(panel.textContent).not.toContain('上海')
    await act(async () => steps[2]!.click())
    expect(panel.textContent).toContain('暂缓上线')
    await act(async () => steps[3]!.click())
    expect(panel.textContent).toContain('未切换版本')
    expect(JSON.parse(panel.querySelector('code')!.textContent!)).toMatchObject({ destination: null, options: ['洛杉矶', '长滩'] })
    const scenario = container.querySelector('select')!
    await act(async () => {
      scenario.selectedIndex = 2
      scenario.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(container.querySelector('#evaluation [aria-pressed=true]')?.textContent).toBe('合同审核')
    expect(JSON.parse(panel.querySelector('code')!.textContent!)).toMatchObject({ business_days: 30 })
    await act(async () => container.querySelector<HTMLButtonElement>('#evaluation button:not([aria-pressed])')!.click())
    expect(scenario.selectedOptions[0]?.textContent).toBe('售后质检')
    expect(JSON.parse(panel.querySelector('code')!.textContent!)).toMatchObject({ return_required: false })
  })

  it('英文下同样可切换且保留示意标示', async () => {
    const container = await mountCompare('en')
    expect(container.textContent).toContain('Synthetic examples only')
    const tieBtn = [...container.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === 'Contracts',
    )
    expect(tieBtn).toBeDefined()
    await act(async () => {
      tieBtn!.click()
    })
    await flush()
    expect(tieBtn!.getAttribute('aria-pressed')).toBe('true')
    expect(container.textContent).toContain('Same result')
    expect(container.querySelector('mark')?.textContent).toContain('valid invoice')
  })
})

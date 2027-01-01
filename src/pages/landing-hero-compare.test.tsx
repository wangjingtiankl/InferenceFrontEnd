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
  it('首屏之后先展示退步案例，切换案例后判定与工作流同步更新', async () => {
    const container = await mountCompare('zh')
    expect(container.querySelector('#evaluation [aria-pressed=true]')?.textContent).toBe('工单分流')
    await act(async () => container.querySelector<HTMLButtonElement>('#evaluation button[aria-pressed]')!.click())
    expect(container.textContent).toContain('合成示例')
    expect(container.querySelector('.ridge-intro p')?.textContent).toContain('合成示例')
    expect(container.textContent).toContain('实际效果取决于训练数据与模型')
    expect(container.textContent).toContain('全额退款')
    expect(container.textContent).toContain('更准确')
    expect(container.textContent).toContain('客服售后')
    expect(container.textContent).toContain('工单分流')
    expect(container.textContent).toContain('字段提取')
    expect(container.textContent).toContain('同一道题的输入')
    expect(container.textContent).toContain('复查提示')
    expect(container.textContent).toContain('判定依据')

    const lossBtn = [...container.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === '工单分流',
    )
    expect(lossBtn).toBeDefined()
    expect(lossBtn!.getAttribute('aria-pressed')).toBe('false')
    await act(async () => {
      lossBtn!.click()
    })
    await flush()
    expect(lossBtn!.getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelector('mark')?.textContent).toBe('收不到验证码，无法登录')
    expect(container.textContent).toContain('页面加载队列')
    expect(container.textContent).toContain('账号登录队列')
    expect(container.textContent).toContain('出现误判')
    expect(container.textContent).toContain('先圈出主要诉求')
    expect(container.textContent).not.toContain('全额退款')
    const steps = container.querySelectorAll<HTMLButtonElement>('#workflow button[aria-pressed]')
    const panel = container.querySelector('figure')!
    expect(panel.textContent).toContain('打印机无法打印')
    expect(panel.textContent).not.toContain('收不到验证码')
    await act(async () => steps[2]!.click())
    expect(panel.textContent).toContain('暂缓上线')
    expect(panel.textContent).toContain('账号登录队列')
    expect(panel.textContent).toContain('页面加载队列')
    expect(panel.textContent).toContain('复查时先圈出主要诉求')
    await act(async () => steps[3]!.click())
    expect(panel.textContent).toContain('未切换版本')
    expect(JSON.parse(panel.querySelector('code')!.textContent!)).toMatchObject({ queue: 'account_login', issue: '无法登录' })
    const scenario = container.querySelector('select')!
    await act(async () => {
      scenario.selectedIndex = 2
      scenario.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(container.querySelector('#evaluation [aria-pressed=true]')?.textContent).toBe('字段提取')
    expect(JSON.parse(panel.querySelector('code')!.textContent!)).toMatchObject({ business_days: 30 })
    await act(async () => container.querySelector<HTMLButtonElement>('#evaluation button:not([aria-pressed])')!.click())
    expect(scenario.selectedOptions[0]?.textContent).toBe('客服售后')
    expect(JSON.parse(panel.querySelector('code')!.textContent!)).toMatchObject({ return_required: false })
  })

  it('英文下同样可切换且保留示意标示', async () => {
    const container = await mountCompare('en')
    expect(container.textContent).toContain('Synthetic example:')
    expect(container.textContent).toContain('Actual results depend on your training data and model')
    expect(container.textContent).toContain('Customer support')
    expect(container.textContent).toContain('Ticket routing')
    expect(container.textContent).toContain('Review prompt')
    const tieBtn = [...container.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === 'Field extraction',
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

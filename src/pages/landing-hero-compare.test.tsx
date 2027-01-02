import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import { flush } from '@/test/testkit'
import { HeroCompare, useTrial } from './landing/HeroCompare'
import { trialLink } from './landing/trial'
import { TrialPlan } from './landing/TrialPlan'

const cleanup: Array<() => void> = []
async function mount(locale: 'zh' | 'en', path = '/') {
  await i18n.changeLanguage(locale)
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const contact = vi.fn()
  function Story() {
    const trial = useTrial()
    return path === '/plan' ? <TrialPlan industry={trial.industry} onOpenContact={contact} /> :
      <HeroCompare {...trial} mobile solutions={path !== '/'} onOpenContact={contact} onWatchDemo={() => {}} />
  }
  HTMLElement.prototype.scrollIntoView = vi.fn()
  await act(async () => root.render(<MemoryRouter initialEntries={[path]}><Story /></MemoryRouter>))
  await flush()
  cleanup.push(() => act(() => { root.unmount(); container.remove() }))
  const click = async (selector: string, index = 0) => act(async () => container.querySelectorAll<HTMLButtonElement>(selector)[index]!.click())
  const text = (selector: string) => container.querySelector(selector)?.textContent
  const select = async (index: number, value: string) => act(async () => {
    const target = container.querySelectorAll('select')[index]!
    target.value = value
    target.dispatchEvent(new Event('change', { bubbles: true }))
  })
  const choose = async (answer: string) => {
    const button = [...container.querySelectorAll<HTMLButtonElement>('button.trial-answer')].find(b => b.textContent?.includes(answer))!
    await act(async () => button.click())
  }
  return { container, click, text, select, contact, choose }
}

afterEach(() => {
  while (cleanup.length) cleanup.pop()!()
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
})

describe('首页同题验收', () => {
  it('切换行业后输入、交付、评测和解决方案链接同步，首页不出现规划表单', async () => {
    const { text, click, container } = await mount('zh')
    expect(container.querySelector('#trial')).toBeNull()
    await click('#examples .trial-industries button', 2)
    expect(text('#examples')).toContain('8 件包装破损')
    await click('#examples button[aria-pressed].model-json')
    expect(JSON.parse(text('#examples pre')!)).toEqual({ accepted_quantity: '52 件', review_required: true })
    expect(text('#evaluation')).toContain('待检品')
    expect(container.querySelector('#plan')).toBeNull()
    expect(container.querySelector('#evaluation a')?.getAttribute('href')).toBe('/solutions?case=erp#evaluation')
    await click('.tour-options > div > button', 3)
    expect(container.querySelector('#workflow a[href="/docs?case=erp#api"]')).not.toBeNull()
    const solutions = await mount('zh', '/solutions?case=erp')
    await solutions.click('#evaluation .trial-tools button')
    expect(solutions.text('#trial')).toContain('本次应登记几件')
    expect(solutions.container.querySelector('.trial-table')).toBeNull()
  })

  it('先判断再展示归属，重选、跳过、回看均与报告一致', async () => {
    const { text, click, choose } = await mount('zh', '/?case=support#trial')
    expect(text('#trial')).not.toContain('微调后')
    await choose('补发一个杯子')
    expect(text('#trial')).toContain('和参考答案不同')
    expect(text('#trial')).toContain('补发一个杯子原始模型')
    await click('.trial-bottom > button')
    await choose('全额退款')
    expect(text('#trial')).toContain('和参考答案一致')
    await click('.trial-bottom .ridge-pill')
    expect(text('#trial')).not.toContain('原始模型')
    await click('.trial-bottom > button')
    expect(text('#trial')).toContain('已同意退一半微调后')
    expect(text('#trial')).toContain('出现误判')
    await click('.trial-bottom .ridge-pill')
    await click('button.trial-answer', 0)
    expect(text('#trial')).toContain('都答对')
  })

  it('从对比表进入退步样本时直接给出判定依据', async () => {
    const { text, click } = await mount('zh', '/?case=support#evaluation')
    expect(text('#evaluation')).toContain('保留原版本')
    await click('button.trial-row', 1)
    expect(text('#trial')).toContain('提交申请不代表主管已经批准')
  })

  it('英文深链直达指定行业和题号，切换同步更新样本和报告', async () => {
    const { click, text, container, choose } = await mount('en', '/en?case=contracts&q=2#trial')
    expect(text('#trial')).toContain('Only a receipt arrived')
    await choose('Pending invoice')
    expect(text('#trial')).toContain('Matches the reference')
    await click('#trial .trial-industries button', 2)
    expect(text('#trial')).toContain('100 delivered')
    expect(text('#trial')).not.toContain('Base model')
    expect(text('#examples')).toContain('52 units')
    expect(text('#evaluation')).toContain('pending')
    expect(container.querySelector('#plan')).toBeNull()
  })

  it('非法行业和题号回到首题，分享不带来源和邀请参数', async () => {
    const { text } = await mount('zh', '/?case=unknown&q=-1#trial')
    expect(text('#trial')).toContain('杯子')
    window.history.replaceState(null, '', '/en?invite=private&ref=secret#unknown')
    try {
      expect(trialLink('finance', 'loss')).toBe(`${location.origin}/en?case=finance&q=2#trial`)
      expect(trialLink('erp')).toBe(`${location.origin}/en?case=erp#evaluation`)
    } finally { window.history.replaceState(null, '', '/') }
  })

  it('任务与资料共同决定建议，联系时带入最新风险', async () => {
    const { select, text, click, contact } = await mount('zh', '/plan')
    await select(1, 'mixed')
    expect(text('.trial-brief')).toContain('先统一验收标准')
    await select(1, 'none')
    expect(text('.trial-brief')).toContain('先收集')
    await select(0, 'live')
    expect(text('.trial-brief')).toContain('实时查询')
    await select(0, 'fixed')
    expect(text('.trial-brief')).toContain('先配置明确的规则')
    await click('#plan .ridge-pill')
    expect(contact).toHaveBeenCalledWith({ task: expect.stringContaining('恰好等于阈值'), intent: 'trial' })
  })
})

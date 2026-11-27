// gh #77 — 一览「额度与余额」格的钱数语义（prod 控制台 c5d1bb2，2026-11-27）。
//
// 事故形态：计量条喂的是 (累计充值 − 剩余) / 累计充值，标签却写「合约余额」，只有 hover
// 的 title 说真话。客户在首页读到 ¥2,129.00 就以为是余额，而 `GET /api/balances` 同一刻
// 答 `balanceCents: 843260`、`/billing` 写 ¥8,432.60 —— 首页唯一的余额入口上没有余额。
//
// 守卫钉三件事：①「可用余额」那一行印的就是 balanceCents，且排在计量条之前；②带条的那
// 行标的是消耗（aria 的 now/max = 已消耗 / 累计充值），不再顶着余额的名字；③分母只算付费
// credit —— 赠款是 ADR-0037 决策 6 的另一本账，混进累计充值会让付费池分文未动时把条顶到
// 100%。
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { flush } from '@/test/testkit'
import type { ContractBalanceEntryView } from '@/lib/resources/contracts'
import { GlanceGrid } from './GlanceGrid'

const ok = (data: unknown) => ({ data, isLoading: false, isError: false, error: null, refetch: () => {} })

function credit(id: string, amountCents: number, kind: 'topup' | 'order-payment' | 'grant'): ContractBalanceEntryView {
  return {
    id,
    orgId: 'org-1',
    balanceId: 'bal_1',
    direction: 'credit',
    kind,
    amountCents,
    meterKey: null,
    idempotencyKey: id,
    createdAt: '2026-11-20T00:00:00.000Z',
  } as ContractBalanceEntryView
}

/** 事故现场的两个数：累计充值 ¥10,561.60，剩余 ¥8,432.60（已消耗 ¥2,129.00）。 */
const TOTAL_CREDIT_CENTS = 1_056_160
const REMAINING_CENTS = 843_260
const USED_CENTS = TOTAL_CREDIT_CENTS - REMAINING_CENTS

const mounted: Array<() => void> = []

async function mountGlance(entries: ContractBalanceEntryView[], balanceCents: number) {
  await i18n.changeLanguage('zh')
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <GlanceGrid
          deployments={ok({ deployments: [] }) as never}
          limitsQ={ok({ concurrency: { running: 0, limit: 2 } }) as never}
          balanceQ={ok({ balance: { id: 'bal_1', balanceCents }, grantCents: 0 }) as never}
          balanceEntriesQ={ok(entries) as never}
          hasJobs
        />
      </MemoryRouter>,
    )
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

/** 带条的计量条，按出现顺序：训练并发在前，消耗在后（「可用余额」无 limit ⇒ 无条）。 */
function bars(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>('[role="progressbar"]')]
}

describe('一览的额度与余额格（gh #77）', () => {
  afterEach(() => {
    while (mounted.length) mounted.pop()!()
  })

  it('屏上第一个钱数是剩余，不是已花掉的', async () => {
    const container = await mountGlance([credit('ent_paid', TOTAL_CREDIT_CENTS, 'order-payment')], REMAINING_CENTS)
    const text = container.textContent ?? ''

    expect(text).toContain('可用余额')
    expect(text).toContain('8,432.60')
    expect(text).toContain('已消耗额度')
    expect(text).toContain('2,129.00')
    expect(text).toContain('10,561.60')
    // 余额行排在条之前 —— 「先读到还剩多少」就是这张卡要修的那件事。
    expect(text.indexOf('可用余额')).toBeLessThan(text.indexOf('已消耗额度'))
    // 旧的叫法不再出现在屏上（/billing 同一个人读到的名字是「可用余额」）。
    expect(text).not.toContain('合约余额')
  })

  it('带条的那一行标的是消耗，数字对得上余额', async () => {
    const container = await mountGlance([credit('ent_paid', TOTAL_CREDIT_CENTS, 'order-payment')], REMAINING_CENTS)
    const meters = bars(container)
    // 并发 + 消耗两条；余额是一行数字，不是第三条进度。
    expect(meters).toHaveLength(2)
    const meter = meters[1]!
    expect(meter.getAttribute('aria-label')).toContain('已消耗额度')
    expect(meter.getAttribute('aria-valuenow')).toBe(String(USED_CENTS))
    expect(meter.getAttribute('aria-valuemax')).toBe(String(TOTAL_CREDIT_CENTS))
  })

  it('累计充值只算付费分录 — 赠款是另一本账（ADR-0037）', async () => {
    const container = await mountGlance(
      [credit('ent_paid', TOTAL_CREDIT_CENTS, 'order-payment'), credit('ent_grant', 500_000, 'grant')],
      REMAINING_CENTS,
    )
    const meter = bars(container)[1]!
    // 赠款混进分母的话：max=1,556,160、now=712,900 —— 付费池分文未动也能读出七成耗尽。
    expect(meter.getAttribute('aria-valuemax')).toBe(String(TOTAL_CREDIT_CENTS))
    expect(meter.getAttribute('aria-valuenow')).toBe(String(USED_CENTS))
  })
})

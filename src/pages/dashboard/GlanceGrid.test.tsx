import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { flush } from '@/test/testkit'
import type { ContractBalanceEntry } from '@/lib/resources/contracts'
import { GlanceGrid } from './GlanceGrid'

const ok = (data: unknown) => ({ data, isLoading: false, isError: false, error: null, refetch: () => {} })

function credit(id: string, amountCents: number, kind: 'topup' | 'order-payment' | 'grant'): ContractBalanceEntry {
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
  } as ContractBalanceEntry
}

const TOTAL_CREDIT_CENTS = 1_056_160
const REMAINING_CENTS = 843_260
const USED_CENTS = TOTAL_CREDIT_CENTS - REMAINING_CENTS

const mounted: Array<() => void> = []

async function mountGlance(entries: ContractBalanceEntry[], balanceCents: number) {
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
    expect(text.indexOf('可用余额')).toBeLessThan(text.indexOf('已消耗额度'))
    expect(text).not.toContain('合约余额')
    expect(container.querySelectorAll('h2')).toHaveLength(2)
    expect(container.querySelector('h3')).toBeNull()
  })

  it('带条的那一行标的是消耗，数字对得上余额', async () => {
    const container = await mountGlance([credit('ent_paid', TOTAL_CREDIT_CENTS, 'order-payment')], REMAINING_CENTS)
    const meters = bars(container)
    expect(meters).toHaveLength(2)
    const meter = meters[1]!
    expect(meter.getAttribute('aria-label')).toContain('已消耗额度')
    expect(meter.getAttribute('aria-valuenow')).toBe(String(USED_CENTS))
    expect(meter.getAttribute('aria-valuemax')).toBe(String(TOTAL_CREDIT_CENTS))
  })

  it('累计充值只算付费分录 — 赠款是另一本账（ADR-0556）', async () => {
    const container = await mountGlance(
      [credit('ent_paid', TOTAL_CREDIT_CENTS, 'order-payment'), credit('ent_grant', 500_000, 'grant')],
      REMAINING_CENTS,
    )
    const meter = bars(container)[1]!
    expect(meter.getAttribute('aria-valuemax')).toBe(String(TOTAL_CREDIT_CENTS))
    expect(meter.getAttribute('aria-valuenow')).toBe(String(USED_CENTS))
  })

  it('keeps GlanceGrid visible with loading skeleton while any initial query is still loading', async () => {
    await i18n.changeLanguage('zh')
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    const loadingQ = { data: undefined, isLoading: true, isError: false, error: null, refetch: () => {} }
    act(() => {
      root.render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <GlanceGrid
            deployments={ok({ deployments: [] }) as never}
            limitsQ={loadingQ as never}
            balanceQ={loadingQ as never}
            balanceEntriesQ={ok([]) as never}
            hasJobs={false}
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
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
  })
})

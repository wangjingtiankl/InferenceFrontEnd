// Contract settlement seeds (ADR-0030) — one order per visible state, receipts,
// pooled balance + entries. Split from seed.ts (#37).

import type { SeedCtx } from './ctx'

export function seedContracts(ctx: SeedCtx): void {
  const { db, t, iso } = ctx
  // ── Contract settlement (ADR-0030 demo): one order per visible state ──
  // prepay settled (synthetic 'prepay-confirm' receipt + balance credit), a
  // confirmed terms order awaiting receipts, a draft negotiable, and one
  // OVERDUE terms order (created 40d ago on a 30-day interval → overdue badge).
  const ORG = '11111111-1111-4111-8111-111111111111'
  db.contractOrders.push(
    {
      id: 'ord_prepaysettled0000000',
      orgId: ORG,
      amountCents: 5_000_000, // ¥50,000 prepay — settled at confirm
      settlementPeriodDays: null,
      titleType: 'company',
      title: '杭州某某科技有限公司',
      taxId: '91330106MA2H1ABC7X',
      state: 'settled',
      createdAt: iso(t - 20 * 864e5),
      updatedAt: iso(t - 20 * 864e5),
    },
    {
      id: 'ord_termsconfirmed000000',
      orgId: ORG,
      amountCents: 12_000_000, // ¥120,000 on 30-day settlement terms
      settlementPeriodDays: 30,
      titleType: 'company',
      title: '杭州某某科技有限公司',
      taxId: '91330106MA2H1ABC7X',
      state: 'confirmed',
      createdAt: iso(t - 10 * 864e5),
      updatedAt: iso(t - 10 * 864e5),
    },
    {
      id: 'ord_termspastdue000000',
      orgId: ORG,
      amountCents: 8_000_000,
      settlementPeriodDays: 30,
      titleType: 'company',
      title: '杭州某某科技有限公司',
      taxId: '91330106MA2H1ABC7X',
      state: 'confirmed',
      createdAt: iso(t - 40 * 864e5), // past the 30-day interval → overdue
      updatedAt: iso(t - 40 * 864e5),
    },
    {
      id: 'ord_draftnegotiating00000',
      orgId: ORG,
      amountCents: 3_000_000,
      settlementPeriodDays: null,
      titleType: 'personal',
      title: '张三',
      taxId: null,
      state: 'draft',
      createdAt: iso(t - 2 * 864e5),
      updatedAt: iso(t - 2 * 864e5),
    },
  )
  // Receipts: the prepay order's synthetic full receipt + one partial receipt
  // against the confirmed terms order. Both drive the pooled balance below.
  db.contractPayments.push(
    {
      id: 'pay_prepayconfirm000000',
      orgId: ORG,
      orderId: 'ord_prepaysettled0000000',
      amountCents: 5_000_000,
      reference: 'prepay-confirm',
      receivedAt: iso(t - 20 * 864e5),
      createdAt: iso(t - 20 * 864e5),
    },
    {
      id: 'pay_termspartial0000000',
      orgId: ORG,
      orderId: 'ord_termsconfirmed000000',
      amountCents: 4_000_000,
      reference: 'bank-20260915-001',
      receivedAt: iso(t - 5 * 864e5),
      createdAt: iso(t - 5 * 864e5),
    },
  )
  db.contractBalances.push({
    id: 'bal_acme00000000000000',
    orgId: ORG,
    balanceCents: 8_875_000, // 9M credits − 125K inference drawdown
    remainderMillicents: 0,
    expiresAt: null,
    state: 'active',
    createdAt: iso(t - 20 * 864e5),
    updatedAt: iso(t - 5 * 864e5),
  })
  db.contractBalanceEntries.push(
    {
      id: 'ent_prepaycredit000000',
      orgId: ORG,
      balanceId: 'bal_acme00000000000000',
      direction: 'credit',
      kind: 'order-payment', // receipt, not a wallet top-up — the ledger labels it 回款
      amountCents: 5_000_000,
      meterKey: null,
      idempotencyKey: 'order-payment:ord_prepaysettled0000000:prepay-confirm',
      createdAt: iso(t - 20 * 864e5),
    },
    {
      id: 'ent_termscredit000000',
      orgId: ORG,
      balanceId: 'bal_acme00000000000000',
      direction: 'credit',
      kind: 'order-payment',
      amountCents: 4_000_000,
      meterKey: null,
      idempotencyKey: 'order-payment:ord_termsconfirmed000000:bank-20260915-001',
      createdAt: iso(t - 5 * 864e5),
    },
    {
      id: 'ent_inferencedebit0000',
      orgId: ORG,
      balanceId: 'bal_acme00000000000000',
      direction: 'debit',
      amountCents: 125_000,
      meterKey: 'inference_gpu_seconds',
      idempotencyKey: 'inference:org_acme:dep_qwentest:demo-001',
      // Inside the wallet's 24h burn window — keeps the runway figure visible.
      createdAt: iso(t - 12 * 3600e3),
    },
  )
}

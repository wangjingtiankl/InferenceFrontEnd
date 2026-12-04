---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0336-invoice-v1-uses-manual-alipay-order-lookup.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7926319a18cbcab628bfaea977091edc25f08dedf7b0836791495eaafbb6a503
---

# Frontend ADR-0336: Invoice v1 uses manual Alipay order lookup

## Context

The billing API has no transaction-history endpoint, so the invoice request flow starts from the merchant order number shown in Alipay.

## Decision

Accept out_trade_no as the v1 lookup credential, let operators backfill amount and invoice number, and display whichever of out_trade_no or orderId the wire provides.

## Consequences

The console does not invent transaction history, and unavailable operator-filled values remain visibly absent.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/InvoicesCard.tsx:21`, `src/pages/billing/InvoicesCard.tsx:22`, `src/pages/billing/InvoicesCard.tsx:77`, `src/pages/billing/InvoicesCard.tsx:78`

```text
// v1 是「粘贴订单号」UX：支付宝账单里的商户订单号（out_trade_no）是唯一凭据 — 后端没有
// 交易历史端点。amountCents/invoiceNumber 由后台人工开具时回填，开具前显示 —。
// outTradeNo/orderId are XOR on the wire — the column shows whichever
// obligation the invoice was requested against.
```

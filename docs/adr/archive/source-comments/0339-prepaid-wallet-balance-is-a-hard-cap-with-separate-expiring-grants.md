---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0339-prepaid-wallet-balance-is-a-hard-cap-with-separate-expiring-grants.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 67cd032cdde4ac1e5424ffa32bf8a71d8b7fc9113ba3b2f62d5b5d52c80e9753
---

# Frontend ADR-0339: Prepaid wallet balance is a hard cap with separate expiring grants

## Context

Metered usage spends a pooled prepaid balance, while platform grant credit is a separate expiring ledger spent before paid balance. The backend does not send a grant arrival date.

## Decision

Treat paid balance as the spending cap with no overdraft, show grant credit separately, include both ledgers in the low-balance total, and mention expiry without inventing an arrival date.

## Consequences

A blended figure cannot hide grant expiry, and users with grant credit are not incorrectly urged to top up.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/WalletCard.tsx:16`, `src/pages/billing/WalletCard.tsx:36`, `src/pages/billing/WalletCard.tsx:37`, `src/pages/billing/WalletCard.tsx:81`

```text
/**
 * 用量钱包（PAYG prepaid）— the org's pooled prepaid balance that metered
 * usage draws down, and the only funding instrument on the customer side
 * (no subscription, no platform fee). The balance IS the spending cap
 * (ADR-0036): consumption stops at zero — no overdraft, no receivables.
 * Fixed tiers + a custom amount both land on the same Alipay cashier.
 *
 * The platform GRANT (ADR-0037) is rendered as its own line beside the paid
 * balance — spent first, lapsing if unused — never blended into it: a single
 * blended figure would hide the expiry.
 */
// 赠送额度先于充值余额抵扣，所以“余额不足”看的是可用总额 —— 否则手里有赠送
// 额度却弹出充值提醒，是把两个账本混在一起误导人。
/* 赠送额度独立一行：它是平台赠予、先用先抵扣、未用完会过期，混进充值
                余额会把到期这件事藏起来（ADR-0037 决策 6）。到账日期后端不下发，
                所以这里只说到期、不编日期。 */
```

---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0417-public-pricing-terms-cta-and-referral-behavior-remain-honest.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 945df9f4293eb295484f02cecb4371244988e8a55721560d339fe7e2d9b15bcd
---

# Frontend ADR-0417: Public pricing terms, CTA, and referral behavior remain honest

## Context

pricing.tsx renders closing terms and conversion actions for pricing offers.

## Decision

Keep legal/usage terms next to the relevant offer, use the shared primary CTA, and avoid retriggering referral binding for signed-in users.

## Consequences

Conversion actions respect authentication state and acquisition attribution without overstating offer guarantees.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/pricing.tsx:271`, `src/pages/landing/pricing.tsx:292`, `src/pages/landing/pricing.tsx:297`, `src/pages/landing/pricing.tsx:320`

```text
/* 两条口径 —— 「包天价就是闲置那天的价」是 §2.5 第一条的连读防线：读者
                把这一块与块 03 那格并读时，不许推出「我们没有闲置成本」。假设负载
                （32K 上下文 / 8 并发）不写明，读者会把「≤13B 那一行」当成任何上下文的
                价 —— 它现在写在**表头**（价目行之上，见 `TierPriceList`），因为读者是
                自上而下读的：先看见数再读口径就晚了。 */
/* 左栏下半 = 条款与 CTA。条款说的是这个价（锁价、按次账单核法、对公开票），
              CTA 是这个价的下一步动作：两者跟着价目卡走，离价目卡越近越读得到；右栏
              那张空白也正好由它们填上。窄屏时它们落回价目与按次之后 —— CTA 紧邻
              下面的邀请条（单一目标规则）。 */
/* 条款三行 — 赠送与邀请的完整口径在下面的邀请条与 giftNote；这里写锁价与
                按次账单核法。锁价只说「期内就是这个数」，不写「不随上游调价」：上游重新
                定价打的是公共 API 读者，不是按卡时付费的我们。 */
/* 邀请奖励条 — 邀请主张的归属段（docs/landing-copy.md §1/§3）。不设按钮：
            上面的注册 CTA 紧邻其上，单一目标规则。账龄/上限/有效期口径与控制台
            ReferralCard 同源。 */
```

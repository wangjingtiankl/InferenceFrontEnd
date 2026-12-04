---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0329-training-estimates-expose-job-price-with-honest-provenance.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1602f8ddf6bf0b50b22c41a9a530494ded93471a49418063d609a3f2fdd50c41
---

# Frontend ADR-0329: Training estimates expose job price with honest provenance

## Context

Customer-facing training estimates previously described handwritten throughput constants as measured results. The current API separates measured, derived, heuristic and quote provenance, while the buyer still declares only the job.

## Decision

Keep machine selection server-side and render only provenance-supported customer claims; heuristic output remains an estimate, and measured wording is allowed only for genuinely measured or explicitly negative statements.

## Consequences

Locale regressions fail the dedicated copy guard, and future measured claims require an evidence-backed allowlist entry rather than a relaxed rule.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/estimate-measured-claim.test.ts:1`, `src/pages/billing/estimate-measured-claim.test.ts:2`, `src/pages/billing/estimate-measured-claim.test.ts:3`, `src/pages/billing/estimate-measured-claim.test.ts:4`, `src/pages/billing/estimate-measured-claim.test.ts:5`, `src/pages/billing/estimate-measured-claim.test.ts:6`, `src/pages/billing/estimate-measured-claim.test.ts:7`, `src/pages/billing/estimate-measured-claim.test.ts:8`, `src/pages/billing/estimate-measured-claim.test.ts:9`, `src/pages/billing/estimate-measured-claim.test.ts:10`, `src/pages/billing/estimate-measured-claim.test.ts:11`, `src/pages/billing/estimate-measured-claim.test.ts:12`, `src/pages/billing/estimate-measured-claim.test.ts:13`, `src/pages/billing/estimate-measured-claim.test.ts:14`, `src/pages/billing/estimate-measured-claim.test.ts:15`, `src/pages/billing/estimate-measured-claim.test.ts:16`, `src/pages/billing/estimate-measured-claim.test.ts:17`, `src/pages/billing/estimate-measured-claim.test.ts:18`, `src/pages/billing/estimate-measured-claim.test.ts:19`, `src/pages/billing/estimate-measured-claim.test.ts:48`

```text
// 对客文案不许说「实测」，除非平台真测过（gh #68，gh #247 复发）。
//
// 事故形态：`POST /billing/training/estimate` 回的 `confidence: 'empirical'`
// 背后是 sizing 表里的**手写吞吐常数**（后端 `training-price.ts` 只看
// `projected > 0`）—— 平台从未测过这些数（`docs/research/throughput-basis.md`
// §1.1：内部实测 0 条）。控制台却写「按实测吞吐估算」。
//
// 后端 Stage 4（ADR-0076）之后的分工：每个对客数字在构造处带上出处
// （`priceProvenance: measured|derived|heuristic|quote`），控制台渲染出处，
// 不手写口径 —— 所以这里把 ban 从 `billing.*` 扩到**两个对客 locale 的全部键**
// （zh.json / en.json；operator.* 是内部面，不管）。
//
// `估算` 刻意不 ban：gh #247 收口后 `heuristic` 的诚实用词就是「估算」
// （confidenceHeuristic = 「按经验估算」），ban 它会逼文案撒谎。
// 「实测」也允许**否定句** —— 「还没有实测数据」正是 ADR-0074 要求页面对
// 「按需报价」行说的话；这类句子进 ALLOWED，一句一个理由。
//
// 将来若某句真的成立（后端把 sizing 表的吞吐行标成 `throughputMeasured: true`），
// 该做的是把它写进 ALLOWED 并说明理由，不是放宽正则。
/** 例外白名单：键路径 → 理由。只收否定的实测陈述（说「没测过」的话），
 *  或说得出测量依据的真话 —— 一句一个理由。 */
```

### `src/pages/billing/useCostEstimate.ts:6`, `src/pages/billing/useCostEstimate.ts:7`, `src/pages/billing/useCostEstimate.ts:8`

```text
// ADR-0052 §the training face: the tenant declares the JOB (model size,
// dataset rows, method, epochs) and the platform declares the machine — the
// request names no card and no card count.
```

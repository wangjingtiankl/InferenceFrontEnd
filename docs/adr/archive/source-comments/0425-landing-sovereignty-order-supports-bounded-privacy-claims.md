---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0425-landing-sovereignty-order-supports-bounded-privacy-claims.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: af629ce8678bc70a7cd6f6877fd09c77116b9af98921c721a7203c73e68719f9
---

# Frontend ADR-0425: Landing sovereignty order supports bounded privacy claims

## Context

sovereignty.tsx explains deployment control and data boundaries.

## Decision

Present operational control before privacy claims, avoid absolute security guarantees, and keep statements within the published data-boundary contract.

## Consequences

The section remains credible and does not promise legal or technical guarantees the service cannot verify.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/sovereignty.tsx:3`, `src/pages/landing/sovereignty.tsx:4`, `src/pages/landing/sovereignty.tsx:5`, `src/pages/landing/sovereignty.tsx:7`, `src/pages/landing/sovereignty.tsx:8`, `src/pages/landing/sovereignty.tsx:9`, `src/pages/landing/sovereignty.tsx:10`

```text
// 块内顺序是判出来的，不能动：先给能取回（正面），再给我们从没存过（反面），
// 最后给三段边界。主权是门不是疑虑 —— 主权这一块是整页钦定的差异化，读者第一个
// 要答的决定就是「我投进来的东西带得走吗」，所以它是块首句而不是脚注。
// ⚠ 三条纪律（docs/landing-rewrite-brief.md §2.3 块 01）：
//   · 不得出现「上传 / 拖入权重」类动词（规则 7 的对称错误）；
//   · 不得写「永久」「一定」这类不可兑现的承诺；
//   · 不得复述 h1 的分工 —— h1 已经把「谁干哪件」说完。
```

---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0374-dashboard-count-up-effects-live-inside-the-card-component.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7b53659b29e6a173bd8904e228541bfadb875a32240ad5393db7920d9683da9f
---

# Frontend ADR-0374: Dashboard count-up effects live inside the card component

## Context

The reusable dashboard card owns the count-up hook rather than deriving animation state in a parent grid.

## Decision

Keep the count-up effect at card scope so each mounted card owns its own lifecycle and cleanup.

## Consequences

Grid rerenders do not restart unrelated animations, and unmounted cards release their effects.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/dashboard/cards.tsx:116`, `src/pages/dashboard/cards.tsx:117`, `src/pages/dashboard/cards.tsx:118`

```text
// 调优增量卡 — 数字滚动 hook 必须住在自己的组件里：Dashboard 主体在 activeOrgId
// 早退 return 之后不能再挂 hook（rules of hooks）。before 保持静态，只有 after 与
// delta 滚动；两者同一条 easeOutCubic 曲线，动画任意时刻互相自洽。
```
